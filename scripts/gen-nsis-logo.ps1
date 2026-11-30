# Generate branded NSIS header/sidebar BMPs using the real Lyra logo.
Add-Type -AssemblyName System.Drawing

$logoPath = 'C:\Users\aflin\Music\1_PROJECT_\Lyra_music\logo_Lyra.png'
$outDir = 'C:\Users\aflin\Music\1_PROJECT_\Lyra_music\lyra\src-tauri\bundle\nsis'

$logo = [System.Drawing.Image]::FromFile($logoPath)
function New-Canvas($w, $h) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  return @{ bmp = $bmp; g = $g }
}
function Draw-VGradient($ctx, $w, $h, $top, $bottom) {
  $p = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point(0,0)), (New-Object System.Drawing.Point(0,$h)), $top, $bottom)
  $ctx.g.FillRectangle($p, 0, 0, $w, $h)
  $p.Dispose()
}
function Draw-Logo($ctx, $x, $y, $targetW) {
  $ratio = $logo.Height / $logo.Width
  $targetH = [int]($targetW * $ratio)
  $dst = New-Object System.Drawing.Rectangle($x, $y, $targetW, $targetH)
  $ctx.g.DrawImage($logo, $dst)
}

# ---- Header 150x57 ----
$hctx = New-Canvas 150 57
Draw-VGradient $hctx 150 57 ([System.Drawing.Color]::FromArgb(24,24,38)) ([System.Drawing.Color]::FromArgb(9,9,16))
# top brand accent strip
$strip = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(90, 139,92,246))
$hctx.g.FillRectangle($strip, 0, 0, 150, 3); $strip.Dispose()
# logo on the right (logo already includes the "Lyra" wordmark)
Draw-Logo $hctx 104 9 40
$hctx.g.Dispose(); $hctx.bmp.Save((Join-Path $outDir 'header.bmp'), [System.Drawing.Imaging.ImageFormat]::Bmp); $hctx.bmp.Dispose()

# ---- Sidebar 164x314 ----
$sctx = New-Canvas 164 314
Draw-VGradient $sctx 164 314 ([System.Drawing.Color]::FromArgb(18,18,30)) ([System.Drawing.Color]::FromArgb(6,6,12))
# subtle glow behind logo
$glow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(30, 139,92,246))
$sctx.g.FillEllipse($glow, 27, 92, 110, 110); $glow.Dispose()
# logo centered (~110px, includes wordmark)
Draw-Logo $sctx 27 90 110
# thin brand accent line on the left edge
$line = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(120, 139,92,246))
$sctx.g.FillRectangle($line, 0, 0, 3, 314); $line.Dispose()
$sctx.g.Dispose(); $sctx.bmp.Save((Join-Path $outDir 'sidebar.bmp'), [System.Drawing.Imaging.ImageFormat]::Bmp); $sctx.bmp.Dispose()

$logo.Dispose()
Write-Output "OK wrote header.bmp + sidebar.bmp"
