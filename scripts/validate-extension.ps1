$ErrorActionPreference = "Stop"
$scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Join-Path (Get-Location) "scripts" }
$repoRoot = Split-Path -Parent $scriptDir
$extDir = Join-Path $repoRoot "extension"
$manifest = Get-Content (Join-Path $extDir "manifest.json") -Raw | ConvertFrom-Json

$required = @(
    $manifest.action.default_popup,
    $manifest.background.service_worker,
    "src/popup/popup.css",
    "src/popup/popup.js",
    "src/shared/config.js"
) + ($manifest.icons.PSObject.Properties | ForEach-Object { $_.Value }) + (
    $manifest.content_scripts | ForEach-Object { $_.js }
)

foreach ($rel in ($required | Select-Object -Unique)) {
    $full = Join-Path $extDir $rel
    if (-not (Test-Path $full)) {
        throw "Missing referenced extension file: $rel"
    }
    Write-Output "OK: $rel ($((Get-Item $full).Length) bytes)"
}

foreach ($iconRel in $manifest.icons.PSObject.Properties.Value) {
    $bytes = [System.IO.File]::ReadAllBytes((Join-Path $extDir $iconRel))
    $sig = ($bytes[0..7] | ForEach-Object { $_.ToString("X2") }) -join " "
    if ($sig -ne "89 50 4E 47 0D 0A 1A 0A") {
        throw "Invalid PNG header on $iconRel ($sig)"
    }
}

$swText = Get-Content (Join-Path $extDir $manifest.background.service_worker) -Raw
foreach ($cs in $manifest.content_scripts) {
    foreach ($scriptPath in $cs.js) {
        if ($swText -notmatch [regex]::Escape($scriptPath)) {
            throw "service-worker.js is missing script from manifest.json: $scriptPath"
        }
    }
}

Write-Output "Validation passed: $($manifest.name) v$($manifest.version)"
