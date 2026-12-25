param(
    [Parameter(Mandatory)][string]$OpenXR,
    [Parameter(Mandatory)][string]$OpenVR
)
$ErrorActionPreference = 'Stop'
$xr = (Resolve-Path -LiteralPath $OpenXR).Path
$vr = (Resolve-Path -LiteralPath $OpenVR).Path
$out = Join-Path $PSScriptRoot ('build\' + [guid]::NewGuid().ToString('N'))
$app = Join-Path $out 'resources\app'
New-Item -ItemType Directory -Path $app | Out-Null
Push-Location $PSScriptRoot
try {
    $flags = '/nologo','/O2','/EHsc','/std:c++17','/MT','native\bridge.cpp','d3d11.lib','dxgi.lib','d3dcompiler.lib'
    & cl @flags "/I$vr\headers" "/Fo$out\ui.obj" "/Fe$app\bridge-ui.exe"
    if ($LASTEXITCODE) { throw 'OpenVR build failed' }
    & cl @flags /DSR_OPENXR "/I$xr\include" "/Fo$out\xr.obj" "/Fe$app\bridge-xr.exe" "$xr\x64\lib\openxr_loader.lib"
    if ($LASTEXITCODE) { throw 'OpenXR build failed' }
    Copy-Item "$xr\x64\bin\openxr_loader.dll","$vr\bin\win64\openvr_api.dll" $app
    Copy-Item licenses\OpenVR-LICENSE.txt,licenses\OpenXR-LICENSE.txt $app
    foreach ($file in 'package.json','index.js','setup.cjs','vr.cjs','vr-host.js','vr-preload.js','vr-view.js') {
        Copy-Item "resources\app\$file" $app
    }
    Copy-Item INSTALL.txt "$out\README - Slow Roads VR.txt"
    Copy-Item LICENSE "$out\SlowRoadsVR-LICENSE.txt"
    Compress-Archive -Path "$out\resources","$out\*.txt" -DestinationPath "$out\SlowRoadsVR-win-x64.zip"
    Write-Output "$out\SlowRoadsVR-win-x64.zip"
} finally { Pop-Location }

