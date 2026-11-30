Add-Type -AssemblyName System.Drawing
$srcPath = "c:\new project web\cyberpunk_energy_pistol.jpg"
$destPath = "c:\new project web\cyberpunk_energy_pistol.png"

$bmp = [System.Drawing.Bitmap]::FromFile($srcPath)
$outBmp = New-Object System.Drawing.Bitmap($bmp.Width, $bmp.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

# Lock bits for fast processing
$rect = New-Object System.Drawing.Rectangle(0, 0, $bmp.Width, $bmp.Height)
$srcData = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$dstData = $outBmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::WriteOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

$bytes = $bmp.Width * $bmp.Height * 4
$pixelBuffer = New-Object byte[] $bytes
[System.Runtime.InteropServices.Marshal]::Copy($srcData.Scan0, $pixelBuffer, 0, $bytes)

for ($i = 0; $i -lt $bytes; $i += 4) {
    $b = $pixelBuffer[$i]
    $g = $pixelBuffer[$i + 1]
    $r = $pixelBuffer[$i + 2]
    $maxVal = [Math]::Max($r, [Math]::Max($g, $b))
    
    if ($maxVal -lt 15) {
        $pixelBuffer[$i + 3] = 0
    } elseif ($maxVal -lt 50) {
        $alpha = [byte](($maxVal - 15) / (50 - 15) * 255)
        $pixelBuffer[$i + 3] = $alpha
    } else {
        $pixelBuffer[$i + 3] = 255
    }
}

[System.Runtime.InteropServices.Marshal]::Copy($pixelBuffer, 0, $dstData.Scan0, $bytes)
$bmp.UnlockBits($srcData)
$outBmp.UnlockBits($dstData)
$bmp.Dispose()

$outBmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
$outBmp.Dispose()

Copy-Item $destPath "c:\new project web\public\cyberpunk_energy_pistol.png" -Force
Write-Output "Done creating transparent PNG"
