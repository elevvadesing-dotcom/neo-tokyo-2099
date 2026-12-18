// Left-Hand-Drive Japanese Traffic AI (Sculpted GLB Vehicles) & Realistic Rigged 3D NPCs (Michelle, Soldier, Xbot)
import * as THREE from 'three';
import { BLOCK_SIZE, HALF_ROAD, WORLD_MIN, WORLD_MAX } from '../world/districts.js';
import { RealisticVehicle } from '../entities/realisticVehicles.js';
import { RealisticHumanoidRig } from '../entities/realisticCharacters.js';
import { clamp, lerpAngle, dist2D } from '../utils/prng.js';

const NPC_PROFILES = [
  { role: 'Cidadã', modelKey: 'yuki', tint: '#e2e8f0', accent: '#ff2a85', dialog: ['Shibuya Nexus sob a chuva neon está surreal hoje.', 'Você viu o novo Valkyrie Concept estacionado na avenida?', 'Tome cuidado nos becos a oeste de Kabuki.'] },
  { role: 'Executiva', modelKey: 'yuki', tint: '#334155', accent: '#00e5ff', dialog: ['A Corporação ECHO aumentou a segurança na Torre Skyline.', 'Estou correndo para pegar o monotrilho elevado!', 'Se precisar de equipamento, a Akiba Cyber-Arms fica aqui perto.'] },
  { role: 'Turista', modelKey: 'yuki', tint: '#f472b6', accent: '#fde047', dialog: ['A arquitetura de Littlest Tokyo aqui em Shibuya é incrível!', 'Adoro o reflexo dos letreiros japoneses no asfalto molhado!', 'Primeira vez em Neo Tokyo 2099!'] },
  { role: 'Agente Urbano', modelKey: 'ren', tint: '#1e293b', accent: '#38bdf8', dialog: ['Mantenha a ordem no cruzamento de Shibuya.', 'Dirija sempre pelo lado esquerdo das avenidas.', 'Os drones de patrulha estão monitorando o perímetro.'] },
  { role: 'Mecânico', modelKey: 'ren', tint: '#475569', accent: '#f59e0b', dialog: ['Passa na Cyber-Garage que eu deixo seu Kuroda GT-99 voando!', 'Pintura metálica e neon novo na hora.', 'Esses motores híbridos 2099 roncam lindo.'] },
  { role: 'Androide Civil', modelKey: 'android', tint: '#94a3b8', accent: '#00f5d4', dialog: ['Unidade A-09 operacional. Clima e trânsito analisados.', 'Bem-vindo ao setor comercial Shibuya Nexus.', 'Detectando assinatura neural ECHO no seu implante.'] },
  { role: 'Segurança Cyber', modelKey: 'android', tint: '#1e293b', accent: '#6366f1', dialog: ['Área monitorada 24 horas por câmeras e drones.', 'Respeite os semáforos do cruzamento principal.', 'Protocolo de segurança nível verde.'] },
];

const NPC_NAMES = ['Sakura', 'Haruto', 'Aoi', 'Kenji', 'Hina', 'Takumi', 'Mika', 'Sora', 'Rina', 'Kaito', 'A-09', 'RX-4', 'Mei', 'Ryota'];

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
    // Showcase real sculpted GLB vehicles parked cleanly on Shibuya Nexus avenues right near Ren!
    const starters = [
      { id: 'kuroda_gt', x: -5.2, z: 19.5, yaw: Math.PI },        // Glossy Crimson Ferrari right ahead on Shibuya Avenue!
      { id: 'valkyrie_concept', x: 5.2, z: -18.5, yaw: 0 },       // Futuristic CarConcept across Shibuya Scramble!
      { id: 'shinjuku_stealth', x: -16.5, z: -22.5, yaw: Math.PI / 2 }, // Parked outside Cyber-Garage!
      { id: 'npd_police', x: 5.2, z: 34.0, yaw: Math.PI },        // NPD Patrol Interceptor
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
    const types = ['neo_taxi', 'kuroda_gt', 'shinjuku_stealth', 'npd_police'];
    const configs = [
      { axis: 'z', dir: 1, road: 0, pos: -48 },
      { axis: 'z', dir: -1, road: 0, pos: 48 },
      { axis: 'x', dir: 1, road: 0, pos: -52 },
      { axis: 'x', dir: -1, road: 0, pos: 52 },
    ];
    configs.forEach((cfg, i) => {
      const laneOff = 3.8; // Japanese Left-Hand Drive!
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
      const v = new RealisticVehicle(this.scene, this.physics, this.assets, types[i % types.length], x, z, yaw, {
        isTraffic: true,
        aiAxis: cfg.axis,
        aiDir: cfg.dir,
      });
      v.driver = 'ai';
      this.vehicles.push(v);
    });
  }

  _spawnNpcs() {
    // 1. Story Companion YUKI TANAKA (Real Rigged Michelle.glb!) standing at Shibuya Nexus Plaza entrance!
    const yukiRig = new RealisticHumanoidRig(this.assets, {
      modelKey: 'yuki',
      outfitTint: '#f472b6',
      accentColor: '#00e5ff',
      bodyBuild: 0.98,
    });
    yukiRig.root.position.set(13.5, 0.22, -13.5);
    this.scene.add(yukiRig.root);
    this.yuki = {
      id: 'npc_yuki',
      name: 'Yuki Tanaka',
      role: 'Aliada Hacker',
      rig: yukiRig,
      position: new THREE.Vector3(13.5, 0.22, -13.5),
      yaw: -Math.PI * 0.75,
      alive: true,
      isStoryNpc: true,
      dialog: [
        'Ren! Que alívio te encontrar aqui na Galeria Littlest Tokyo. O sinal da ECHO no seu implante disparou!',
        'Dica: use F para dirigir o Kuroda GT-99 ou o Valkyrie Concept estacionados na avenida, P para o Celular e M para o GPS.',
        'Vamos derrubar a Corporação ECHO juntos — siga o marcador dourado no seu minimapa!',
      ],
    };
    this.npcs.push(this.yuki);

    // 2. Diverse Realistic 3D Citizens walking Shibuya Nexus Sidewalks
    const walkPaths = [
      { x: -11.5, z: 24, axis: 'z', dir: 1 },
      { x: 11.5, z: -24, axis: 'z', dir: -1 },
      { x: 11.5, z: 22, axis: 'z', dir: 1 },
      { x: -11.5, z: -24, axis: 'z', dir: -1 },
      { x: 24, z: 11.5, axis: 'x', dir: 1 },
      { x: -24, z: -11.5, axis: 'x', dir: -1 },
      { x: 24, z: -11.5, axis: 'x', dir: -1 },
      { x: -24, z: 11.5, axis: 'x', dir: 1 },
      { x: -12.2, z: -48, axis: 'z', dir: 1 },
      { x: 12.2, z: 48, axis: 'z', dir: -1 },
      { x: 44, z: -12.0, axis: 'x', dir: -1 },
      { x: -44, z: 12.0, axis: 'x', dir: 1 },
    ];

    walkPaths.forEach((wp, i) => {
      const prof = NPC_PROFILES[i % NPC_PROFILES.length];
      const rig = new RealisticHumanoidRig(this.assets, {
        modelKey: prof.modelKey,
        outfitTint: prof.tint,
        accentColor: prof.accent,
        bodyBuild: 0.94 + (i % 3) * 0.05,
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
        speed: 1.45 + (i % 3) * 0.22,
        alive: true,
        talkTimer: (i % 4) * 1.5,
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

      // Loop traffic cleanly inside the Shibuya Nexus 3x3 avenue grid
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
            if (dist2D(cx, cz, other.position.x, other.position.z) < 5.5) { shouldStop = true; break; }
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

    // 2. Update Real Rigged Humanoid NPCs with Mixamo Skeletal Animations
    for (const npc of this.npcs) {
      if (!npc.alive) continue;

      if (npc.isStoryNpc) {
        if (dist2D(npc.position.x, npc.position.z, px, pz) < 12) {
          npc.yaw = lerpAngle(npc.yaw, Math.atan2(px - npc.position.x, pz - npc.position.z), dt * 5);
        }
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.animate(dt, 'idle', 0);
        continue;
      }

      const dPlayer = dist2D(npc.position.x, npc.position.z, px, pz);
      if (npc.fleeTimer > 0) {
        npc.fleeTimer -= dt;
        npc.position.x = clamp(npc.position.x + Math.sin(npc.yaw) * 5.2 * dt, WORLD_MIN + 10, WORLD_MAX - 10);
        npc.position.z = clamp(npc.position.z + Math.cos(npc.yaw) * 5.2 * dt, WORLD_MIN + 10, WORLD_MAX - 10);
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.animate(dt, 'run', 1.0);
        continue;
      }

      npc.talkTimer -= dt;
      if (npc.talkTimer < -10) npc.talkTimer = 2.5 + Math.random() * 2.5;

      if (npc.talkTimer > 0) {
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        if (dPlayer < 95) npc.rig.animate(dt, 'idle', 0);
      } else {
        if (npc.walkAxis === 'z') {
          npc.position.z += npc.walkDir * npc.speed * dt;
          if (npc.position.z > 52 || npc.position.z < -52) npc.walkDir *= -1;
          npc.yaw = npc.walkDir > 0 ? 0 : Math.PI;
        } else {
          npc.position.x += npc.walkDir * npc.speed * dt;
          if (npc.position.x > 52 || npc.position.x < -52) npc.walkDir *= -1;
          npc.yaw = npc.walkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        npc.rig.root.position.copy(npc.position);
        npc.rig.root.rotation.y = npc.yaw;
        // Distance LOD animation update
        if (dPlayer < 85) npc.rig.animate(dt, 'walk', 0.45);
      }
    }
  }
}
