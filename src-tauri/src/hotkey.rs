//! 全局热键（仅 Windows 编译）
//!
//! 设计依据：归档阶段 4 的修正结论 —— 用 Win32 `RegisterHotKey` 只注册
//! `Alt+` 组合，不安装全局键盘钩子；玩家裸按 Q/W/E/R 不受任何影响。
//! 注册时 hwnd 传 0，WM_HOTKEY 直接进入本线程消息队列，由 GetMessageW 接收。
//! 收到热键后 emit `cd-command`，payload 与浏览器回退通道完全一致。

use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::Manager;
use windows_sys::Win32::System::Threading::GetCurrentThreadId;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    RegisterHotKey, UnregisterHotKey, VkKeyScanW, MOD_ALT, MOD_NOREPEAT, VK_F12,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    DispatchMessageW, GetMessageW, PostThreadMessageW, TranslateMessage, MSG, WM_HOTKEY, WM_QUIT,
};

static THREAD_ID: AtomicU32 = AtomicU32::new(0);
static LAST_IDS: Mutex<Vec<i32>> = Mutex::new(Vec::new());
static ACTIONS: Mutex<Vec<(i32, serde_json::Value)>> = Mutex::new(Vec::new());

fn vk_for(key: &str) -> Option<u32> {
    if key.eq_ignore_ascii_case("F12") {
        return Some(VK_F12 as u32);
    }
    let ch = key.chars().next()?;
    let scan = unsafe { VkKeyScanW(ch as u16) };
    if scan == -1 { return None; }
    Some((scan & 0xff) as u32)
}

fn payload_for(action: &str) -> serde_json::Value {
    if action.starts_with('t') && action.len() == 2 {
        let n = action[1..].parse::<i32>().unwrap_or(1);
        serde_json::json!({ "action": "target", "index": n - 1 })
    } else if action.starts_with('m') && action.len() == 2 {
        serde_json::json!({ "action": "mark", "key": &action[1..] })
    } else {
        serde_json::json!({ "action": action })
    }
}

/// 重新注册全部热键。改键后前端会再次调用本命令。
pub fn register(keys: &HashMap<String, String>, app: tauri::AppHandle) -> Result<Vec<String>, String> {
    // 旧线程阻塞在 GetMessageW 上，投递 WM_QUIT 让它退出并注销旧热键
    let old = THREAD_ID.swap(0, Ordering::SeqCst);
    if old != 0 {
        unsafe { PostThreadMessageW(old, WM_QUIT, 0, 0) };
    }

    let mut entries: Vec<(i32, u32, String, serde_json::Value)> = Vec::new();
    let mut id: i32 = 1;
    for (action, key) in keys {
        if let Some(vk) = vk_for(key) {
            entries.push((id, vk, action.clone(), payload_for(action)));
            id += 1;
        }
    }

    *ACTIONS.lock().map_err(|e| e.to_string())? =
        entries.iter().map(|(i, _, _, p)| (*i, p.clone())).collect();
    *LAST_IDS.lock().map_err(|e| e.to_string())? =
        entries.iter().map(|(i, _, _, _)| *i).collect();

    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        THREAD_ID.store(unsafe { GetCurrentThreadId() }, Ordering::SeqCst);
        let ids: Vec<i32> = LAST_IDS.lock().map(|v| v.clone()).unwrap_or_default();
        unsafe {
            for i in ids.iter() { UnregisterHotKey(0, *i); }
            let mut failed: Vec<String> = Vec::new();
            for (i, vk, action, _) in entries.iter() {
                // 阶段 11：RegisterHotKey 返回 0 表示组合已被系统/游戏占用，回传给前端高亮
                if RegisterHotKey(0, *i, MOD_ALT | MOD_NOREPEAT, *vk) == 0 {
                    failed.push(action.clone());
                }
            }
            let _ = tx.send(failed);

            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, 0, 0, 0) > 0 {
                if msg.message == WM_HOTKEY {
                    let hot_id = msg.wParam as i32;
                    let payload = ACTIONS.lock().ok().and_then(|m| {
                        m.iter().find(|(i, _)| *i == hot_id).map(|(_, p)| p.clone())
                    });
                    if let Some(p) = payload {
                        let _ = app.emit_all("cd-command", p);
                    }
                }
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            for i in ids.iter() { UnregisterHotKey(0, *i); }
        }
    });

    let failed = rx.recv().unwrap_or_default();
    Ok(failed)
}
