// R294: how much memory the headless Chrome's processes hold (Windows only). The page's JS heap is only part of
// it: decoded audio, images and the GPU's own copies live in the renderer and GPU processes outside V8, so the
// memory scenario reads the operating system's numbers for each process of the benchmark's Chrome (the process
// `rootPid` and its children), grouped by Chrome's process type (browser, renderer, gpu-process, utility…).
//
// One PowerShell call per snapshot, through WMI (Win32_Process for the tree and the command lines,
// Win32_PerfFormattedData_PerfProc_Process for private bytes and the private working set): the class names do not
// change with the system's language, the counter paths of Get-Counter do (R293).
import { spawnSync } from 'node:child_process';

const SCRIPT = `
$root = [int]$args[0]
$procs = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,CommandLine
$mine = @{ $root = $true }
for ($pass = 0; $pass -lt 4; $pass++) { foreach ($p in $procs) { if ($mine[[int]$p.ParentProcessId]) { $mine[[int]$p.ProcessId] = $true } } }
$perf = @{}
foreach ($q in (Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -Property IDProcess,PrivateBytes,WorkingSetPrivate)) { $perf[[int]$q.IDProcess] = $q }
$out = @()
foreach ($p in $procs) {
  $id = [int]$p.ProcessId
  if (-not $mine[$id]) { continue }
  $type = 'browser'; $sub = ''
  if ($p.CommandLine -match '--type=([a-z-]+)') { $type = $Matches[1] }
  if ($p.CommandLine -match '--utility-sub-type=([A-Za-z.]+)') { $sub = $Matches[1] }
  $q = $perf[$id]
  $out += @{ pid = $id; type = $type; sub = $sub; private = [double]$q.PrivateBytes; workingSet = [double]$q.WorkingSetPrivate }
}
[Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 3 @($out)))
`;

/**
 * A snapshot of the Chrome tree under `rootPid`, in MB: `{ total, byType: { renderer, 'gpu-process', … }, processes }`
 * with private bytes (`private`) and the private working set (`workingSet`) for each. Null where it cannot run.
 */
export function processMemory(rootPid) {
  if (process.platform !== 'win32' || !rootPid) return null;
  const command = Buffer.from(`& {${SCRIPT}} ${rootPid}`, 'utf16le').toString('base64');
  const run = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', command], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  if (run.status !== 0 || !run.stdout.trim()) return null;
  let processes;
  try { processes = JSON.parse(run.stdout.trim()); } catch { return null; }
  if (!Array.isArray(processes)) processes = [processes];
  const mb = bytes => +(bytes / 1048576).toFixed(1);
  const byType = {};
  let totalPrivate = 0;
  let totalWorking = 0;
  for (const proc of processes) {
    const key = proc.sub ? `${proc.type}:${proc.sub.replace(/\.mojom\.\w+$/, '')}` : proc.type;
    byType[key] ??= { count: 0, private: 0, workingSet: 0 };
    byType[key].count++;
    byType[key].private += proc.private;
    byType[key].workingSet += proc.workingSet;
    totalPrivate += proc.private;
    totalWorking += proc.workingSet;
  }
  for (const entry of Object.values(byType)) { entry.private = mb(entry.private); entry.workingSet = mb(entry.workingSet); }
  return { private: mb(totalPrivate), workingSet: mb(totalWorking), byType, processes: processes.map(proc => ({ ...proc, private: mb(proc.private), workingSet: mb(proc.workingSet) })) };
}
