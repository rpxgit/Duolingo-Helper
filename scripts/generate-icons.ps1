param(
    [string]$OutDir = ""
)

$ErrorActionPreference = "Stop"
$scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Join-Path (Get-Location) "scripts" }
if (-not $OutDir) {
    $OutDir = Join-Path (Split-Path -Parent $scriptDir) "extension\icons"
}

Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

function New-RoundedRectPath {
    param([float]$X, [float]$Y, [float]$W, [float]$H, [float]$R)
    $d = $R * 2
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($X, $Y, $d, $d, 180, 90)
    $path.AddArc($X + $W - $d, $Y, $d, $d, 270, 90)
    $path.AddArc($X + $W - $d, $Y + $H - $d, $d, $d, 0, 90)
    $path.AddArc($X, $Y + $H - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

foreach ($size in 16, 48, 128) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $pad = [float]([Math]::Max(0.8, $size * 0.055))
    $boxSize = [float]($size - 2 * $pad)
    $radius = [float]($boxSize * 0.24)

    $rectPath = New-RoundedRectPath -X $pad -Y $pad -W $boxSize -H $boxSize -R $radius
    $gradRect = New-Object System.Drawing.RectangleF($pad, $pad, $boxSize, $boxSize)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $gradRect,
        [System.Drawing.Color]::FromArgb(255, 97, 224, 2),
        [System.Drawing.Color]::FromArgb(255, 68, 163, 2),
        90.0
    )
    $borderPen = New-Object System.Drawing.Pen(
        [System.Drawing.Color]::FromArgb(255, 52, 134, 0),
        [float][Math]::Max(1.0, $size * 0.045)
    )
    $g.FillPath($bgBrush, $rectPath)
    $g.DrawPath($borderPen, $rectPath)

    $eyeR = [float]($size * 0.165)
    $eyeY = [float]($size * 0.43)
    $leftEyeX = [float]($size * 0.34)
    $rightEyeX = [float]($size * 0.66)

    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $eyeRimPen = New-Object System.Drawing.Pen(
        [System.Drawing.Color]::FromArgb(255, 45, 118, 0),
        [float][Math]::Max(0.8, $size * 0.028)
    )
    foreach ($cx in $leftEyeX, $rightEyeX) {
        $g.FillEllipse($whiteBrush, $cx - $eyeR, $eyeY - $eyeR, $eyeR * 2, $eyeR * 2)
        $g.DrawEllipse($eyeRimPen, $cx - $eyeR, $eyeY - $eyeR, $eyeR * 2, $eyeR * 2)
    }

    $pupilR = [float]($size * 0.082)
    $pupilBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 22, 35, 42))
    $g.FillEllipse($pupilBrush, ($leftEyeX + $size * 0.02) - $pupilR, $eyeY - $pupilR, $pupilR * 2, $pupilR * 2)
    $g.FillEllipse($pupilBrush, ($rightEyeX - $size * 0.02) - $pupilR, $eyeY - $pupilR, $pupilR * 2, $pupilR * 2)

    if ($size -ge 32) {
        $glintR = [float]($size * 0.028)
        $g.FillEllipse($whiteBrush, ($leftEyeX + $size * 0.045) - $glintR, ($eyeY - $size * 0.032) - $glintR, $glintR * 2, $glintR * 2)
        $g.FillEllipse($whiteBrush, ($rightEyeX + $size * 0.005) - $glintR, ($eyeY - $size * 0.032) - $glintR, $glintR * 2, $glintR * 2)
    }

    $beakBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 200, 0))
    $beakPts = [System.Drawing.PointF[]]@(
        (New-Object System.Drawing.PointF(($size * 0.41), ($size * 0.57))),
        (New-Object System.Drawing.PointF(($size * 0.59), ($size * 0.57))),
        (New-Object System.Drawing.PointF(($size * 0.50), ($size * 0.72)))
    )
    $g.FillPolygon($beakBrush, $beakPts)

    if ($size -ge 32) {
        $sparkR = [float]($size * 0.115)
        $sparkX = [float]($size * 0.80)
        $sparkY = [float]($size * 0.80)
        $sparkBg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 28, 176, 246))
        $sparkBorder = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [float][Math]::Max(1.2, $size * 0.032))
        $g.FillEllipse($sparkBg, $sparkX - $sparkR, $sparkY - $sparkR, $sparkR * 2, $sparkR * 2)
        $g.DrawEllipse($sparkBorder, $sparkX - $sparkR, $sparkY - $sparkR, $sparkR * 2, $sparkR * 2)

        $boltPts = [System.Drawing.PointF[]]@(
            (New-Object System.Drawing.PointF(($sparkX + $sparkR * 0.12), ($sparkY - $sparkR * 0.56))),
            (New-Object System.Drawing.PointF(($sparkX - $sparkR * 0.42), ($sparkY + $sparkR * 0.06))),
            (New-Object System.Drawing.PointF(($sparkX + $sparkR * 0.02), ($sparkY + $sparkR * 0.06))),
            (New-Object System.Drawing.PointF(($sparkX - $sparkR * 0.14), ($sparkY + $sparkR * 0.56))),
            (New-Object System.Drawing.PointF(($sparkX + $sparkR * 0.44), ($sparkY - $sparkR * 0.08))),
            (New-Object System.Drawing.PointF(($sparkX + $sparkR * 0.00), ($sparkY - $sparkR * 0.08)))
        )
        $g.FillPolygon($whiteBrush, $boltPts)
        $sparkBorder.Dispose()
        $sparkBg.Dispose()
    }

    $outPath = Join-Path $OutDir "icon-$size.png"
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $beakBrush.Dispose()
    $pupilBrush.Dispose()
    $eyeRimPen.Dispose()
    $whiteBrush.Dispose()
    $borderPen.Dispose()
    $bgBrush.Dispose()
    $rectPath.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}

Write-Output "Generated icons in $OutDir"
