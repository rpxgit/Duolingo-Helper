param(
    [string]$OutDir = (Join-Path $PSScriptRoot "..\extension\icons")
)

Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

foreach ($size in 16, 48, 128) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $pad = [Math]::Max(1, [int]($size * 0.06))
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 88, 204, 2))
    $borderPen = New-Object System.Drawing.Pen(
        [System.Drawing.Color]::FromArgb(255, 70, 163, 2),
        [Math]::Max(1, $size * 0.08)
    )

    $g.FillEllipse($bgBrush, $pad, $pad, $size - 2 * $pad, $size - 2 * $pad)
    $g.DrawEllipse($borderPen, $pad, $pad, $size - 2 * $pad, $size - 2 * $pad)

    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [Math]::Max(2, $size * 0.14))
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $pts = [System.Drawing.PointF[]]@(
        (New-Object System.Drawing.PointF(($size * 0.27), ($size * 0.52))),
        (New-Object System.Drawing.PointF(($size * 0.44), ($size * 0.69))),
        (New-Object System.Drawing.PointF(($size * 0.74), ($size * 0.33)))
    )
    $g.DrawLines($pen, $pts)

    $outPath = Join-Path $OutDir "icon-$size.png"
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $pen.Dispose()
    $borderPen.Dispose()
    $bgBrush.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}

Write-Output "Generated icons in $OutDir"
