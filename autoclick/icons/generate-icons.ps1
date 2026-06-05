Add-Type -AssemblyName System.Drawing

$sizes = @(16, 48, 128)
foreach ($sz in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.Clear([System.Drawing.Color]::FromArgb(66, 99, 235))
    $fontSize = [Math]::Floor($sz * 0.32)
    $font = New-Object System.Drawing.Font('Arial', $fontSize, [System.Drawing.FontStyle]::Bold)
    $brush = [System.Drawing.Brushes]::White
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF(0, 0, $sz, $sz)
    $g.DrawString('AC', $font, $brush, $rect, $sf)
    $g.Dispose()
    $bmp.Save("$PSScriptRoot\icon$sz.png", [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}
