#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod hotkey;

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, Window};

static TOPMOST_STARTED: AtomicBool = AtomicBool::new(false);

/// 前端启动时 / 改键后调用：把键位表交给 Rust 侧重新注册。
/// 非 Windows 目标为空实现（归档已说明沙箱无法交叉编译 Win32 热键）。
#[tauri::command]
fn register_hotkeys(keys: HashMap<String, String>, app: tauri::AppHandle) -> Result<Vec<String>, String> {
    #[cfg(windows)]
    { hotkey::register(&keys, app) }
    #[cfg(not(windows))]
    { let _ = (keys, app); Ok(Vec::new()) }
}

/// 三态机（阶段 9 / M3）：
///   overlay     对局中 —— 鼠标穿透 + 置顶
///   interactive 配置 / 模态框 —— 可交互 + 置顶，前端同时屏蔽热键命令
///   floating    浮层拖拽 —— 可交互 + 置顶
#[tauri::command]
fn set_window_mode(mode: String, window: Window) -> Result<(), String> {
    #[cfg(windows)]
    { set_window_mode_impl(&window, &mode) }
    #[cfg(not(windows))]
    { let _ = (mode, window); Ok(()) }
}

#[cfg(windows)]
fn set_window_mode_impl(window: &Window, mode: &str) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, HWND_TOPMOST,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
    };
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    let overlay = mode == "overlay";
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let flags = WS_EX_LAYERED | WS_EX_TRANSPARENT;
        let next = if overlay { ex | flags } else { ex & !flags };
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next as isize);
        SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }
    start_topmost_reset(hwnd);
    Ok(())
}

/// 低频定时置顶复位（阶段 9）：每 2 秒把窗口重新钉到顶层。
/// 不安装任何系统钩子，符合归档阶段 4 避开钩子的设计取向。
#[cfg(windows)]
fn start_topmost_reset(hwnd: isize) {
    use std::time::Duration;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    };
    if TOPMOST_STARTED.swap(true, Ordering::SeqCst) { return; }
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(2));
        unsafe {
            SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        }
    });
}

/// 按 DPI 把逻辑坐标换算成物理坐标后移动窗口（阶段 9 / 多显示器 DPI 自适应）。
#[tauri::command]
fn place_window(x: i32, y: i32, window: Window) -> Result<(), String> {
    #[cfg(windows)]
    { place_window_impl(&window, x, y) }
    #[cfg(not(windows))]
    { let _ = (x, y, window); Ok(()) }
}

#[cfg(windows)]
fn place_window_impl(window: &Window, x: i32, y: i32) -> Result<(), String> {
    use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOSIZE,
    };
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    let scale = if dpi > 0 { dpi as f64 / 96.0 } else { 1.0 };
    let px = (x as f64 * scale) as i32;
    let py = (y as f64 * scale) as i32;
    unsafe { SetWindowPos(hwnd, HWND_TOPMOST, px, py, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE); }
    Ok(())
}

/// 兼容阶段 7 的底层命令：直接切换穿透开关。
#[tauri::command]
fn set_click_through(on: bool, window: Window) -> Result<(), String> {
    set_window_mode(if on { "overlay".into() } else { "interactive".into() }, window)
}

/// 退出程序（阶段 15）：原生窗口无边框、跳过任务栏、鼠标穿透，
/// 没有可见的关闭按钮，必须由热键 Alt+X 显式触发退出。
/// 用 std::process::exit 而非 window.close，避免因 skipTaskbar / 透明窗口
/// 导致关闭后进程残留；不依赖任何额外 allowlist 权限。
#[tauri::command]
fn exit_app() {
    std::process::exit(0);
}

/// 阶段 16：极简条展开设置时临时调整窗口尺寸（逻辑坐标 → 物理像素，含 DPI 换算）。
/// 与 place_window 共用同一套 Win32 调用，不引入新的依赖或钩子。
#[tauri::command]
fn set_window_size(w: i32, h: i32, window: Window) -> Result<(), String> {
    #[cfg(windows)]
    { set_window_size_impl(&window, w, h) }
    #[cfg(not(windows))]
    { let _ = (w, h, window); Ok(()) }
}

#[cfg(windows)]
fn set_window_size_impl(window: &Window, w: i32, h: i32) -> Result<(), String> {
    use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, HWND_TOPMOST, SWP_NOMOVE, SWP_NOACTIVATE,
    };
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    let dpi = unsafe { GetDpiForWindow(hwnd) };
    let scale = if dpi > 0 { dpi as f64 / 96.0 } else { 1.0 };
    unsafe {
        SetWindowPos(hwnd, HWND_TOPMOST, 0, 0,
            (w as f64 * scale) as i32, (h as f64 * scale) as i32,
            SWP_NOMOVE | SWP_NOACTIVATE);
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(w) = app.get_window("main") {
                let _ = w.set_always_on_top(true);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            register_hotkeys,
            set_window_mode,
            place_window,
            set_click_through,
            exit_app,
            set_window_size
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
