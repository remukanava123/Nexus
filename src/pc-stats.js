// CPU, GPU and RAM use for the overlay's PC usage widget. Only runs while that widget is on screen.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const ps = require('./ps');

const WIN = process.platform === 'win32';
const SMI = WIN ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe') : 'nvidia-smi';
const GB = 1024 ** 3;

function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) { idle += c.times.idle; for (const v of Object.values(c.times)) total += v; }
  return { idle, total };
}

// Linux: AMD's driver keeps a plain number in a file. The busiest card, when there are two.
function amdLinux() {
  let best = null;
  try {
    for (const c of fs.readdirSync('/sys/class/drm')) {
      if (!/^card\d+$/.test(c)) continue;
      try { best = Math.max(best || 0, parseInt(fs.readFileSync(`/sys/class/drm/${c}/device/gpu_busy_percent`, 'utf8'), 10) || 0); } catch {}
    }
  } catch {}
  return best;
}

// Calls onStats({ cpu, gpu, ram, usedGb, totalGb }) every 2 s. cpu, gpu and ram are 0-100; gpu is null when this PC doesn't say.
// CPU and RAM come from the operating system, so any make of processor works.
function startUsage(onStats) {
  let prev = cpuTimes(), gpu = null, child = null, stopped = false, readGpu = () => gpu;
  const setGpu = (t) => { const n = parseInt(t, 10); gpu = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };

  // AMD, Intel and any NVIDIA card without its own tool
  function anyCard() {
    if (stopped) return;
    if (!WIN) { readGpu = amdLinux; return; }
    child = ps.run(`${ps.loader()}\n[NXGpu]::Watch(2000, [Console]::Out)`, { onLine: (l) => { if (l.startsWith('G|')) setGpu(l.slice(2)); }, onExit: () => { gpu = null; } });
  }
  // NVIDIA: its own tool comes with the driver, prints a number every 2 s and costs next to nothing
  let worked = false, over = false;
  const fallBack = () => { if (over) return; over = true; gpu = null; if (!worked) anyCard(); };
  child = spawn(SMI, ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits', '-i', '0', '-l', '2'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  child.on('error', fallBack);
  child.on('exit', fallBack);
  if (child.stdout) child.stdout.on('data', (d) => { const t = String(d).trim().split(/\s+/).pop(); if (/^\d+$/.test(t)) worked = true; setGpu(t); });

  const timer = setInterval(() => {
    const now = cpuTimes(), total = now.total - prev.total;
    const cpu = total > 0 ? Math.round((1 - (now.idle - prev.idle) / total) * 100) : 0;
    prev = now;
    const all = os.totalmem(), used = all - os.freemem();
    onStats({ cpu, gpu: readGpu(), ram: Math.round((used / all) * 100), usedGb: Math.round((used / GB) * 10) / 10, totalGb: Math.round(all / GB) });
  }, 2000);
  return { stop() { stopped = true; clearInterval(timer); if (child) { try { child.kill(); } catch {} } } };
}

module.exports = { startUsage };
