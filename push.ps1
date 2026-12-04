$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Find-Git {
    $c = Get-Command git -ErrorAction SilentlyContinue
    if ($c -and $c.Source) { return $c.Source }

    $cands = New-Object System.Collections.Generic.List[string]
    $cands.Add((Join-Path $env:ProgramFiles 'Git\cmd\git.exe'))
    $pf86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
    if ($pf86) { $cands.Add((Join-Path $pf86 'Git\cmd\git.exe')) }
    $cands.Add((Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd\git.exe'))

    $wb = Join-Path $env:LOCALAPPDATA 'Programs\WorkBuddy\versions'
    if (Test-Path $wb) {
        Get-ChildItem $wb -Directory | ForEach-Object {
            $cands.Add((Join-Path $_.FullName 'resources\vendor\PortableGit\mingw64\bin\git.exe'))
        }
    }
    $wb2 = Join-Path $env:USERPROFILE '.workbuddy\binaries\PortableGit\versions'
    if (Test-Path $wb2) {
        Get-ChildItem $wb2 -Directory | ForEach-Object {
            $cands.Add((Join-Path $_.FullName 'bin\git.exe'))
            $cands.Add((Join-Path $_.FullName 'cmd\git.exe'))
        }
    }
    foreach ($p in $cands) { if (Test-Path $p) { return $p } }
    return $null
}

function Parse-RepoUrl {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
    $m = [regex]::Match($Text, 'https://github\.com/[^\s"''<>]+\.git')
    if (-not $m.Success) {
        $m = [regex]::Match($Text, 'https://github\.com/[^\s"''<>]+')
    }
    if (-not $m.Success) { return $null }
    $u = $m.Value.TrimEnd('/')
    if (-not $u.EndsWith('.git')) { $u = $u + '.git' }
    return $u
}

$git = Find-Git
if (-not $git) {
    Write-Host '[ERROR] Git was not found on this computer.' -ForegroundColor Red
    Write-Host '        Install Git for Windows from https://git-scm.com/download/win'
    Write-Host '        (keep all default options), then run this script again.'
    exit 1
}
Write-Host "Git: $git"

if ($args -contains '--check') {
    Write-Host '[self-check] local repo:'
    & $git log -1 --oneline
    & $git branch --show-current
    & $git remote -v
    Write-Host '[self-check] OK'
    return
}

Write-Host ''
Write-Host '=== LOL CD Tracker - one-click push ===' -ForegroundColor Cyan
Write-Host ''

if (-not (Test-Path '.git')) {
    Write-Host '[ERROR] No local git repo found in this folder.' -ForegroundColor Red
    exit 1
}

$current = $null
$curOut = & $git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $curOut) {
    $current = ($curOut | Select-Object -First 1).ToString().Trim()
}

if ($current) {
    Write-Host "Already configured: $current"
    Write-Host 'STEP 1 / Press Enter to keep it, or paste a different URL to replace it.'
    $typed = Read-Host 'URL (Enter = keep)'
    if ([string]::IsNullOrWhiteSpace($typed)) {
        $url = $current
    } else {
        $url = Parse-RepoUrl $typed
    }
} else {
    Write-Host 'STEP 1 / Paste the GitHub repository URL, then press Enter.'
    Write-Host '        (looks like https://github.com/yourname/lol-cd-tracker.git)'
    $typed = Read-Host 'URL'
    $url = Parse-RepoUrl $typed
}

if (-not $url) {
    Write-Host '[ERROR] That does not look like a GitHub repository URL.' -ForegroundColor Red
    Write-Host '        Copy only the https://github.com/... part.'
    exit 1
}

Write-Host ''
Write-Host "Repository: $url"

$existing = & $git remote 2>$null
if ($LASTEXITCODE -eq 0 -and @($existing) -contains 'origin') {
    & $git remote remove origin 2>$null | Out-Null
}
& $git remote add origin $url | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host '[ERROR] Could not set the repository address.' -ForegroundColor Red
    exit 1
}
& $git branch -M main 2>$null | Out-Null

Write-Host ''
Write-Host 'STEP 2 / GitHub will now ask you to sign in.'
Write-Host '         Username = your GitHub username'
Write-Host '         Password = the ghp_... token (NOT your login password)'
Write-Host '         (Nothing appears on screen while pasting the token - that is normal.)'
Write-Host ''
Write-Host 'NOTE: Git may print red progress lines below. That is normal.'
Write-Host '      Only the final [OK] / [FAILED] line matters.'
Write-Host ''
Write-Host 'Pushing...'
Write-Host ''

& $git push -u origin main
$code = $LASTEXITCODE

Write-Host ''
if ($code -eq 0) {
    Write-Host '[OK] Push succeeded!' -ForegroundColor Green
    Write-Host 'Next: open the Actions tab on GitHub, wait 8-15 min, download lol-cd-tracker-exe.'
} else {
    Write-Host '[FAILED] Push did not succeed. Common causes:' -ForegroundColor Red
    Write-Host '  1) README / .gitignore was ticked when creating the repo -> delete and recreate an EMPTY one'
    Write-Host '  2) Wrong username or token -> double-click this script again and retry'
    Write-Host '  3) Wrong URL -> double-click again and paste the correct https://github.com/... URL'
    Write-Host '  4) Repo does not exist yet -> create it on github.com first'
}
exit $code
