$ErrorActionPreference = "Stop"
$scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Join-Path (Get-Location) "scripts" }
$repoRoot = Split-Path -Parent $scriptDir
$extDir = Join-Path $repoRoot "extension"
$manifest = Get-Content (Join-Path $extDir "manifest.json") -Raw | ConvertFrom-Json
$distDir = Join-Path $repoRoot "dist"

New-Item -ItemType Directory -Force -Path $distDir | Out-Null
$zipPath = Join-Path $distDir ("duolingo-helper-v{0}.zip" -f $manifest.version)

if (Test-Path $zipPath) {
    Remove-Item $zipPath -Force
}

Compress-Archive -Path (Join-Path $extDir "*") -DestinationPath $zipPath
Write-Output "Created package: $zipPath"
