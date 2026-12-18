// Combat & 10-Weapon System using Real PBR 3D Pistol/Katana Models & Rigged Mixamo Tactical Enemies
import * as THREE from 'three';
import { RealisticHumanoidRig } from '../entities/realisticCharacters.js';
import { dist2D, lerpAngle } from '../utils/prng.js';

export const WEAPON_CATALOG = [
  { id: 'fists', name: 'Combate Corpo a Corpo', type: 'fists', melee: true, dmg: 24, range: 2.5, rate: 0.35, clip: 0, reserve: 0, reload: 0, color: '#00e5ff', price: 0, ownedByDefault: true },
  { id: 'katana', name: 'Katana Muramasa PBR', type: 'katana', melee: true, dmg: 48, range: 3.1, rate: 0.42, clip: 0, reserve: 0, reload: 0, color: '#e2e8f0', price: 0, ownedByDefault: true },
  { id: 'pistol', name: 'Pistola Tática N-9', type: 'pistol', melee: false, dmg: 28, range: 70, rate: 0.26, clip: 15, reserve: 90, reload: 1.1, recoil: 0.018, color: '#38bdf8', price: 0, ownedByDefault: true },
  { id: 'baton', name: 'Bastão Elétrico NPD', type: 'baton', melee: true, dmg: 36, range: 2.7, rate: 0.36, clip: 0, reserve: 0, reload: 0, color: '#facc15', price: 900 },
  { id: 'smg', name: 'Viper SMG-45', type: 'smg', melee: false, dmg: 19, range: 58, rate: 0.1, clip: 32, reserve: 160, reload: 1.4, recoil: 0.014, color: '#f472b6', price: 2400 },
  { id: 'shotgun', name: 'Espingarda Cyber-12', type: 'shotgun', melee: false, dmg: 70, range: 28, rate: 0.78, clip: 8, reserve: 40, reload: 1.9, recoil: 0.055, pellets: 5, color: '#fb923c', price: 3200 },
  { id: 'rifle', name: 'Rifle MK-IX Arasaka', type: 'rifle', melee: false, dmg: 34, range: 85, rate: 0.14, clip: 30, reserve: 150, reload: 1.6, recoil: 0.022, color: '#ff2a85', price: 4800 },
  { id: 'energy_sword', name: 'Lâmina de Plasma', type: 'energy_sword', melee: true, dmg: 78, range: 3.5, rate: 0.44, clip: 0, reserve: 0, reload: 0, color: '#ff2a85', price: 5600 },
  { id: 'sniper', name: 'Rifle de Precisão Rail', type: 'sniper', melee: false, dmg: 120, range: 160, rate: 1.05, clip: 5, reserve: 30, reload: 2.1, recoil: 0.075, color: '#00f5d4', price: 6800 },
  { id: 'plasma', name: 'Canhão de Plasma Ion', type: 'plasma', melee: false, dmg: 88, range: 90, rate: 0.45, clip: 12, reserve: 60, reload: 1.8, recoil: 0.038, color: '#a855f7', price: 8900 },
];

export class CombatSystem {
  constructor(scene, physics, assets, sound, player) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.sound = sound;
    this.player = player;

    this.weapons = WEAPON_CATALOG.map((w) => ({
      ...w,
      owned: Boolean(w.ownedByDefault),
      ammoInClip: w.clip,
      ammoReserve: w.reserve,
    }));
    this.equippedIdx = 2; // Pistola Tática N-9 (real Poly Haven PBR service_pistol!)
    this.fireCooldown = 0;
    this.reloadTimer = 0;

    this.tracers = [];
    this.sparks = [];
    this.enemies = [];

    this._equipModel();
  }

  getEquipped() {
    return this.weapons[this.equippedIdx];
  }

  equipById(id) {
    const idx = this.weapons.findIndex((w) => w.id === id && w.owned);
    if (idx === -1) return false;
    this.equippedIdx = idx;
    this.reloadTimer = 0;
    this._equipModel();
    if (this.sound) this.sound.playUI('click');
    return true;
  }

  buyWeapon(id) {
    const w = this.weapons.find((x) => x.id === id);
    if (!w) return { ok: false, msg: 'Arma inválida.' };
    if (w.owned) {
      if (w.melee) return { ok: false, msg: 'Você já possui esta arma corpo a corpo.' };
      if (!this.player.spendMoney(220, `Munição: ${w.name}`)) return { ok: false, msg: 'NeoYen insuficiente!' };
      w.ammoReserve += w.clip * 3;
      return { ok: true, msg: `Munição de ${w.name} recarregada!` };
    }
    if (!this.player.spendMoney(w.price, `Arma: ${w.name}`)) return { ok: false, msg: 'NeoYen insuficiente!' };
    w.owned = true;
    w.ammoInClip = w.clip;
    w.ammoReserve = w.reserve;
    this.equipById(w.id);
    return { ok: true, msg: `${w.name} adquirida e equipada!` };
  }

  _equipModel() {
    const mount = this.player.rig.weaponMount;
    while (mount.children.length > 0) mount.remove(mount.children[0]);

    const w = this.getEquipped();
    if (!w || w.id === 'fists') return;

    // Mount real photoscanned Poly Haven PBR Pistol (service_pistol) or Katana directly in Ren's Mixamo RightHand!
    // Note: Mixamo Soldier skeleton bone space is ~100x (cm), so scale appropriately when attached to bone!
    const boneMul = this.player.rig.rightHandBone ? 100 : 1;

    if (w.id === 'katana' || w.id === 'energy_sword') {
      const k = this.assets.cloneModel('katana');
      if (k) {
        k.root.scale.setScalar(0.85 * boneMul);
        k.root.rotation.set(Math.PI / 2, 0, 0);
        mount.add(k.root);
      }
    } else if (!w.melee) {
      const p = this.assets.cloneModel('pistol');
      if (p) {
        const lenBoost = w.id === 'rifle' || w.id === 'sniper' || w.id === 'shotgun' ? 1.55 : 1.0;
        p.root.scale.set(1.0 * boneMul, 1.0 * boneMul, lenBoost * boneMul);
        p.root.rotation.set(Math.PI / 2, Math.PI, 0);
        mount.add(p.root);
      }
    }
  }

  startReload() {
    const w = this.getEquipped();
    if (!w || w.melee || this.reloadTimer > 0) return;
    if (w.ammoInClip >= w.clip || w.ammoReserve <= 0) return;
    this.reloadTimer = w.reload;
    if (this.sound) this.sound.playReload();
  }

  attack(camera, trafficNpcs, police, onCrime, onEnemyKilled) {
    if (this.player.currentVehicle || this.fireCooldown > 0 || this.reloadTimer > 0) return;
    const w = this.getEquipped();
    if (!w) return;

    if (!w.melee) {
      if (w.ammoInClip <= 0) { this.startReload(); return; }
      w.ammoInClip--;
    }

    this.fireCooldown = w.rate;
    this.player.attackTimer = 0.28;
    if (this.sound) this.sound.playWeapon(w.type);

    const dmgMul =
      (this.player.unlockedSkills.has('combat_1') ? 1.25 : 1.0) *
      (w.melee && this.player.ownedImplants.has('cyber_strength') ? 1.65 : 1.0);
    const damage = w.dmg * dmgMul;

    if (w.melee) {
      const origin = this.player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
      const fwd = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
      this._damageEnemiesInSphere(origin.clone().addScaledVector(fwd, 1.5), w.range, damage, police, onEnemyKilled);
      if (trafficNpcs) trafficNpcs.alertPanic(this.player.position.x, this.player.position.z, 14, onCrime);
      return;
    }

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const camOrigin = camera.position.clone();
    this.player.camPitch = Math.max(-0.38, this.player.camPitch - (w.recoil || 0.018));

    const pellets = w.pellets || 1;
    const muzzlePos = this.player.position.clone().add(new THREE.Vector3(0, 1.38, 0));

    for (let p = 0; p < pellets; p++) {
      const dir = camDir.clone();
      if (pellets > 1) {
        dir.x += (Math.random() - 0.5) * 0.08;
        dir.y += (Math.random() - 0.5) * 0.06;
        dir.z += (Math.random() - 0.5) * 0.08;
        dir.normalize();
      }
      const wallHit = this.physics.raycastStatic(camOrigin, dir, w.range);
      let maxDist = wallHit ? wallHit.distance : w.range;
      let hitPoint = wallHit ? wallHit.point : camOrigin.clone().addScaledVector(dir, maxDist);

      const allTargets = [...this.enemies, ...(police ? police.units : [])].filter((u) => u.alive);
      let hitUnit = null;
      let bestDist = maxDist;

      for (const u of allTargets) {
        const uPos = u.position.clone().add(new THREE.Vector3(0, u.isAerial ? 0 : 1.1, 0));
        const toU = uPos.clone().sub(camOrigin);
        const proj = toU.dot(dir);
        if (proj < 0.5 || proj > bestDist) continue;
        const closest = camOrigin.clone().addScaledVector(dir, proj);
        if (closest.distanceTo(uPos) < (u.hitRadius || 0.9)) {
          bestDist = proj;
          hitUnit = u;
          hitPoint = closest;
        }
      }

      this._spawnTracer(muzzlePos, hitPoint, w.color);
      this._spawnSparks(hitPoint, w.color);
      if (hitUnit) this._applyDamageToUnit(hitUnit, damage, onEnemyKilled);
    }

    if (trafficNpcs) trafficNpcs.alertPanic(this.player.position.x, this.player.position.z, 34, onCrime);
  }

  _damageEnemiesInSphere(center, radius, damage, police, onEnemyKilled) {
    const allTargets = [...this.enemies, ...(police ? police.units : [])].filter((u) => u.alive);
    for (const u of allTargets) {
      if (u.position.distanceTo(center) <= radius) {
        this._applyDamageToUnit(u, damage, onEnemyKilled);
        this._spawnSparks(u.position.clone().add(new THREE.Vector3(0, 1.1, 0)), '#ff2a85');
      }
    }
  }

  _applyDamageToUnit(u, damage, onEnemyKilled) {
    u.hp -= damage;
    u.alerted = true;
    if (u.hp <= 0 && u.alive) {
      u.alive = false;
      this.scene.remove(u.mesh);
      this.player.addMoney(u.reward || 200, `Abate: ${u.name}`);
      this.player.addXP(u.xp || 40);
      if (onEnemyKilled) onEnemyKilled(u);
    }
  }

  spawnEnemy(opts) {
    const { x, z, name = 'Soldado ECHO', faction = 'echo', hp = 95, damage = 8, reward = 240, xp = 45, isBoss = false, missionTag = null } = opts;
    const rig = new RealisticHumanoidRig(this.assets, {
      modelKey: faction === 'echo' ? 'android' : 'ren',
      outfitTint: faction === 'echo' ? '#1e293b' : '#7f1d1d',
      accentColor: isBoss ? '#f59e0b' : '#ef4444',
      bodyBuild: isBoss ? 1.35 : 1.02,
    });
    rig.root.position.set(x, 0.22, z);
    this.scene.add(rig.root);

    const hpBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: isBoss ? '#f59e0b' : '#ef4444' })
    );
    hpBar.position.y = isBoss ? 2.55 : 2.1;
    rig.root.add(hpBar);

    const enemy = {
      id: `en_${Math.random().toString(36).slice(2, 8)}`,
      name, faction, mesh: rig.root, rig, hpBar,
      position: new THREE.Vector3(x, 0.22, z),
      yaw: 0, hp, maxHp: hp, damage, reward, xp,
      alive: true, alerted: false, fireTimer: 0.9, strafeDir: 1, coverTimer: 0,
      hitRadius: isBoss ? 1.35 : 0.9, missionTag,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  clearMissionEnemies(tag) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!tag || this.enemies[i].missionTag === tag) {
        this.scene.remove(this.enemies[i].mesh);
        this.enemies.splice(i, 1);
      }
    }
  }

  _spawnTracer(start, end, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 }));
    this.scene.add(line);
    this.tracers.push({ mesh: line, life: 0.08 });
  }

  _spawnSparks(pos, color) {
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 6, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 })
    );
    spark.position.copy(pos);
    this.scene.add(spark);
    this.sparks.push({ mesh: spark, life: 0.16 });
  }

  update(dt, onPlayerHit) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const w = this.getEquipped();
        if (w && !w.melee) {
          const take = Math.min(w.clip - w.ammoInClip, w.ammoReserve);
          w.ammoInClip += take;
          w.ammoReserve -= take;
        }
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers[i].mesh.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      this.sparks[i].life -= dt;
      this.sparks[i].mesh.scale.setScalar(1 + (0.16 - this.sparks[i].life) * 5);
      if (this.sparks[i].life <= 0) {
        this.scene.remove(this.sparks[i].mesh);
        this.sparks.splice(i, 1);
      }
    }

    const pPos = this.player.position;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) { this.enemies.splice(i, 1); continue; }
      const d = dist2D(e.position.x, e.position.z, pPos.x, pPos.z);
      if (d < 42 && !this.player.invisibleActive) e.alerted = true;
      if (!e.alerted || d > 90) { e.rig.animate(dt, 'idle', 0); continue; }

      e.yaw = lerpAngle(e.yaw, Math.atan2(pPos.x - e.position.x, pPos.z - e.position.z), dt * 7);
      e.hpBar.scale.x = Math.max(0.05, e.hp / e.maxHp);

      let moving = false;
      if (d > 16) {
        e.position.x += Math.sin(e.yaw) * 4.0 * dt;
        e.position.z += Math.cos(e.yaw) * 4.0 * dt;
        moving = true;
      } else if (d > 6) {
        e.coverTimer -= dt;
        if (e.coverTimer <= 0) { e.coverTimer = 2.0; e.strafeDir *= -1; }
        e.position.x += Math.cos(e.yaw) * e.strafeDir * 2.2 * dt;
        e.position.z -= Math.sin(e.yaw) * e.strafeDir * 2.2 * dt;
        moving = true;
      }
      this.physics.resolveCharacter(e.position, 0.42, 1.78, 0);
      e.mesh.position.copy(e.position);
      e.mesh.rotation.y = e.yaw;
      e.rig.animate(dt, moving ? 'run' : 'idle', moving ? 0.8 : 0);

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && !this.player.invisibleActive && d < 52) {
        e.fireTimer = 1.15 + Math.random() * 0.7;
        this._spawnTracer(e.position.clone().add(new THREE.Vector3(0, 1.35, 0)), pPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.1, (Math.random() - 0.5) * 1.1)), '#ff3355');
        if (this.sound) this.sound.playWeapon('pistol');
        const hitChance = this.player.inCover ? 0.2 : this.player.currentVehicle ? 0.3 : 0.52;
        if (Math.random() < hitChance) onPlayerHit(e.damage);
      }
    }
  }
}
