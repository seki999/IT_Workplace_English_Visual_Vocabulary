// Procedural 3D IT infrastructure & cloud-native models for Three.js. No external model files.
import * as THREE from "three";
import { ball, box, cyl, group, mesh, metal, std, type Builder, type Model } from "./prims.ts";

export const itBuilders: Record<string, Builder> = {
  server_rack: (): Model => {
    const chassis = box(0.95, 1.75, 0.72, std("#1f2d42", { roughness: 0.4, metalness: 0.55 }), 0, 0.9, 0);
    const leds: THREE.Mesh[] = [];
    const blades: THREE.Object3D[] = [];
    for (let i = 0; i < 4; i++) {
      const y = 0.35 + i * 0.36;
      blades.push(box(0.84, 0.24, 0.06, metal("#2f4562"), 0, y, 0.36));
      const led = box(0.09, 0.06, 0.05, std("#22d3ee", { emissive: "#22d3ee", emissiveIntensity: 0.9 }), 0.28, y, 0.39);
      leds.push(led);
    }
    const g = group(chassis, ...blades, ...leds);
    return {
      object: g,
      update: ({ t }) => {
        leds.forEach((led, idx) => {
          const mat = led.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 0.5 + Math.abs(Math.sin(t * 3 + idx * 1.1)) * 0.9;
        });
      },
    };
  },

  k8s_pod: (): Model => {
    const shell = mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.05, 6),
      std("#2563eb", { transparent: true, opacity: 0.42, roughness: 0.2 }),
      0, 0.9, 0,
    );
    const core = box(0.46, 0.46, 0.46, std("#38bdf8", { emissive: "#0ea5e9", emissiveIntensity: 0.65 }), 0, 0.9, 0);
    const sidecar = box(0.24, 0.32, 0.24, std("#10b981", { emissive: "#10b981", emissiveIntensity: 0.55 }), 0.42, 0.78, 0.22);
    const ring = mesh(new THREE.TorusGeometry(0.75, 0.035, 10, 28), std("#7dd3fc", { emissive: "#38bdf8", emissiveIntensity: 0.7 }), 0, 0.9, 0);
    ring.rotation.x = Math.PI / 2;
    const g = group(shell, core, sidecar, ring);
    return {
      object: g,
      update: ({ t }) => {
        core.rotation.y = t * 1.1;
        ring.rotation.z = -t * 0.8;
        g.position.y = Math.sin(t * 2) * 0.08;
      },
    };
  },

  cloud_hub: (): Model => {
    const base = cyl(0.72, 0.85, 0.28, std("#1e3a5f", { metalness: 0.4, roughness: 0.35 }), 0, 0.25, 0);
    const puffs = [
      ball(0.42, std("#e0f2fe", { emissive: "#38bdf8", emissiveIntensity: 0.28 }), -0.35, 0.95, 0),
      ball(0.52, std("#f0f9ff", { emissive: "#38bdf8", emissiveIntensity: 0.32 }), 0, 1.12, 0),
      ball(0.4, std("#e0f2fe", { emissive: "#38bdf8", emissiveIntensity: 0.28 }), 0.38, 0.94, 0),
    ];
    const orbiters = [0, 1, 2].map((i) =>
      ball(0.11, std(i === 1 ? "#34d399" : "#38bdf8", { emissive: i === 1 ? "#10b981" : "#0ea5e9", emissiveIntensity: 0.8 }), 0, 1.0, 0),
    );
    const g = group(base, ...puffs, ...orbiters);
    return {
      object: g,
      update: ({ t }) => {
        orbiters.forEach((orb, idx) => {
          const ang = t * 1.4 + (idx * Math.PI * 2) / 3;
          orb.position.set(Math.cos(ang) * 0.95, 1.05 + Math.sin(t * 2 + idx) * 0.14, Math.sin(ang) * 0.95);
        });
      },
    };
  },

  network_router: (): Model => {
    const body = cyl(0.7, 0.72, 0.34, std("#0f766e", { roughness: 0.35, metalness: 0.5 }), 0, 0.45, 0);
    const cap = cyl(0.62, 0.62, 0.05, std("#14b8a6", { emissive: "#0d9488", emissiveIntensity: 0.45 }), 0, 0.64, 0);
    const antL = cyl(0.03, 0.03, 0.75, metal("#cbd5e1"), -0.35, 0.95, -0.2);
    const antR = cyl(0.03, 0.03, 0.75, metal("#cbd5e1"), 0.35, 0.95, -0.2);
    const pulse = mesh(new THREE.TorusGeometry(0.85, 0.025, 8, 32), std("#38bdf8", { emissive: "#38bdf8", emissiveIntensity: 0.85, transparent: true, opacity: 0.75 }), 0, 0.65, 0);
    pulse.rotation.x = Math.PI / 2;
    const g = group(body, cap, antL, antR, pulse);
    return {
      object: g,
      update: ({ t }) => {
        const s = 0.7 + ((t * 0.65) % 1) * 0.9;
        pulse.scale.setScalar(s);
        (pulse.material as THREE.MeshStandardMaterial).opacity = Math.max(0.08, 1 - ((t * 0.65) % 1));
      },
    };
  },

  database_cylinder: (): Model => {
    const disks = [0, 1, 2].map((i) =>
      cyl(0.62, 0.62, 0.34, std("#1d4ed8", { roughness: 0.3, metalness: 0.45 }), 0, 0.3 + i * 0.42, 0),
    );
    const rings = [0, 1, 2].map((i) => {
      const r = mesh(new THREE.TorusGeometry(0.64, 0.03, 8, 28), std("#38bdf8", { emissive: "#22d3ee", emissiveIntensity: 0.8 }), 0, 0.45 + i * 0.42, 0);
      r.rotation.x = Math.PI / 2;
      return r;
    });
    const g = group(...disks, ...rings);
    return {
      object: g,
      update: ({ t }) => {
        rings.forEach((r, idx) => {
          (r.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.abs(Math.sin(t * 2.5 - idx * 0.9)) * 0.9;
        });
      },
    };
  },

  shield_vault: (): Model => {
    const outer = mesh(new THREE.OctahedronGeometry(0.75, 0), std("#059669", { transparent: true, opacity: 0.42, roughness: 0.2 }), 0, 1.0, 0);
    const core = box(0.42, 0.52, 0.34, std("#f59e0b", { emissive: "#d97706", emissiveIntensity: 0.45, metalness: 0.6 }), 0, 1.0, 0);
    const pedestal = cyl(0.55, 0.65, 0.22, std("#1e293b", { metalness: 0.5 }), 0, 0.14, 0);
    const g = group(pedestal, outer, core);
    return {
      object: g,
      update: ({ t }) => {
        outer.rotation.y = t * 0.7;
        core.rotation.y = -t * 0.9;
      },
    };
  },

  pipeline_gate: (): Model => {
    const leftPost = box(0.16, 1.65, 0.2, std("#334155", { metalness: 0.5 }), -0.7, 0.85, 0);
    const rightPost = box(0.16, 1.65, 0.2, std("#334155", { metalness: 0.5 }), 0.7, 0.85, 0);
    const topBeam = box(1.56, 0.18, 0.22, std("#10b981", { emissive: "#10b981", emissiveIntensity: 0.65 }), 0, 1.65, 0);
    const packet = box(0.32, 0.32, 0.32, std("#38bdf8", { emissive: "#38bdf8", emissiveIntensity: 0.8 }), 0, 0.75, 0);
    const g = group(leftPost, rightPost, topBeam, packet);
    return {
      object: g,
      update: ({ t }) => {
        packet.position.z = -0.9 + ((t * 0.9) % 1.8);
        packet.rotation.y = t * 1.6;
      },
    };
  },

  metric_screen: (): Model => {
    const stand = cyl(0.08, 0.26, 0.45, std("#334155"), 0, 0.22, 0);
    const frame = box(1.55, 0.98, 0.08, std("#0f172a", { metalness: 0.45 }), 0, 0.96, 0);
    const bars = [0, 1, 2, 3, 4].map((i) =>
      box(0.18, 0.35 + (i % 3) * 0.14, 0.06, std(i === 3 ? "#f59e0b" : "#22d3ee", { emissive: i === 3 ? "#f59e0b" : "#0ea5e9", emissiveIntensity: 0.75 }), -0.5 + i * 0.25, 0.75, 0.06),
    );
    const g = group(stand, frame, ...bars);
    return {
      object: g,
      update: ({ t }) => {
        bars.forEach((b, idx) => {
          const s = 0.6 + Math.abs(Math.sin(t * 2.2 + idx * 0.7)) * 0.85;
          b.scale.y = s;
        });
      },
    };
  },
};
