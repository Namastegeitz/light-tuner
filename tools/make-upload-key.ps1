# Makes the key that signs Light Tuner for Google Play. Run it once, yourself.
# The key file goes in your user folder, outside the project. Its password goes in the Windows Credential Manager.
# Keep a copy of the key file and the password somewhere safe. If you lose them, Google can reset the upload key.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\credentials.ps1"
$dir = Join-Path $env:USERPROFILE 'light-tuner-keys'
$store = Join-Path $dir 'upload.jks'
if (Test-Path $store) { Write-Host "A key already exists at $store. Nothing changed."; exit 0 }
$pass = Read-Host 'Choose a password for the key (at least 8 characters)' -AsSecureString
$again = Read-Host 'Type it again' -AsSecureString
$a = [Runtime.InteropServices.Marshal]::PtrToStringUni([Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode($pass))
$b = [Runtime.InteropServices.Marshal]::PtrToStringUni([Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode($again))
if ($a -ne $b) { throw 'The two passwords differ. Nothing changed.' }
if ($a.Length -lt 8) { throw 'Use at least 8 characters. Nothing changed.' }
New-Item -ItemType Directory -Force $dir | Out-Null
$keytool = Get-ChildItem "$env:USERPROFILE\android-dev\jdk" -Recurse -Filter keytool.exe | Select-Object -First 1
$env:LT_KEY_PASS = $a
& $keytool.FullName -genkeypair -keystore $store -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Light Tuner' -storepass:env LT_KEY_PASS -keypass:env LT_KEY_PASS
Remove-Item Env:LT_KEY_PASS
if (-not (Test-Path $store)) { throw 'The key was not made.' }
Set-TunerSecret 'upload-key' $pass
Write-Host "Done. Key: $store. Password saved in Windows Credential Manager as light-tuner/upload-key."
