// R293: how much of the GPU other programs use while a benchmark runs (Windows only). The benchmark's headless
// Chrome shares the GPU with everything else on the machine (a video, another browser, a second headless run): a few
// seconds of that and the frame rate drops for reasons that have nothing to do with the game. The bench reports it
// next to each scene, so a scene under 30 FPS says whether the machine was busy at the time.
//
// Samples the Windows performance counters through WMI (the class names do not change with the system's language,
// the counter paths of Get-Counter do) with a 400 ms pause between samples, plus the time the two WMI queries take: the
// 3D engine's use per process, the benchmark's own
// Chrome (the process `rootPid` and its children: the GPU process, the renderers) apart from the rest.
import { spawn } from 'node:child_process';

const SCRIPT = `
$root = [int]$args[0]
while ($true) {
  try {
    $procs = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,Name
    $mine = @{ $root = $true }
    for ($pass = 0; $pass -lt 4; $pass++) { foreach ($p in $procs) { if ($mine[[int]$p.ParentProcessId]) { $mine[[int]$p.ProcessId] = $true } } }
    $names = @{}; foreach ($p in $procs) { $names[[int]$p.ProcessId] = $p.Name }
    $use = @{}
    foreach ($e in (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine)) {
      if ($e.Name -like '*engtype_3D' -and $e.UtilizationPercentage -gt 0 -and $e.Name -match 'pid_(\\d+)') { $id = [int]$Matches[1]; $use[$id] = $use[$id] + [int]$e.UtilizationPercentage }
    }
    $self = 0; $others = @()
    foreach ($id in $use.Keys) { if ($mine[$id]) { $self += $use[$id] } else { $others += @{ pid = $id; name = $names[$id]; use = $use[$id] } } }
    [Console]::Out.WriteLine((@{ t = [DateTimeOffset]::Now.ToUnixTimeMilliseconds(); self = $self; others = $others } | ConvertTo-Json -Compress -Depth 3))
  } catch { }
  Start-Sleep -Milliseconds 400
}
`;

/**
 * Start sampling. Returns null where it cannot run (not Windows, no PowerShell). `between(t0, t1)` summarises the
 * samples taken in that span of Date.now(): the bench's own share and the busiest other programs.
 */
export function watchGpu(rootPid) {
  if (process.platform !== 'win32' || !rootPid) return null;
  let child;
  try {
    // -EncodedCommand (UTF-16LE in base64): the script's quotes and line breaks survive the command line.
    const command = Buffer.from(`& {${SCRIPT}} ${rootPid}`, 'utf16le').toString('base64');
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', command], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  } catch { return null; }
  const samples = [];
  let buffer = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      try {
        const sample = JSON.parse(line);
        sample.others = [].concat(sample.others ?? []);
        samples.push(sample);
      } catch { /* a partial line */ }
    }
  });
  child.on('error', () => {});
  return {
    samples,
    between(t0, t1) {
      const inside = samples.filter(sample => sample.t >= t0 && sample.t <= t1);
      if (!inside.length) return null;
      const byName = new Map();
      let peak = 0;
      for (const sample of inside) {
        const total = sample.others.reduce((sum, other) => sum + other.use, 0);
        peak = Math.max(peak, total);
        for (const other of sample.others) byName.set(other.name ?? `pid ${other.pid}`, Math.max(byName.get(other.name ?? `pid ${other.pid}`) ?? 0, other.use));
      }
      const mean = inside.reduce((sum, sample) => sum + sample.others.reduce((s, other) => s + other.use, 0), 0) / inside.length;
      return {
        samples: inside.length,
        self: Math.round(inside.reduce((sum, sample) => sum + sample.self, 0) / inside.length),
        othersMean: Math.round(mean), othersPeak: peak,
        top: [...byName.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, use]) => ({ name, use })),
      };
    },
    stop() { try { child.kill(); } catch { /* gone */ } },
  };
}
