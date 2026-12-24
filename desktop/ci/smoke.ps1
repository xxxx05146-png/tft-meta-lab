$ErrorActionPreference = 'Stop'
$exe = (Resolve-Path 'Thử nghiệm TFT/TFT-Meta-Lab.exe').Path
1..3 | ForEach-Object {
  $proc = Start-Process -FilePath $exe -PassThru
  try {
    for ($i=0; $i -lt 90; $i++) {
      Start-Sleep -Milliseconds 250
      $proc.Refresh()
      if ($proc.HasExited) {throw "Early exit $($proc.ExitCode)"}
      if ($proc.MainWindowHandle -ne 0 -and $proc.Responding -and $proc.MainWindowTitle -like '*TFT Meta Lab*') {break}
    }
    if ($i -eq 90) {throw 'No responsive window'}
    Write-Host "DIRECT_LAUNCH_OK $_ $($proc.MainWindowTitle)"
    $null=$proc.CloseMainWindow()
    if (!$proc.WaitForExit(10000)) {throw 'Close timeout'}
  } finally {if (!$proc.HasExited) {$proc.Kill()}}
}
