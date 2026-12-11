# Builds the signed Google Play bundle (.aab) and a signed .apk for your own phone. Run make-upload-key.ps1 once first.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\credentials.ps1"
$root = Split-Path $PSScriptRoot
$store = Join-Path $env:USERPROFILE 'light-tuner-keys\upload.jks'
$pass = Get-TunerSecret 'upload-key'
if (-not (Test-Path $store) -or -not $pass) { throw 'No upload key yet. Run tools\make-upload-key.ps1 first.' }
Push-Location $root
try {
  npm run build
  if ($LASTEXITCODE) { throw 'The phone screen did not build.' }
  $env:JAVA_HOME = (Get-ChildItem "$env:USERPROFILE\android-dev\jdk" -Directory | Select-Object -First 1).FullName
  $env:ANDROID_HOME = "$env:USERPROFILE\android-dev\sdk"
  $env:LT_UPLOAD_STORE = $store; $env:LT_UPLOAD_PASS = $pass
  Push-Location apps\android
  .\gradlew.bat testDebugUnitTest bundleRelease assembleRelease --console=plain
  $failed = $LASTEXITCODE
  Pop-Location
  if ($failed) { throw 'The Android build or its tests failed.' }
  $out = New-Item -ItemType Directory -Force 'release'
  Copy-Item apps\android\app\build\outputs\bundle\release\app-release.aab "$out\LightTuner.aab"
  Copy-Item apps\android\app\build\outputs\apk\release\app-release.apk "$out\LightTuner.apk"
  Write-Host "Done: $out\LightTuner.aab for Google Play, and $out\LightTuner.apk for your own phone."
} finally {
  Remove-Item Env:LT_UPLOAD_PASS -ErrorAction SilentlyContinue
  Pop-Location
}
