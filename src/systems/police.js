// 5-Star Police Pursuit System using Real Rigged 3D Officers/Androids, Sculpted NPD Cruisers & PBR Drones
import * as THREE from 'three';
import { RealisticHumanoidRig } from '../entities/realisticCharacters.js';
import { RealisticVehicle } from '../entities/realisticVehicles.js';
import { dist2D, lerpAngle, clamp } from '../utils/prng.js';
import { WORLD_MIN, WORLD_MAX } from '../world/districts.js';

export class PoliceSystem {
  constructor(scene, physics, assets, sound) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.sound = sound;

    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.units = [];
    this.policeCars = [];
    this.spawnTimer = 0;
  }

  addCrime(severity = 1, notify) {
    const prev = this.wantedLevel;
    this.wantedLevel = clamp(Math.max(this.wantedLevel + severity, 1), 0, 5);
    this.evadeTimer = 26 + this.wantedLevel * 8;
    if (this.wantedLevel > prev) {
      if (this.sound) this.sound.playUI('alert');
      const labels = [
        '',
        '⭐ 1 ESTRELA — Policiais NPD investigando sua posição.',
        '⭐⭐ 2 ESTRELAS — Viaturas NPD Interceptor em perseguição!',
        '⭐⭐⭐ 3 ESTRELAS — Reforços e drones táticos ativados!',
        '⭐⭐⭐⭐ 4 ESTRELAS — Esquadrão SWAT Cibernético!',
        '⭐⭐⭐⭐⭐ 5 ESTRELAS — UNIDADES ANDROIDES PESADAS E SUPORTE AÉREO!',
      ];
      if (notify) notify(labels[this.wantedLevel], 'danger');
    }
  }

  setWanted(stars, notify) {
    this.wantedLevel = clamp(stars, 0, 5);
    this.evadeTimer = stars > 0 ? 30 + stars * 8 : 0;
    if (stars === 0) this.clearAllUnits();
    else if (notify) notify(`PROCURADO: ${'★'.repeat(stars)}`, 'danger');
  }

  clearAllUnits() {
    for (const u of this.units) this.scene.remove(u.mesh);
    this.units = [];
    for (const c of this.policeCars) this.scene.remove(c.root);
    this.policeCars = [];
  }

  _spawnReinforcement(playerPos) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 30 + Math.random() * 14;
    const sx = clamp(playerPos.x + Math.cos(angle) * dist, WORLD_MIN + 15, WORLD_MAX - 15);
    const sz = clamp(playerPos.z + Math.sin(angle) * dist, WORLD_MIN + 15, WORLD_MAX - 15);

    const maxFoot = this.wantedLevel + 1;
    if (this.units.filter((u) => !u.isAerial && u.alive).length < maxFoot) {
      const isMech = this.wantedLevel >= 5;
      const isSwat = this.wantedLevel >= 4;
      const rig = new RealisticHumanoidRig(this.assets, {
        modelKey: isMech || isSwat ? 'android' : 'ren',
        outfitTint: isMech ? '#0f172a' : '#1d4ed8',
        accentColor: isMech ? '#ff1e42' : '#38bdf8',
        bodyBuild: isMech ? 1.28 : 1.02,
      });
      rig.root.position.set(sx, 0.22, sz);
      this.scene.add(rig.root);

      this.units.push({
        id: `pol_${Math.random().toString(36).slice(2, 8)}`,
        name: isMech ? 'Unidade Pesada NPD-X' : isSwat ? 'SWAT Cyber-NPD' : 'Policial NPD',
        mesh: rig.root,
        rig,
        position: new THREE.Vector3(sx, 0.22, sz),
        yaw: 0,
        hp: isMech ? 180 : isSwat ? 110 : 70,
        damage: isMech ? 13 : isSwat ? 9 : 6,
        speed: isMech ? 4.2 : 5.2,
        alive: true,
        isAerial: false,
        hitRadius: isMech ? 1.2 : 0.9,
        fireTimer: 1.0,
        reward: isMech ? 450 : 140,
        xp: isMech ? 80 : 28,
      });
    }

    const maxCars = this.wantedLevel >= 4 ? 2 : this.wantedLevel >= 2 ? 1 : 0;
    if (this.policeCars.length < maxCars) {
      const v = new RealisticVehicle(this.scene, this.physics, this.assets, 'npd_police', sx, sz, 0, {
        isPoliceAI: true,
        sirenOn: true,
      });
      v.driver = 'police';
      this.policeCars.push(v);
    }

    const maxAir = this.wantedLevel >= 5 ? 2 : this.wantedLevel >= 3 ? 1 : 0;
    if (this.units.filter((u) => u.isAerial && u.alive).length < maxAir) {
      const dr = this.assets.cloneModel('helmet_drone');
      const g = new THREE.Group();
      if (dr) g.add(dr.root);
      const alt = 12;
      g.position.set(sx, alt, sz);
      this.scene.add(g);

      this.units.push({
        id: `air_${Math.random().toString(36).slice(2, 8)}`,
        name: 'Drone Tático NPD',
        mesh: g,
        position: new THREE.Vector3(sx, alt, sz),
        yaw: 0,
        hp: 65,
        damage: 8,
        speed: 11,
        alive: true,
        isAerial: true,
        targetAlt: alt,
        hitRadius: 1.2,
        fireTimer: 1.2,
        reward: 220,
        xp: 45,
      });
    }
  }

  update(dt, player, world, combat, onPlayerHit, onEscaped) {
    if (this.wantedLevel <= 0) {
      if (this.units.length > 0 || this.policeCars.length > 0) this.clearAllUnits();
      return;
    }

    const pPos = player.position;
    let spotted = false;
    if (!player.invisibleActive && !world.activeInterior) {
      for (const u of this.units) {
        if (u.alive && dist2D(u.position.x, u.position.z, pPos.x, pPos.z) < 48) { spotted = true; break; }
      }
      if (!spotted) {
        for (const c of this.policeCars) {
          if (dist2D(c.position.x, c.position.z, pPos.x, pPos.z) < 52) { spotted = true; break; }
        }
      }
    }

    if (!spotted) this.evadeTimer -= dt * 1.4;
    else this.evadeTimer = Math.min(45, this.evadeTimer + dt * 0.4);

    if (this.evadeTimer <= 0) {
      this.wantedLevel--;
      if (this.wantedLevel <= 0) {
        this.wantedLevel = 0;
        this.clearAllUnits();
        if (onEscaped) onEscaped();
        return;
      } else {
        this.evadeTimer = 18;
      }
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && !world.activeInterior) {
      this.spawnTimer = 3.2;
      this._spawnReinforcement(pPos);
    }

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (!u.alive) { this.units.splice(i, 1); continue; }
      const d = dist2D(u.position.x, u.position.z, pPos.x, pPos.z);
      if (d > 125) { this.scene.remove(u.mesh); this.units.splice(i, 1); continue; }

      u.yaw = lerpAngle(u.yaw, Math.atan2(pPos.x - u.position.x, pPos.z - u.position.z), dt * 6);
      if (u.isAerial) {
        if (d > 14) {
          u.position.x += Math.sin(u.yaw) * u.speed * dt;
          u.position.z += Math.cos(u.yaw) * u.speed * dt;
        }
        u.position.y = u.targetAlt + Math.sin(performance.now() * 0.003 + i) * 0.9;
        u.mesh.position.copy(u.position);
        u.mesh.rotation.y = u.yaw;
      } else {
        let moving = false;
        if (d > 11) {
          u.position.x += Math.sin(u.yaw) * u.speed * dt;
          u.position.z += Math.cos(u.yaw) * u.speed * dt;
          moving = true;
        }
        this.physics.resolveCharacter(u.position, 0.42, 1.78, 0);
        u.mesh.position.copy(u.position);
        u.mesh.rotation.y = u.yaw;
        if (u.rig) u.rig.animate(dt, moving ? 'run' : 'idle', moving ? 0.9 : 0);
      }

      u.fireTimer -= dt;
      if (u.fireTimer <= 0 && d < 46 && !player.invisibleActive && !world.activeInterior) {
        u.fireTimer = 1.25;
        if (combat) combat._spawnTracer(u.position.clone().add(new THREE.Vector3(0, u.isAerial ? -0.3 : 1.35, 0)), pPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.0, (Math.random() - 0.5) * 1.1)), '#38bdf8');
        if (this.sound) this.sound.playWeapon(u.isAerial ? 'plasma' : 'pistol');
        if (Math.random() < (player.inCover ? 0.18 : 0.42)) onPlayerHit(u.damage);
      }
    }

    const night = world.isNightTime();
    for (let i = this.policeCars.length - 1; i >= 0; i--) {
      const c = this.policeCars[i];
      const d = dist2D(c.position.x, c.position.z, pPos.x, pPos.z);
      if (d > 145) { this.scene.remove(c.root); this.policeCars.splice(i, 1); continue; }
      c.yaw = lerpAngle(c.yaw, Math.atan2(pPos.x - c.position.x, pPos.z - c.position.z), dt * 3.0);
      const desired = d > 13 ? 25 : 4;
      c.speed += (desired - c.speed) * dt * 2.4;
      c.position.x += Math.sin(c.yaw) * c.speed * dt;
      c.position.z += Math.cos(c.yaw) * c.speed * dt;
      const col = this.physics.resolveVehicle(c.position, 2.2, 1.4);
      if (col.collided) c.speed *= 0.2;
      c.updateAI(dt, night);
    }
  }
}
