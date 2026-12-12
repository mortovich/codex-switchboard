const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs/promises');

const systemRoot = process.env.SystemRoot || 'C:/Windows';
const powershell = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const runFile = promisify(execFile);

async function runPowerShell(script, options = {}) {
  const { stdout } = await runFile(powershell, ['-NoProfile', '-NonInteractive', '-Command',
    "$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; " + script
  ], { windowsHide: true, timeout: 12000, ...options });
  return stdout.trim();
}

async function storeCodexDirectory() {
  const output = await runPowerShell(
    "Get-AppxPackage -Name OpenAI.Codex | Where-Object InstallLocation | Select-Object -First 1 -ExpandProperty InstallLocation"
  );
  return path.isAbsolute(output) ? path.join(output, 'app') : null;
}

async function isFile(file) {
  return (await fs.stat(file).catch(() => null))?.isFile() === true;
}

async function codexExecutable() {
  for (const entry of (process.env.PATH || '').split(path.delimiter)) {
    const directory = entry.trim().replace(/^"|"$/g, '');
    if (!path.isAbsolute(directory)) continue;
    const file = path.join(directory, 'codex.exe');
    if (await isFile(file)) return file;
  }
  const desktop = await storeCodexDirectory().catch(() => null);
  if (desktop) {
    const file = path.join(desktop, 'resources', 'codex.exe');
    if (await isFile(file)) return file;
  }
  throw new Error('codexMissing');
}

const closeScript = String.raw`
$desktopPath = Join-Path $env:SWITCHBOARD_CODEX_DIRECTORY 'ChatGPT.exe'
$desktopAlternate = Join-Path $env:SWITCHBOARD_CODEX_DIRECTORY 'Codex.exe'
$packagePrefix = $env:SWITCHBOARD_CODEX_DIRECTORY.TrimEnd('\') + '\'
function Get-DesktopRoots($items) {
  $items | Where-Object { $_.ExecutablePath -and ($_.ExecutablePath -eq $desktopPath -or $_.ExecutablePath -eq $desktopAlternate) }
}
function Get-MatchingProcess($record) {
  $live = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $record.ProcessId)
  if ($live -and $live.CreationDate -eq $record.CreationDate -and $live.ExecutablePath -eq $record.ExecutablePath) {
    Get-Process -Id $record.ProcessId -ErrorAction SilentlyContinue
  }
}

$snapshot = @(Get-CimInstance Win32_Process)
$roots = @(Get-DesktopRoots $snapshot)
if ($roots.Count -eq 0) { 'closed'; return }

$byParent = @{}
foreach ($record in $snapshot) {
  $parentId = $record.ParentProcessId
  if (!$byParent.ContainsKey($parentId)) { $byParent[$parentId] = [Collections.Generic.List[object]]::new() }
  $byParent[$parentId].Add($record)
}
$owned = [Collections.Generic.List[object]]::new()
$included = [Collections.Generic.HashSet[uint32]]::new()
foreach ($record in $roots) {
  if ($included.Add($record.ProcessId)) { $owned.Add($record) }
}
for ($index = 0; $index -lt $owned.Count; $index++) {
  $parent = $owned[$index]
  foreach ($record in $byParent[$parent.ProcessId]) {
    if (!$record.ExecutablePath -or $record.CreationDate -lt $parent.CreationDate) { continue }
    if ($record.ExecutablePath.StartsWith($packagePrefix, [StringComparison]::OrdinalIgnoreCase) -and $included.Add($record.ProcessId)) {
      $owned.Add($record)
    }
  }
}

foreach ($record in $roots) {
  $process = Get-MatchingProcess $record
  if ($process -and $process.MainWindowHandle -ne [IntPtr]::Zero) {
    [void]$process.CloseMainWindow()
  }
}
Start-Sleep -Milliseconds 1200
foreach ($record in $owned) {
  $process = Get-MatchingProcess $record
  if ($process -and !$process.HasExited) {
    try { $process.Kill() } catch { if (!$process.HasExited) { throw } }
  }
}
for ($attempt = 0; $attempt -lt 12; $attempt++) {
  $live = @(Get-CimInstance Win32_Process)
  $remaining = @($live | Where-Object { $included.Contains($_.ProcessId) })
  $roots = @(Get-DesktopRoots $live)
  if ($remaining.Count -eq 0 -and $roots.Count -eq 0) { 'reopen'; return }
  Start-Sleep -Milliseconds 150
}
throw 'Codex Desktop did not exit'
`;

async function closeCodexDesktop(directory) {
  try {
    return await runPowerShell(closeScript, {
      timeout: 25000,
      env: { ...process.env, SWITCHBOARD_CODEX_DIRECTORY: directory }
    }) === 'reopen';
  } catch {
    throw new Error('desktopCloseFailed');
  }
}

const launchScript = String.raw`
$package = Get-AppxPackage -Name OpenAI.Codex | Where-Object InstallLocation | Select-Object -First 1
if (!$package) { throw 'Codex is not registered for this Windows user' }
$manifest = Get-AppxPackageManifest -Package $package.PackageFullName
$desktop = $manifest.Package.Applications.Application |
  Where-Object { $_.Executable -match '^app[\\/](ChatGPT|Codex)\.exe$' } |
  Select-Object -First 1
if (!$desktop) { throw 'Codex desktop entry was not found' }
$appId = $package.PackageFamilyName + '!' + $desktop.Id
$executable = [IO.Path]::GetFullPath((Join-Path $package.InstallLocation $desktop.Executable))
$processName = [IO.Path]::GetFileNameWithoutExtension($executable)

function Wait-ForCodexWindow([int]$seconds, [uint32]$activatedId) {
  $clock = [Diagnostics.Stopwatch]::StartNew()
  do {
    $running = @(Get-Process -Name $processName -ErrorAction SilentlyContinue | Where-Object {
      $_.Path -eq $executable -and $_.MainWindowHandle -ne [IntPtr]::Zero
    })
    if ($running.Count -gt 0) {
      $match = $running | Where-Object Id -eq $activatedId | Select-Object -First 1
      if ($match) { return $match.Id }
      return $running[0].Id
    }
    Start-Sleep -Milliseconds 250
  } while ($clock.Elapsed.TotalSeconds -lt $seconds)
}

$nativePid = 0
try {
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class SwitchboardActivator
{
    [ComImport, Guid("2E941141-7F97-4756-BA1D-9DECDE894A3D")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IApplicationActivationManager
    {
        [PreserveSig]
        int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string appId,
            [MarshalAs(UnmanagedType.LPWStr)] string arguments, uint options, out uint processId);
    }

    [DllImport("ole32.dll", ExactSpelling = true)]
    private static extern int CoCreateInstance(ref Guid clsid, IntPtr outer, uint context,
        ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IApplicationActivationManager manager);

    [DllImport("ole32.dll", ExactSpelling = true)]
    private static extern int CoAllowSetForegroundWindow(
        [MarshalAs(UnmanagedType.IUnknown)] object manager, IntPtr reserved);

    public static uint Activate(string appId)
    {
        const uint LocalServer = 4;
        const uint NoErrorUi = 2;
        var clsid = new Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C");
        var iid = typeof(IApplicationActivationManager).GUID;
        IApplicationActivationManager manager;
        Marshal.ThrowExceptionForHR(CoCreateInstance(ref clsid, IntPtr.Zero, LocalServer, ref iid, out manager));
        try
        {
            CoAllowSetForegroundWindow(manager, IntPtr.Zero);
            uint id;
            Marshal.ThrowExceptionForHR(manager.ActivateApplication(appId, null, NoErrorUi, out id));
            return id;
        }
        finally
        {
            Marshal.ReleaseComObject(manager);
        }
    }
}
'@
  $nativePid = [SwitchboardActivator]::Activate($appId)
} catch {
  [Console]::Error.WriteLine('Native activation failed: ' + $_.Exception.GetBaseException().Message)
}

$started = if ($nativePid) { Wait-ForCodexWindow 15 $nativePid }
if (!$started) {
  Start-Process -FilePath (Join-Path $env:SystemRoot 'explorer.exe') -ArgumentList ('shell:AppsFolder\' + $appId)
  $started = Wait-ForCodexWindow 15 0
}
if (!$started) { throw 'Codex did not open a window' }
$started
`;

async function openCodexDesktop() {
  try {
    const pid = Number(await runPowerShell(launchScript, { timeout: 42000 }));
    if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('No Codex process');
    return pid;
  } catch {
    throw new Error('openFailed');
  }
}

module.exports = { codexExecutable, findCodexDesktop: storeCodexDirectory, closeCodexDesktop, openCodexDesktop };
