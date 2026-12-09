# Compila InventarioGTI.exe con el compilador de C# que trae Windows (.NET Framework 4.x).
# Resultado en lanzador/dist/: InventarioGTI.exe + InventarioGTI.ini (copiar ambos al equipo).
# Uso:  powershell -ExecutionPolicy Bypass -File lanzador/compilar.ps1
$ErrorActionPreference = "Stop"
$aqui = $PSScriptRoot
$dist = Join-Path $aqui "dist"
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe" }
if (-not (Test-Path $csc)) { throw "No se encontro csc.exe (.NET Framework 4)." }

New-Item -ItemType Directory -Force $dist | Out-Null
& $csc /nologo /target:winexe /optimize+ /platform:anycpu `
  "/win32icon:$(Join-Path $aqui 'InventarioGTI.ico')" `
  "/out:$(Join-Path $dist 'InventarioGTI.exe')" `
  /reference:System.Windows.Forms.dll `
  (Join-Path $aqui "InventarioGTI.cs")
if ($LASTEXITCODE -ne 0) { throw "Fallo la compilacion." }
Copy-Item (Join-Path $aqui "InventarioGTI.ini") $dist -Force
Write-Host "Listo: $dist"
