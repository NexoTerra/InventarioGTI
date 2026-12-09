# Genera los íconos de la PWA (192/512, normal y «maskable») y el .ico del lanzador
# a partir de public/marca/icono.png. Uso:  powershell -File scripts/generar-iconos.ps1
# Nota: el original mide 143x143; si llega una versión vectorial o más grande, reemplazar
# public/marca/icono.png y volver a correr este script.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$raiz = Split-Path -Parent $PSScriptRoot
$origen = Join-Path $raiz "public\marca\icono.png"
$destinoMarca = Join-Path $raiz "public\marca"
$destinoLanzador = Join-Path $raiz "lanzador"

$img = [System.Drawing.Image]::FromFile($origen)

function Nueva-Imagen([int]$lado, [double]$margen, [bool]$fondoBlanco) {
  $bmp = New-Object System.Drawing.Bitmap $lado, $lado, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  if ($fondoBlanco) { $g.Clear([System.Drawing.Color]::White) } else { $g.Clear([System.Drawing.Color]::Transparent) }
  $interior = [int]([math]::Round($lado * (1 - 2 * $margen)))
  $pos = [int](($lado - $interior) / 2)
  $g.DrawImage($script:img, $pos, $pos, $interior, $interior)
  $g.Dispose()
  return $bmp
}

function Guardar-Png($bmp, [string]$ruta) {
  $bmp.Save($ruta, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "  $ruta"
}

Write-Host "Iconos PWA:"
# Normales: fondo blanco, margen pequeño.
Guardar-Png (Nueva-Imagen 192 0.08 $true) (Join-Path $destinoMarca "icono-192.png")
Guardar-Png (Nueva-Imagen 512 0.08 $true) (Join-Path $destinoMarca "icono-512.png")
# Maskable: el contenido debe caber en el 80 % central (zona segura).
Guardar-Png (Nueva-Imagen 512 0.18 $true) (Join-Path $destinoMarca "icono-maskable-512.png")
# Apple touch icon.
Guardar-Png (Nueva-Imagen 180 0.08 $true) (Join-Path $destinoMarca "apple-touch-icon.png")

# .ico con PNG embebidos (válido desde Windows Vista).
Write-Host "Icono del lanzador:"
$tamanos = 16, 24, 32, 48, 64, 128, 256
$pngs = @()
foreach ($t in $tamanos) {
  $bmp = Nueva-Imagen $t 0.02 $false
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $pngs += , $ms.ToArray()
}
$ico = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter $ico
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$tamanos.Count)
$offset = 6 + 16 * $tamanos.Count
for ($i = 0; $i -lt $tamanos.Count; $i++) {
  $t = $tamanos[$i]; $b = if ($t -ge 256) { 0 } else { $t }
  $w.Write([byte]$b); $w.Write([byte]$b); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32)
  $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Flush()
$rutaIco = Join-Path $destinoLanzador "InventarioGTI.ico"
[System.IO.File]::WriteAllBytes($rutaIco, $ico.ToArray())
Write-Host "  $rutaIco"
$img.Dispose()
