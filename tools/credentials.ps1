# Reads and writes secrets in the Windows Credential Manager, so they never sit in a file or in git.
Add-Type -Namespace LightTuner -Name Cred -MemberDefinition @'
[System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential, CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
public struct CREDENTIAL { public int Flags; public int Type; public string TargetName; public string Comment; public long LastWritten;
  public int CredentialBlobSize; public System.IntPtr CredentialBlob; public int Persist; public int AttributeCount; public System.IntPtr Attributes;
  public string TargetAlias; public string UserName; }
[System.Runtime.InteropServices.DllImport("advapi32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode, SetLastError = true)]
public static extern bool CredWrite(ref CREDENTIAL c, int flags);
[System.Runtime.InteropServices.DllImport("advapi32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode, SetLastError = true)]
public static extern bool CredRead(string target, int type, int flags, out System.IntPtr c);
[System.Runtime.InteropServices.DllImport("advapi32.dll")] public static extern void CredFree(System.IntPtr c);
'@

function Set-TunerSecret([string]$Name, [securestring]$Secret) {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringUni([Runtime.InteropServices.Marshal]::SecureStringToGlobalAllocUnicode($Secret))
  $bytes = [Text.Encoding]::Unicode.GetBytes($plain)
  $blob = [Runtime.InteropServices.Marshal]::AllocHGlobal($bytes.Length)
  try {
    [Runtime.InteropServices.Marshal]::Copy($bytes, 0, $blob, $bytes.Length)
    $c = New-Object LightTuner.Cred+CREDENTIAL
    $c.Type = 1; $c.Persist = 2; $c.TargetName = "light-tuner/$Name"; $c.UserName = $env:USERNAME
    $c.CredentialBlob = $blob; $c.CredentialBlobSize = $bytes.Length
    if (-not [LightTuner.Cred]::CredWrite([ref]$c, 0)) { throw "Windows did not save the secret." }
  } finally { [Runtime.InteropServices.Marshal]::FreeHGlobal($blob) }
}

function Get-TunerSecret([string]$Name) {
  $p = [IntPtr]::Zero
  if (-not [LightTuner.Cred]::CredRead("light-tuner/$Name", 1, 0, [ref]$p)) { return $null }
  try {
    $c = [Runtime.InteropServices.Marshal]::PtrToStructure($p, [type][LightTuner.Cred+CREDENTIAL])
    return [Runtime.InteropServices.Marshal]::PtrToStringUni($c.CredentialBlob, $c.CredentialBlobSize / 2)
  } finally { [LightTuner.Cred]::CredFree($p) }
}
