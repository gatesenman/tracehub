'use strict';

const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const exec = promisify(execFile);

// Enumerate all top-level browser windows in this desktop session. A
// process's MainWindowHandle alone misses additional Chrome/Edge windows.
const script = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class BrowserWindows {
  public delegate bool Callback(IntPtr hwnd, IntPtr data);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Callback cb, IntPtr data);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint id);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hwnd, StringBuilder name, int max);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);
  public static uint ProcessId(IntPtr hwnd) {
    uint id;
    GetWindowThreadProcessId(hwnd, out id);
    return id;
  }
}
'@
function Get-BrowserWindows {
  $processes = @{}
  Get-Process -Name $processNames -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $processes[[uint32]$_.Id] = @{
        browserId = @{ chrome = 'chrome'; msedge = 'edge' }[$_.ProcessName]
        startedAt = ([DateTimeOffset]$_.StartTime).ToUnixTimeMilliseconds()
      }
    } catch {}
  }
  $windows = [Collections.Generic.List[object]]::new()
  $cb = [BrowserWindows+Callback]{
    param($hwnd, $data)
    $owner = [BrowserWindows]::ProcessId($hwnd)
    if ($processes.ContainsKey($owner) -and [BrowserWindows]::IsWindowVisible($hwnd)) {
      $name = [Text.StringBuilder]::new(64)
      [void][BrowserWindows]::GetClassName($hwnd, $name, $name.Capacity)
      if ($name.ToString() -eq 'Chrome_WidgetWin_1') {
        $process = $processes[$owner]
        $windows.Add(@{
          id = "$owner/$($hwnd.ToInt64())/$($process.startedAt)"
          browserId = $process.browserId
          startedAt = $process.startedAt
          hwnd = $hwnd.ToInt64()
          owner = $owner
        })
      }
    }
    return $true
  }
  [void][BrowserWindows]::EnumWindows($cb, [IntPtr]::Zero)
  return $windows.ToArray()
}
`;

async function browserWindows(expected = null, browserIds = ['chrome', 'edge']) {
  if (process.platform !== 'win32') throw new Error('自动关闭浏览器窗口当前支持 Windows。');
  const names = browserIds.flatMap((id) => id === 'chrome' ? ['chrome'] : id === 'edge' ? ['msedge'] : []);
  if (!names.length) return { windows: [] };
  const processNames = `$processNames = @(${names.map((name) => "'"+name+"'").join(',')})\n`;
  const prefix = expected !== null
    ? `$expected = '${JSON.stringify(expected.filter((id) => /^\d+\/\d+\/\d+$/.test(id)))}' | ConvertFrom-Json\n`
    : '$expected = $null\n';
  const command = processNames + prefix + script + String.raw`
$initial = @(Get-BrowserWindows)
if ($null -eq $expected) {
  ConvertTo-Json -InputObject @{ windows = $initial } -Compress -Depth 4
  exit
}
if ((@($expected | Sort-Object) -join ',') -ne (@($initial.id | Sort-Object) -join ',')) {
  ConvertTo-Json -InputObject @{ changed = $true; windows = $initial } -Compress -Depth 4
  exit
}
foreach ($w in $initial) {
  $handle = [IntPtr]$w.hwnd
  if ([BrowserWindows]::ProcessId($handle) -eq $w.owner) {
    [void][BrowserWindows]::PostMessage($handle, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)
  }
}
Start-Sleep -Milliseconds 2000
ConvertTo-Json -InputObject @{ windows = @(Get-BrowserWindows) } -Compress -Depth 4
`;
  const powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const { stdout } = await exec(powershell, [
    '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64'),
  ], { windowsHide: true, timeout: 15000 });
  return JSON.parse(stdout);
}

module.exports = { browserWindows };
