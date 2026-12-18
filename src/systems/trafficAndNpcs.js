// Left-Hand-Drive Japanese Traffic AI (10 Sculpted GLB Vehicles) & Realistic Visible Rigged 3D NPCs
import * as THREE from 'three';
import { BLOCK_SIZE, WORLD_MIN, WORLD_MAX } from '../world/districts.js';
import { RealisticVehicle } from '../entities/realisticVehicles.js';
import { RealisticHumanoidRig } from '../entities/realisticCharacters.js';
import { clamp, lerpAngle, dist2D } from '../utils/prng.js';

const NPC_PROFILES = [
  { role: 'Cidadã', modelKey: 'yuki', tint: '#f1f5f9', accent: '#ff2a85', dialog: ['Shibuya Nexus sob a chuva neon está incrível hoje.', 'Você viu a Akira Cyber-Bike estacionada perto do cruzamento?', 'Tome cuidado nos becos a oeste de Kabuki.'] },
  { role: 'Executiva', modelKey: 'yuki', tint: '#475569', accent: '#00e5ff', dialog: ['A Corporação ECHO reforçou a torre de vidro lá no setor sul.', 'Estou correndo para pegar o monotrilho elevado!', 'Se precisar de armas, a Akiba Cyber-Arms fica na esquina sudeste.'] },
  { role: 'Turista', modelKey: 'yuki', tint: '#f472b6', accent: '#fde047', dialog: ['As cerejeiras iluminadas no meio dos arranha-céus são lindas!', 'Adoro o cheiro de ramen vindo da Kurosaki Ramen 24H!', 'Primeira vez em Neo Tokyo 2099!'] },
  { role: 'Agente Urbano', modelKey: 'ren', tint: '#1e293b', accent: '#38bdf8', dialog: ['Mantenha a ordem no cruzamento de Shibuya.', 'Dirija sempre pelo lado esquerdo das avenidas.', 'Os drones quadricópteros estão monitorando o perímetro.'] },
  { role: 'Mecânico', modelKey: 'ren', tint: '#475569', accent: '#f59e0b', dialog: ['Passa na Cyber-Garage que eu deixo seu carro ou moto voando!', 'Experimente o Aero-Spinner 2099 — aperte Espaço para decolar!', 'Pintura metálica e neon novo na hora.'] },
  { role: 'Androide Civil', modelKey: 'android', tint: '#cbd5e1', accent: '#00f5d4', dialog: ['Unidade A-09 operacional. Trânsito e clima analisados.', 'Bem-vindo ao setor comercial Shibuya Nexus.', 'Detectando assinatura neural ECHO no seu implante.'] },
  { role: 'Segurança Cyber', modelKey: 'android', tint: '#1e293b', accent: '#6366f1', dialog: ['Área monitorada 24 horas por drones.', 'Respeite os semáforos do cruzamento principal.', 'Protocolo de segurança nível verde.'] },
];

const NPC_NAMES = [
  'Sakura', 'Haruto', 'Aoi', 'Kenji', 'Hina', 'Takumi', 'Mika', 'Sora',
  'Rina', 'Kaito', 'A-09', 'RX-4', 'Mei', 'Ryota', 'Yumi', 'Daiki', 'Nana', 'Renji',
];

export class TrafficAndNpcManager {
  constructor(scene, physics, assets, sound) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.sound = sound;

    this.vehicles = [];
    this.npcs = [];
    this.yuki = null;

    this._spawnShowcaseVehicles();
    this._spawnTraffic();
    this._spawnNpcs();
  }

  setDensity() {}

  _spawnShowcaseVehicles() {
    // Diverse real sculpted GLB vehicles parked cleanly along curb lanes near Shibuya Scramble!
    const starters = [
      { id: 'kuroda_gt', x: -6.2, z: 18.0, yaw: Math.PI },            // Glossy Ferrari 458 convertible right ahead of Ren!
      { id: 'akira_moto', x: -6.4, z: 11.8, yaw: Math.PI * 0.85 },    // Cyberpunk Motorcycle right on the corner!
      { id: 'cyber_gt', x: 6.2, z: -18.5, yaw: 0 },                   // Futuristic Cyberpunk Sports Car!
      { id: 'valkyrie_concept', x: 18.5, z: 6.2, yaw: -Math.PI / 2 }, // Valkyrie Hyperion on East Avenue!
      { id: 'drift_sedan', x: -19.5, z: -6.2, yaw: Math.PI / 2 },     // JDM Drift Sedan outside Cyber-Garage!
      { id: 'aero_spinner', x: 6.2, z: 42.0, yaw: Math.PI },          // Real Flying Car (Space to ascend!)
      { id: 'npd_police', x: -6.2, z: -42.0, yaw: 0 },                // Authentic Black & White Japanese Police Car!
    ];
    for (const s of starters) {
      const v = new RealisticVehicle(this.scene, this.physics, this.assets, s.id, s.x, s.z, s.yaw, { isParked: true });
      this.vehicles.push(v);
    }
  }

  spawnVehicleAt(specId, x, z, yaw = 0, opts = {}) {
    const v = new RealisticVehicle(this.scene, this.physics, this.assets, specId, x, z, yaw, opts);
    this.vehicles.push(v);
    return v;
  }

  _spawnTraffic() {
    const configs = [
      { type: 'neo_taxi', axis: 'z', dir: 1, road: 0, pos: -52 },
      { type: 'cyber_gt', axis: 'z', dir: -1, road: 0, pos: 52 },
      { type: 'drift_sedan', axis: 'x', dir: 1, road: 0, pos: -54 },
      { type: 'delivery_van', axis: 'x', dir: -1, road: 0, pos: 54 },
      { type: 'city_bus', axis: 'z', dir: 1, road: 1, pos: -40 },
      { type: 'neo_taxi', axis: 'z', dir: -1, road: -1, pos: 40 },
      { type: 'npd_police', axis: 'x', dir: 1, road: -1, pos: -36 },
      { type: 'cyber_gt', axis: 'x', dir: -1, road: 1, pos: 36 },
    ];
    configs.forEach((cfg) => {
      const laneOff = 3.6; // Japanese Left-Hand Drive!
      let x, z, yaw;
      if (cfg.axis === 'z') {
        x = cfg.road * BLOCK_SIZE + (cfg.dir > 0 ? laneOff : -laneOff);
        z = cfg.pos;
        yaw = cfg.dir > 0 ? 0 : Math.PI;
      } else {
        x = cfg.pos;
        z = cfg.road * BLOCK_SIZE + (cfg.dir > 0 ? -laneOff : laneOff);
        yaw = cfg.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      const v = new RealisticVehicle(this.scene, this.physics, this.assets, cfg.type, x, z, yaw, {
        isTraffic: true,
        aiAxis: cfg.axis,
        aiDir: cfg.dir,
      });
      v.driver = 'ai';
      this.vehicles.push(v);
    });
  }

  _spawnNpcs() {
    // 1. Story Companion YUKI TANAKA (Fixed Upright Michelle.glb!) waiting at Shibuya Scramble NE Corner!
    const yukiRig = new RealisticHumanoidRig(this.assets, {
      modelKey: 'yuki',
      outfitTint: '#f472b6',
      accentColor: '#00e5ff',
      bodyBuild: 1.0,
    });
    yukiRig.root.position.set(12.2, 0.22, -12.2);
    this.scene.add(yukiRig.root);
    this.yuki = {
      id: 'npc_yuki',
      name: 'Yuki Tanaka',
      role: 'Aliada Hacker',
      rig: yukiRig,
      position: new THREE.Vector3(12.2, 0.22, -12.2),
      yaw: -Math.PI * 0.75,
      alive: true,
      isStoryNpc: true,
      dialog: [
        'Ren! Que alívio te encontrar aqui no cruzamento de Shibuya Nexus. O sinal da ECHO no seu implante disparou!',
        'Dica: use F para dirigir o Kuroda GT-99, a Akira Cyber-Bike ou o Aero-Spinner voador! P abre o Celular e M abre o GPS.',
        'Vamos derrubar a Corporação ECHO juntos — siga o marcador dourado no seu minimapa!',
      ],
    };
    this.npcs.push(this.yuki);

    // 2. 18 Visible Realistic 3D Citizens walking cleanly along unobstructed outer sidewalk lanes (x/z = ±11.2m)!
    const walkPaths = [
      { x: -11.2, z: 22, axis: 'z', dir: 1, min: 12, max: 52 },
      { x: -11.2, z: 38, axis: 'z', dir: -1, min: 12, max: 52 },
      { x: 11.2, z: -22, axis: 'z', dir: -1, min: -52, max: -12 },
      { x: 11.2, z: -38, axis: 'z', dir: 1, min: -52, max: -12 },
      { x: 11.2, z: 24, axis: 'z', dir: 1, min: 12, max: 52 },
      { x: 11.2, z: 42, axis: 'z', dir: -1, min: 12, max: 52 },
      { x: -11.2, z: -24, axis: 'z', dir: -1, min: -52, max: -12 },
      { x: -11.2, z: -42, axis: 'z', dir: 1, min: -52, max: -12 },
      { x: 22, z: 11.2, axis: 'x', dir: 1, min: 12, max: 52 },
      { x: 38, z: 11.2, axis: 'x', dir: -1, min: 12, max: 52 },
      { x: -22, z: -11.2, axis: 'x', dir: -1, min: -52, max: -12 },
      { x: -38, z: -11.2, axis: 'x', dir: 1, min: -52, max: -12 },
      { x: 24, z: -11.2, axis: 'x', dir: 1, min: 12, max: 52 },
      { x: -24, z: 11.2, axis: 'x', dir: -1, min: -52, max: -12 },
      // Crosswalk pedestrians crossing Shibuya Scramble!
      { x: -10.8, z: -4, axis: 'z', dir: 1, min: -16, max: 16 },
      { x: 10.8, z: 5, axis: 'z', dir: -1, min: -16, max: 16 },
      { x: -5, z: -10.8, axis: 'x', dir: 1, min: -16, max: 16 },
      { x: 6, z: 10.8, axis: 'x', dir: -1, min: -16, max: 16 },
    ];

    walkPaths.forEach((wp, i) => {
      const prof = NPC_PROFILES[i % NPC_PROFILES.length];
      const rig = new RealisticHumanoidRig(this.assets, {
        modelKey: prof.modelKey,
        outfitTint: prof.tint,
        accentColor: prof.accent,
        bodyBuild: 0.96 + (i % 3) * 0.04,
      });
      rig.root.position.set(wp.x, 0.22, wp.z);
      this.scene.add(rig.root);

      this.npcs.push({
        id: `npc_${i}`,
        name: `${NPC_NAMES[i % NPC_NAMES.length]} (${prof.role})`,
        role: prof.role,
        dialog: prof.dialog,
        rig,
        position: new THREE.Vector3(wp.x, 0.22, wp.z),
        yaw: wp.axis === 'z' ? (wp.dir > 0 ? 0 : Math.PI) : wp.dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        walkAxis: wp.axis,
        walkDir: wp.dir,
        minBound: wp.min,
        maxBound: wp.max,
        speed: 1.45 + (i % 3) * 0.22,
        alive: true,
        talkTimer: (i % 5 === 0) ? 2.5 : -6.0,
        fleeTimer: 0,
      });
    });
  }

  alertPanic(originX, originZ, radius = 26, onPoliceCalled) {
    let called = false;
    for (const npc of this.npcs) {
      if (npc.isStoryNpc || !npc.alive) continue;
      if (dist2D(npc.position.x, npc.position.z, originX, originZ) < radius) {
        npc.fleeTimer = 8.0;
        npc.yaw = Math.atan2(npc.position.x - originX, npc.position.z - originZ);
        if (!called && Math.random() < 0.45) {
          called = true;
          if (onPoliceCalled) onPoliceCalled();
        }
      }
    }
  }

  findNearestVehicle(x, z, maxDist = 5.0) {
    let best = null, bestD = maxDist;
    for (const v of this.vehicles) {
      if (v.isPoliceAI && v.driver === 'police') continue;
      const d = dist2D(x, z, v.position.x, v.position.z);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  findNearestNpc(x, z, maxDist = 3.2) {
    let best = null, bestD = maxDist;
    for (const n of this.npcs) {
      if (!n.alive) continue;
      const d = dist2D(x, z, n.position.x, n.position.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  update(dt, player, world) {
    const px = player.position.x;
    const pz = player.position.z;
    const night = world.isNightTime();

    // 1. Update Traffic & Parked Sculpted Vehicles
    for (const v of this.vehicles) {
      if (v.driver === 'player' || v.isPoliceAI) continue;
      if (!v.isTraffic || v.driver !== 'ai') {
        v.updateAI(dt, night);
        continue;
      }

      if (v.position.x > 135) v.position.x = -135;
      if (v.position.x < -135) v.position.x = 135;
      if (v.position.z > 135) v.position.z = -135;
      if (v.position.z < -135) v.position.z = 135;

      let shouldStop = false;
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);

      const nearIntX = Math.round(v.position.x / BLOCK_SIZE) * BLOCK_SIZE;
      const nearIntZ = Math.round(v.position.z / BLOCK_SIZE) * BLOCK_SIZE;

      if (v.aiAxis === 'z') {
        const dInt = (nearIntZ - v.position.z) * v.aiDir;
        const nsRed = world.trafficPhase === 2 || world.trafficPhase === 3;
        if (nsRed && dInt > 10 && dInt < 17) shouldStop = true;
      } else {
        const dInt = (nearIntX - v.position.x) * v.aiDir;
        const ewRed = world.trafficPhase === 0 || world.trafficPhase === 1;
        if (ewRed && dInt > 10 && dInt < 17) shouldStop = true;
      }

      if (!shouldStop) {
        const cx = v.position.x + fwdX * 7.2;
        const cz = v.position.z + fwdZ * 7.2;
        if (dist2D(cx, cz, px, pz) < 4.5) {
          shouldStop = true;
          v.aiHornCooldown -= dt;
          if (v.aiHornCooldown <= 0 && dist2D(v.position.x, v.position.z, px, pz) < 22) {
            v.aiHornCooldown = 3.2;
            if (this.sound) this.sound.playHorn(false);
          }
        }
        if (!shouldStop) {
          for (const other of this.vehicles) {
            if (other === v) continue;
            if (dist2D(cx, cz, other.position.x, other.position.z) < 6.0) { shouldStop = true; break; }
          }
        }
      }

      const targetYaw =
        v.aiAxis === 'z'
          ? (v.aiDir > 0 ? 0 : Math.PI)
          : (v.aiDir > 0 ? Math.PI / 2 : -Math.PI / 2);
      v.yaw = lerpAngle(v.yaw, targetYaw, dt * 6);
      v.speed = shouldStop ? Math.max(0, v.speed - 22 * dt) : Math.min(v.aiTargetSpeed, v.speed + 10 * dt);
      v.position.x += Math.sin(v.yaw) * v.speed * dt;
      v.position.z += Math.cos(v.yaw) * v.speed * dt;
      v.updateAI(dt, night);
    }

    // 2. Update Real Visible Rigged Humanoid NPCs
    for (const npc of this.npcs) {
      if (!npc.alive) continue;

      if (npc.isStoryNpc) {
        if (dist2D(npc.position.x, npc.position.z, px, pz) < 14) {
          npc.yaw = lerpAngle(npc.yaw, Math.atan2(px - npc.position.x, pz - npc.position.z), dt * 5);
        }
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.animate(dt, 'idle', 0);
        continue;
      }

      const dPlayer = dist2D(npc.position.x, npc.position.z, px, pz);
      npc.rig.root.visible = dPlayer < 68;
      if (npc.fleeTimer > 0) {
        npc.fleeTimer -= dt;
        npc.position.x = clamp(npc.position.x + Math.sin(npc.yaw) * 5.0 * dt, WORLD_MIN + 14, WORLD_MAX - 14);
        npc.position.z = clamp(npc.position.z + Math.cos(npc.yaw) * 5.0 * dt, WORLD_MIN + 14, WORLD_MAX - 14);
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        if (npc.rig.root.visible) npc.rig.animate(dt, 'run', 1.0);
        continue;
      }

      npc.talkTimer -= dt;
      if (npc.talkTimer < -12) npc.talkTimer = 2.0 + Math.random() * 2.5;

      // Ground height smoothly matches road (0.0) vs sidewalk (0.22)
      const onRoad = Math.abs(npc.position.x) < 9.1 || Math.abs(npc.position.z) < 9.1;
      npc.position.y = onRoad ? 0.02 : 0.22;

      if (npc.talkTimer > 0) {
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        if (npc.rig.root.visible) npc.rig.animate(dt, 'idle', 0);
      } else {
        if (npc.walkAxis === 'z') {
          npc.position.z += npc.walkDir * npc.speed * dt;
          if (npc.position.z > npc.maxBound || npc.position.z < npc.minBound) npc.walkDir *= -1;
          npc.yaw = npc.walkDir > 0 ? 0 : Math.PI;
        } else {
          npc.position.x += npc.walkDir * npc.speed * dt;
          if (npc.position.x > npc.maxBound || npc.position.x < npc.minBound) npc.walkDir *= -1;
          npc.yaw = npc.walkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        if (npc.rig.root.visible) npc.rig.animate(dt, 'walk', 0.45);
      }
    }
  }
}
