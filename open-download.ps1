# Stage 18 helper: always open the LATEST build run in the default browser.
# The previous helper used a hard-coded run id and always returned to the
# very first build (2026-12-04), which made a freshly built exe look missing.
# No token needed: the repository is public and the Actions read API is anonymous.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$checkOnly = $args -contains '--check'

$repo   = 'shangdaxu511-design/lol-cd-tracker'
$api    = "https://api.github.com/repos/$repo/actions/runs?per_page=5"
$list   = "https://github.com/$repo/actions/workflows/build.yml"
$target = $list
$note   = 'Click the TOP run in the list, then scroll down to Artifacts.'
$hdr    = @{
    'Accept'     = 'application/vnd.github+json'
    'User-Agent' = 'lol-cd-tracker-download-helper'
}

try {
    $resp = Invoke-RestMethod -Uri $api -TimeoutSec 20 -Headers $hdr
    $run = @($resp.workflow_runs) | Sort-Object -Property id -Descending | Select-Object -First 1
    if ($run) {
        $target = $run.html_url
        $sha = [string]$run.head_sha
        if ($sha.Length -gt 7) { $sha = $sha.Substring(0, 7) }
        Write-Host ("Latest build : #{0} / status={1} / result={2} / commit={3}" -f `
            $run.run_number, $run.status, $run.conclusion, $sha)

        if ($run.status -ne 'completed') {
            $note = 'BUILD IS STILL RUNNING. Wait a few minutes, then double-click this helper again.'
        } elseif ($run.conclusion -ne 'success') {
            $note = 'BUILD FAILED. Copy the red error text from the Actions page and send it back.'
        } else {
            $note = 'Build OK. Scroll to the bottom of the page, find Artifacts, click lol-cd-tracker-exe.'
            try {
                $arts = Invoke-RestMethod -Uri "https://api.github.com/repos/$repo/actions/runs/$($run.id)/artifacts" -TimeoutSec 20 -Headers $hdr
                $items = @($arts.artifacts)
                if ($items.Count -eq 0) {
                    $note = 'Build OK but NO artifact was uploaded. Copy the Actions log and send it back.'
                } else {
                    foreach ($a in $items) {
                        Write-Host ("Artifact     : {0} / {1:N0} bytes / expired={2}" -f `
                            $a.name, $a.size_in_bytes, $a.expired)
                        Write-Host ''
                    }
                    $exe = @($items | Where-Object { $_.name -eq 'lol-cd-tracker-exe' }) | Select-Object -First 1
                    if ($exe -and -not $exe.expired) {
                        # Signed-in browsers get redirected to the signed download URL;
                        # anonymous sessions get 404, hence the sign-in warning below.
                        $target = "https://github.com/$repo/actions/runs/$($run.id)/artifacts/$($exe.id)"
                        $note = 'Opening the DIRECT download link. Your browser should start downloading the zip.'
                    } elseif ($items[0].expired) {
                        $note = 'Artifact HAS EXPIRED (90 days). Push again to trigger a new build.'
                    }
                }
            } catch {
                Write-Host '[INFO] Could not read artifact details; the page itself will show them.'
            }
        }
    } else {
        Write-Host '[INFO] No build run found yet.'
        $note = 'No build has ever run. Double-click 一键推送.bat first, or use Run workflow on the Actions page.'
    }
} catch {
    Write-Host ("[INFO] GitHub API not reachable ({0}). Opening the workflow list instead." -f $_.Exception.Message)
}

Write-Host ''
Write-Host $note -ForegroundColor Yellow
Write-Host ''
Write-Host 'IMPORTANT: GitHub requires you to be SIGNED IN to download an Actions artifact.'
Write-Host '           Use your normal desktop browser (not the WorkBuddy preview panel).'
Write-Host '           If the browser shows 404 / Not Found: sign in at github.com first,'
Write-Host '           then double-click this helper again.'
Write-Host ''
Write-Host ("Opening: {0}" -f $target)
if (-not $checkOnly) { Start-Process -FilePath $target }
