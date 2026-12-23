// Canvas 2D technical animations for IT Workplace English concepts (scalability, bottleneck, failover, etc.).
import type { Palette } from "./abstract.ts";

type DrawArgs = {
  w: number;
  h: number;
  t: number;
  bt: number;
  beat: number;
  labels: Record<string, string>;
  c: Palette;
};
type DrawFn = (ctx: CanvasRenderingContext2D, o: DrawArgs) => void;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};

function label(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  color: string,
  size = 14,
  align: CanvasTextAlign = "center",
) {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}

function header(ctx: CanvasRenderingContext2D, w: number, h: number, labels: Record<string, string>, c: Palette) {
  if (labels.title) label(ctx, labels.title, w * 0.5, h * 0.1, c.ink, 17);
  if (labels.sub) label(ctx, labels.sub, w * 0.5, h * 0.19, c.muted, 13);
}

function serverBox(ctx: CanvasRenderingContext2D, x: number, y: number, bw: number, bh: number, color: string, title: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 8);
  ctx.fill();
  label(ctx, title, x, y, "#ffffff", 11);
}

export const itAbstractKinds: Record<string, DrawFn> = {
  it_scalability: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const phase = (t * 0.55) % 4;
    const nodes = Math.min(6, 1 + Math.floor(phase * 1.6));
    // Load balancer on top
    serverBox(ctx, w * 0.5, h * 0.36, 130, 32, c.accent, "Load Balancer");
    // Scaling server nodes horizontally
    const startX = w * 0.5 - ((nodes - 1) * 86) / 2;
    for (let i = 0; i < nodes; i++) {
      const nx = startX + i * 86;
      const ny = h * 0.72;
      ctx.strokeStyle = c.good;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.36 + 16);
      ctx.lineTo(nx, ny - 22);
      ctx.stroke();
      serverBox(ctx, nx, ny, 70, 44, c.good, `Node ${i + 1}`);
    }
    label(ctx, `Active Replicas: ${nodes} / 6`, w * 0.5, h * 0.9, c.accent, 13);
  },

  it_bottleneck: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const cy = h * 0.58;
    // Funnel pipe narrowing in middle
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, cy - 60);
    ctx.lineTo(w * 0.42, cy - 16);
    ctx.lineTo(w * 0.58, cy - 16);
    ctx.lineTo(w * 0.92, cy - 52);
    ctx.moveTo(w * 0.08, cy + 60);
    ctx.lineTo(w * 0.42, cy + 16);
    ctx.lineTo(w * 0.58, cy + 16);
    ctx.lineTo(w * 0.92, cy + 52);
    ctx.stroke();
    // Congested requests queuing on left
    for (let i = 0; i < 12; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4) - 1;
      const px = w * 0.16 + col * 24 + Math.sin(t * 4 + i) * 3;
      const py = cy + row * 22;
      ctx.fillStyle = c.warn;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Single slow packet passing choke point
    const k = (t * 0.6) % 1;
    ctx.fillStyle = c.bad;
    ctx.beginPath();
    ctx.arc(w * 0.44 + k * w * 0.42, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "Queued Traffic", w * 0.22, h * 0.87, c.warn, 13);
    label(ctx, "Narrow Bottleneck", w * 0.5, h * 0.87, c.bad, 13);
    label(ctx, "Throttled Output", w * 0.8, h * 0.87, c.muted, 13);
  },

  it_failover: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const failed = (t % 6) > 2.4;
    const srcX = w * 0.18, srcY = h * 0.58;
    const priX = w * 0.78, priY = h * 0.4;
    const secX = w * 0.78, secY = h * 0.76;
    serverBox(ctx, srcX, srcY, 96, 40, c.accent, "Traffic");
    serverBox(ctx, priX, priY, 126, 42, failed ? c.bad : c.good, failed ? "Primary DOWN" : "Primary UP");
    serverBox(ctx, secX, secY, 126, 42, failed ? c.good : c.muted, failed ? "Standby ACTIVE" : "Standby Ready");
    // Draw active flow line
    const targetY = failed ? secY : priY;
    ctx.strokeStyle = failed ? c.good : c.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(srcX + 48, srcY);
    ctx.lineTo(priX - 63, targetY);
    ctx.stroke();
    const k = (t * 1.3) % 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(srcX + 48 + (priX - 63 - srcX - 48) * k, srcY + (targetY - srcY) * k, 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, failed ? "Automatic Failover Engaged (<40s)" : "Normal Primary Routing", w * 0.5, h * 0.92, failed ? c.good : c.accent, 13);
  },

  it_replication: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const pX = w * 0.22, pY = h * 0.58;
    serverBox(ctx, pX, pY, 120, 50, c.accent, "Tokyo Primary");
    const reps = [
      { x: w * 0.78, y: h * 0.4, name: "Osaka Replica 1" },
      { x: w * 0.78, y: h * 0.74, name: "Standby Replica 2" },
    ];
    reps.forEach((rep, idx) => {
      ctx.strokeStyle = c.good;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pX + 60, pY);
      ctx.lineTo(rep.x - 65, rep.y);
      ctx.stroke();
      serverBox(ctx, rep.x, rep.y, 130, 44, c.good, rep.name);
      for (let p = 0; p < 3; p++) {
        const k = (t * 0.7 + p / 3 + idx * 0.15) % 1;
        const bx = pX + 60 + (rep.x - 65 - pX - 60) * k;
        const by = pY + (rep.y - pY) * k;
        ctx.fillStyle = c.accent;
        ctx.fillRect(bx - 6, by - 6, 12, 12);
      }
    });
    label(ctx, "Continuous Multi-Region Sync", w * 0.5, h * 0.91, c.good, 13);
  },

  it_latency: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const lx = w * 0.16, rx = w * 0.84, y = h * 0.54;
    serverBox(ctx, lx, y, 90, 44, c.accent, "Client");
    serverBox(ctx, rx, y, 90, 44, c.good, "Cloud API");
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + 45, y - 10);
    ctx.lineTo(rx - 45, y - 10);
    ctx.moveTo(rx - 45, y + 10);
    ctx.lineTo(lx + 45, y + 10);
    ctx.stroke();
    const cycle = (t * 0.65) % 2;
    const going = cycle < 1;
    const k = going ? cycle : cycle - 1;
    const px = going ? lx + 45 + (rx - lx - 90) * k : rx - 45 - (rx - lx - 90) * k;
    const py = going ? y - 10 : y + 10;
    ctx.fillStyle = going ? c.warn : c.good;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    const ms = Math.round(9 + Math.sin(t * 2) * 2);
    label(ctx, going ? "Request →" : "← Response", w * 0.5, y - 34, going ? c.warn : c.good, 13);
    label(ctx, `Round-Trip Latency: ${ms} ms`, w * 0.5, h * 0.85, c.ink, 15);
  },

  it_orchestration: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    serverBox(ctx, w * 0.5, h * 0.34, 175, 34, c.accent, "K8s Control Plane");
    const nodes = [w * 0.22, w * 0.5, w * 0.78];
    nodes.forEach((nx, i) => {
      ctx.strokeStyle = c.muted;
      ctx.strokeRect(nx - 62, h * 0.54, 124, 92);
      label(ctx, `Worker Node ${i + 1}`, nx, h * 0.88, c.muted, 12);
      const bounce = Math.sin(t * 3 + i) * 3;
      serverBox(ctx, nx - 26, h * 0.67 + bounce, 44, 30, c.good, "Pod");
      serverBox(ctx, nx + 26, h * 0.67 - bounce, 44, 30, c.accent, "Pod");
      ctx.strokeStyle = "rgba(56,189,248,0.45)";
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.34 + 17);
      ctx.lineTo(nx, h * 0.54);
      ctx.stroke();
    });
  },

  it_reconciliation: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const k = ease((t % 4) / 2.6);
    const desiredX = w * 0.25, actualX = w * 0.75, y = h * 0.58;
    serverBox(ctx, desiredX, y, 130, 52, c.good, "Desired: 3 Pods");
    const driftY = y - (1 - k) * 44;
    serverBox(ctx, actualX, driftY, 130, 52, k > 0.85 ? c.good : c.warn, k > 0.85 ? "Actual: 3 Pods" : "Actual: 2 Pods");
    // Reconciliation arc
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(w * 0.5, y, 72, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    label(ctx, k > 0.85 ? "Converged ✓" : "Reconciling Drift...", w * 0.5, h * 0.88, k > 0.85 ? c.good : c.warn, 14);
  },

  it_ownership: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const stages = ["Design", "Build", "Deploy", "Operate"];
    const k = (t * 0.45) % 1;
    const x0 = w * 0.14, x1 = w * 0.86, y = h * 0.62;
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    stages.forEach((st, i) => {
      const sx = x0 + (i / 3) * (x1 - x0);
      const done = k >= i / 3;
      serverBox(ctx, sx, y, 82, 34, done ? c.good : c.muted, st);
    });
    const ex = x0 + k * (x1 - x0);
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(ex, y - 42, 14, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "Owner", ex, y - 66, c.accent, 12);
    label(ctx, "End-to-End Accountability", w * 0.5, h * 0.88, c.good, 13);
  },

  it_handshake: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const lx = w * 0.2, rx = w * 0.8;
    serverBox(ctx, lx, h * 0.58, 92, 90, c.accent, "Client");
    serverBox(ctx, rx, h * 0.58, 92, 90, c.good, "Server");
    const step = Math.floor((t * 0.9) % 3);
    const rows = [
      { y: h * 0.42, txt: "1. SYN →", from: lx + 46, to: rx - 46, col: c.accent },
      { y: h * 0.58, txt: "← 2. SYN-ACK", from: rx - 46, to: lx + 46, col: c.warn },
      { y: h * 0.74, txt: "3. ACK → Secured", from: lx + 46, to: rx - 46, col: c.good },
    ];
    rows.forEach((r, i) => {
      if (i > step) return;
      ctx.strokeStyle = r.col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(r.from, r.y);
      ctx.lineTo(r.to, r.y);
      ctx.stroke();
      label(ctx, r.txt, w * 0.5, r.y - 12, r.col, 12);
    });
  },

  it_jitter: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const y1 = h * 0.46, y2 = h * 0.74;
    label(ctx, "High Jitter (Irregular)", w * 0.5, y1 - 24, c.warn, 12);
    [0.12, 0.2, 0.46, 0.52, 0.82].forEach((p, i) => {
      ctx.fillStyle = c.warn;
      ctx.beginPath();
      ctx.arc(w * p + Math.sin(t * 5 + i) * 6, y1, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    label(ctx, "Low Jitter (Steady Dedicated Link)", w * 0.5, y2 - 24, c.good, 12);
    [0.15, 0.32, 0.5, 0.68, 0.85].forEach((p) => {
      ctx.fillStyle = c.good;
      ctx.beginPath();
      ctx.arc(w * p, y2, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  },

  it_idempotent: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const run = 1 + (Math.floor(t * 0.9) % 3);
    serverBox(ctx, w * 0.22, h * 0.58, 120, 44, c.accent, `Retry #${run}`);
    serverBox(ctx, w * 0.76, h * 0.58, 150, 56, c.good, "Exact Same State (1)");
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.22 + 60, h * 0.58);
    ctx.lineTo(w * 0.76 - 75, h * 0.58);
    ctx.stroke();
    label(ctx, `Executed ${run}× → Zero Duplicates`, w * 0.5, h * 0.88, c.good, 14);
  },

  it_routing: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const ax = w * 0.2, ox = w * 0.8, y = h * 0.58;
    serverBox(ctx, ax, y, 118, 56, c.accent, "AWS Tokyo VPC");
    serverBox(ctx, ox, y, 118, 56, c.good, "OCI Osaka VCN");
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ax + 59, y - 12);
    ctx.lineTo(ox - 59, y - 12);
    ctx.stroke();
    ctx.strokeStyle = c.good;
    ctx.beginPath();
    ctx.moveTo(ox - 59, y + 12);
    ctx.lineTo(ax + 59, y + 12);
    ctx.stroke();
    const k = (t * 0.8) % 1;
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(ax + 59 + (ox - ax - 118) * k, y - 12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.good;
    ctx.beginPath();
    ctx.arc(ox - 59 - (ox - ax - 118) * k, y + 12, 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "BGP Bidirectional Routing Active", w * 0.5, h * 0.88, c.ink, 13);
  },

  it_coupling: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const y = h * 0.58;
    serverBox(ctx, w * 0.18, y, 102, 46, c.accent, "Collector");
    serverBox(ctx, w * 0.5, y, 120, 46, c.good, "EventBridge");
    serverBox(ctx, w * 0.82, y, 102, 46, c.accent, "Notifier");
    const k = (t * 0.9) % 1;
    ctx.strokeStyle = c.good;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.18 + 51, y);
    ctx.lineTo(w * 0.82 - 51, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = c.warn;
    ctx.beginPath();
    ctx.arc(w * 0.24 + k * w * 0.52, y, 7, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "Asynchronous Loose Coupling", w * 0.5, h * 0.88, c.good, 13);
  },

  it_monitoring: (ctx, { w, h, t, labels, c }) => {
    header(ctx, w, h, labels, c);
    const x0 = w * 0.12, x1 = w * 0.88, baseY = h * 0.78, threshY = h * 0.44;
    ctx.strokeStyle = c.warn;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, threshY);
    ctx.lineTo(x1, threshY);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, "Threshold", x1 - 40, threshY - 12, c.warn, 12);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 50; i++) {
      const p = i / 50;
      const px = x0 + p * (x1 - x0);
      const spike = Math.exp(-Math.pow((p - 0.65) * 12, 2)) * 105;
      const py = baseY - 26 - Math.sin(p * 12 + t * 2) * 10 - spike;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = c.bad;
    ctx.beginPath();
    ctx.arc(x0 + 0.65 * (x1 - x0), threshY - 26, 7 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, "Anomaly Detected & Correlated", w * 0.5, h * 0.9, c.bad, 13);
  },
};
