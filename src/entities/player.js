// Player Controller (Ren Kurosaki) using Real Rigged 3D Humanoid, Cinematic Third-Person Camera & Progression
import * as THREE from 'three';
import { clamp, lerp, lerpAngle } from '../utils/prng.js';
import { RealisticHumanoidRig, DEFAULT_REN_LOOK } from './realisticCharacters.js';
import { POIS, WORLD_MIN, WORLD_MAX } from '../world/districts.js';

export const CYBERNETIC_IMPLANTS = [
  { id: 'super_speed', name: 'Supervelocidade', cost: 2500, desc: '+50% velocidade de corrida e reflexos neurais.', key: 'Passivo / V' },
  { id: 'double_jump', name: 'Salto Duplo', cost: 2000, desc: 'Propulsores táticos permitem um segundo salto no ar.', key: 'Espaço no ar' },
  { id: 'night_vision', name: 'Visão Noturna', cost: 1800, desc: 'Realce óptico cibernético para ambientes noturnos.', key: 'Ativo (V)' },
  { id: 'slow_time', name: 'Sandevistan (Câmera Lenta)', cost: 4500, desc: 'Desacelera o tempo por 5 segundos em combate.', key: 'Ativo (V)' },
  { id: 'invisibility', name: 'Camuflagem Óptica', cost: 5200, desc: 'Invisibilidade temporária por 6 segundos.', key: 'Ativo (V)' },
  { id: 'regen', name: 'Regeneração Nanobot', cost: 3200, desc: 'Cura vida continuamente fora de combate.', key: 'Passivo' },
  { id: 'cyber_strength', name: 'Força Ampliada', cost: 2800, desc: '+65% dano corpo a corpo e golpes de katana.', key: 'Passivo' },
  { id: 'air_dash', name: 'Impulso Aéreo', cost: 3600, desc: 'Impulso direcional no ar com Shift durante o salto.', key: 'Shift no ar' },
];

export const SKILL_TREE = [
  { id: 'vitality_1', name: 'Vitalidade Cibernética', costPts: 1, desc: '+30 Vida Máxima.' },
  { id: 'stamina_1', name: 'Fôlego Urbano', costPts: 1, desc: '+40 Energia e recarga rápida.' },
  { id: 'armor_1', name: 'Subderme Balística', costPts: 1, desc: '+35 Blindagem Máxima.' },
  { id: 'driver_1', name: 'Piloto de Shibuya', costPts: 1, desc: '+18% velocidade e turbo em veículos.' },
  { id: 'combat_1', name: 'Precisão Neural', costPts: 2, desc: '+25% dano com todas as armas.' },
  { id: 'hacking_1', name: 'Mestre das Ruas', costPts: 2, desc: '+25% NeoYen em missões e negócios.' },
];

export class PlayerController {
  constructor(scene, physics, assets, sound) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.sound = sound;

    this.look = { ...DEFAULT_REN_LOOK };
    this.rig = new RealisticHumanoidRig(assets, this.look);
    this.scene.add(this.rig.root);

    // Start right on Shibuya Nexus open avenue sidewalk overlooking Shibuya Scramble & Littlest Tokyo!
    this.position = new THREE.Vector3(-11.2, 0.22, 13.5);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI * 0.85; // Facing NE toward Shibuya Scramble & Littlest Tokyo
    this.radius = 0.42;
    this.height = 1.78;
    this.onGround = true;
    this.jumpsRemaining = 1;
    this.airDashUsed = false;

    this.crouching = false;
    this.inCover = false;
    this.rollTimer = 0;
    this.attackTimer = 0;
    this.aiming = false;
    this.stepTimer = 0;
    this.currentVehicle = null;

    // Cinematic over-the-shoulder third-person camera (GTA VI / Cyberpunk style!)
    this.camYaw = -0.35;
    this.camPitch = 0.18;
    this.camMode = 0;
    this.camPos = new THREE.Vector3(-13.5, 2.4, 17.5);
    this.camLookAt = new THREE.Vector3(-10, 1.5, 11);

    // Core RPG Stats
    this.hp = 100;
    this.maxHp = 100;
    this.energy = 100;
    this.maxEnergy = 100;
    this.armor = 60;
    this.maxArmor = 100;
    this.money = 4500;
    this.xp = 0;
    this.level = 1;
    this.skillPoints = 2;
    this.reputation = 15;

    this.ownedImplants = new Set(['double_jump', 'slow_time']);
    this.activeAbilityId = 'slow_time';
    this.abilityTimer = 0;
    this.nightVisionOn = false;
    this.slowMoActive = false;
    this.invisibleActive = false;
    this.unlockedSkills = new Set();

    this.inventory = [
      { id: 'ramen', name: 'Kurosaki Ramen Quente', count: 2, heal: 45, energy: 30, desc: 'Restaura 45 Vida e 30 Energia.' },
      { id: 'medkit', name: 'Nano-Medkit ECHO', count: 2, heal: 100, energy: 20, desc: 'Restaura 100% da Vida.' },
      { id: 'armor_cell', name: 'Placa Balística', count: 1, armor: 50, desc: 'Restaura 50 de Blindagem.' },
      { id: 'energy_drink', name: 'Neon Boost 2099', count: 2, energy: 100, desc: 'Restaura 100% Energia.' },
    ];
    this.ownedProperties = new Set(['prop_shibuya_loft']);
    this.ownedVehicles = new Set(['kuroda_gt', 'valkyrie_concept']);
    this.transactions = [{ label: 'Saldo Inicial NeoBank', amount: +4500, time: '21:30' }];
  }

  applyCustomization(newLook) {
    this.look = { ...this.look, ...newLook };
    this.rig.setLook(this.look);
  }

  addMoney(amount, reason = 'Transação') {
    const mult = amount > 0 && this.unlockedSkills.has('hacking_1') ? 1.25 : 1;
    const finalAmt = Math.round(amount * mult);
    this.money = Math.max(0, this.money + finalAmt);
    this.transactions.unshift({ label: reason, amount: finalAmt, time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
    if (this.transactions.length > 25) this.transactions.pop();
    if (finalAmt > 0 && this.sound) this.sound.playUI('cash');
    return finalAmt;
  }

  spendMoney(cost, reason = 'Compra') {
    if (this.money < cost) return false;
    this.money -= cost;
    this.transactions.unshift({ label: reason, amount: -cost, time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) });
    if (this.transactions.length > 25) this.transactions.pop();
    if (this.sound) this.sound.playUI('cash');
    return true;
  }

  addXP(amount, onLevelUp) {
    this.xp += amount;
    this.reputation += Math.max(1, Math.floor(amount / 15));
    const needed = this.level * 150;
    if (this.xp >= needed) {
      this.xp -= needed;
      this.level++;
      this.skillPoints += 1;
      this.maxHp += 10;
      this.hp = this.maxHp;
      if (this.sound) this.sound.playUI('mission');
      if (onLevelUp) onLevelUp(this.level);
    }
  }

  unlockSkill(skillId) {
    const sk = SKILL_TREE.find((s) => s.id === skillId);
    if (!sk || this.unlockedSkills.has(skillId) || this.skillPoints < sk.costPts) return false;
    this.skillPoints -= sk.costPts;
    this.unlockedSkills.add(skillId);
    if (skillId === 'vitality_1') { this.maxHp += 30; this.hp = Math.min(this.maxHp, this.hp + 30); }
    if (skillId === 'stamina_1') { this.maxEnergy += 40; this.energy = this.maxEnergy; }
    if (skillId === 'armor_1') { this.maxArmor += 35; this.armor = Math.min(this.maxArmor, this.armor + 35); }
    if (this.sound) this.sound.playUI('cash');
    return true;
  }

  buyImplant(implantId) {
    const imp = CYBERNETIC_IMPLANTS.find((i) => i.id === implantId);
    if (!imp || this.ownedImplants.has(implantId)) return false;
    if (!this.spendMoney(imp.cost, `Implante: ${imp.name}`)) return false;
    this.ownedImplants.add(implantId);
    if (['slow_time', 'invisibility', 'night_vision', 'super_speed'].includes(implantId)) {
      this.activeAbilityId = implantId;
    }
    return true;
  }

  useInventoryItem(itemId) {
    const item = this.inventory.find((i) => i.id === itemId && i.count > 0);
    if (!item) return false;
    item.count--;
    if (item.heal) this.hp = Math.min(this.maxHp, this.hp + item.heal);
    if (item.energy) this.energy = Math.min(this.maxEnergy, this.energy + item.energy);
    if (item.armor) this.armor = Math.min(this.maxArmor, this.armor + item.armor);
    if (this.sound) this.sound.playUI('click');
    return true;
  }

  addInventoryItem(template) {
    const existing = this.inventory.find((i) => i.id === template.id);
    if (existing) existing.count += 1;
    else this.inventory.push({ ...template, count: 1 });
  }

  triggerSpecialAbility(notify) {
    const activeId = this.activeAbilityId;
    if (!this.ownedImplants.has(activeId)) {
      if (notify) notify('Adquira implantes ativos na Clínica de Implantes!', 'warn');
      return;
    }
    if (activeId === 'night_vision') {
      this.nightVisionOn = !this.nightVisionOn;
      if (notify) notify(this.nightVisionOn ? 'Visão Noturna ATIVADA' : 'Visão Noturna DESATIVADA', 'info');
      return;
    }
    if (this.energy < 25) {
      if (notify) notify('Energia insuficiente!', 'warn');
      return;
    }
    this.energy -= 30;
    if (activeId === 'slow_time') {
      this.slowMoActive = true;
      this.abilityTimer = 5.0;
      if (notify) notify('SANDEVISTAN: Câmera lenta ativada!', 'cyan');
    } else if (activeId === 'invisibility') {
      this.invisibleActive = true;
      this.abilityTimer = 6.0;
      this.rig.setStealthOpacity(0.22);
      if (notify) notify('CAMUFLAGEM ÓPTICA ativada!', 'cyan');
    } else if (activeId === 'super_speed') {
      this.abilityTimer = 6.0;
      if (notify) notify('OVERDRIVE: Supervelocidade ativada!', 'cyan');
    }
    if (this.sound) this.sound.playTone(320, 960, 0.25, 'sawtooth', 0.15);
  }

  takeDamage(amount, onDeath) {
    if (this.rollTimer > 0) return;
    let rem = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, rem * 0.65);
      this.armor -= absorbed;
      rem -= absorbed;
    }
    this.hp = Math.max(0, this.hp - rem);
    if (this.hp <= 0) this.respawnAtHospital(onDeath);
  }

  respawnAtHospital(onDeath) {
    const hosp = POIS.find((p) => p.id === 'central_hospital');
    if (this.currentVehicle) {
      this.currentVehicle.driver = null;
      this.currentVehicle = null;
    }
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.armor = Math.min(this.maxArmor, 45);
    const fee = Math.min(this.money, 350);
    if (fee > 0) this.spendMoney(fee, 'Tratamento Hospital Neo-Tokyo');
    this.position.set(hosp ? hosp.doorX : -13, 0.25, hosp ? hosp.doorZ : 76);
    this.velocity.set(0, 0, 0);
    this.rig.root.visible = true;
    if (onDeath) onDeath(fee);
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % 4;
    return ['Terceira Pessoa (GTA)', 'Câmera Próxima', 'Cinematográfica', 'Primeira Pessoa'][this.camMode];
  }

  handleMouseMove(dx, dy) {
    this.camYaw -= dx * 0.0024;
    this.camPitch = clamp(this.camPitch + dy * 0.002, -0.38, 1.05);
  }

  startRoll() {
    if (this.rollTimer > 0 || this.currentVehicle || this.energy < 15) return;
    this.rollTimer = 0.44;
    this.energy -= 15;
    this.velocity.x = Math.sin(this.yaw) * 11.5;
    this.velocity.z = Math.cos(this.yaw) * 11.5;
    if (this.sound) this.sound.playDodge();
  }

  jump() {
    if (this.currentVehicle) return;
    if (this.onGround) {
      this.velocity.y = 9.4;
      this.onGround = false;
      this.jumpsRemaining = this.ownedImplants.has('double_jump') ? 1 : 0;
      this.airDashUsed = false;
      if (this.sound) this.sound.playJump();
    } else if (this.jumpsRemaining > 0) {
      this.velocity.y = 9.0;
      this.jumpsRemaining--;
      if (this.sound) this.sound.playTone(280, 720, 0.15, 'triangle', 0.14);
    }
  }

  update(dt, keys, camera, world) {
    if (this.abilityTimer > 0) {
      this.abilityTimer -= dt;
      if (this.abilityTimer <= 0) {
        this.slowMoActive = false;
        if (this.invisibleActive) {
          this.invisibleActive = false;
          this.rig.setStealthOpacity(1.0);
        }
      }
    }
    if (this.ownedImplants.has('regen') && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + dt * 3.0);
    }
    const energyRegen = this.unlockedSkills.has('stamina_1') ? 18 : 11;
    this.energy = Math.min(this.maxEnergy, this.energy + dt * energyRegen);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);

    if (this.currentVehicle) {
      const v = this.currentVehicle;
      this.position.copy(v.position);
      this.yaw = v.yaw;
      if (v.spec.showDriver && this.camMode !== 3) {
        this.rig.root.visible = true;
        this.rig.setSeatedMode(v.spec.seatMode || 'car');
        const off = v.spec.seatOffset || [0.35, -0.15, -0.15];
        const sinY = Math.sin(v.yaw);
        const cosY = Math.cos(v.yaw);
        this.rig.root.position.set(
          v.position.x + cosY * off[0] + sinY * off[2],
          v.position.y + off[1],
          v.position.z - sinY * off[0] + cosY * off[2]
        );
        this.rig.root.rotation.set(v.pitchTilt * 0.6, v.yaw, v.rollTilt);
        this.rig.animate(dt, 'idle', 0, 0, false, v.steerAngle);
      } else {
        this.rig.setSeatedMode(null);
        this.rig.root.visible = false;
      }
      this._updateCamera(dt, camera, true, v);
      return;
    }

    if (this.rig.seatedMode) {
      this.rig.setSeatedMode(null);
      this.rig.root.rotation.set(0, this.yaw, 0);
    }
    this.rig.root.visible = this.camMode !== 3;

    let moveF = 0, moveR = 0;
    if (keys['KeyW']) moveF += 1;
    if (keys['KeyS']) moveF -= 1;
    if (keys['KeyD']) moveR += 1;
    if (keys['KeyA']) moveR -= 1;

    const moving = moveF !== 0 || moveR !== 0;
    const sprinting = (keys['ShiftLeft'] || keys['ShiftRight']) && moving && !this.crouching && this.energy > 5;
    this.crouching = Boolean(keys['ControlLeft'] || keys['ControlRight']);

    if (!this.onGround && (keys['ShiftLeft'] || keys['ShiftRight']) && this.ownedImplants.has('air_dash') && !this.airDashUsed && this.energy >= 12) {
      this.airDashUsed = true;
      this.energy -= 12;
      this.velocity.x = -Math.sin(this.camYaw) * 16;
      this.velocity.z = -Math.cos(this.camYaw) * 16;
      this.velocity.y = Math.max(this.velocity.y, 2.2);
      if (this.sound) this.sound.playDodge();
    }

    const speedBonus = (this.ownedImplants.has('super_speed') ? 1.42 : 1.0) * (this.abilityTimer > 0 && this.activeAbilityId === 'super_speed' ? 1.3 : 1.0);
    const maxSpeed = this.crouching ? 2.6 : sprinting ? 8.2 * speedBonus : 3.6 * speedBonus;
    if (sprinting) this.energy = Math.max(0, this.energy - dt * 9);

    if (this.rollTimer > 0) {
      this.rollTimer -= dt;
    } else if (moving) {
      const fwdX = -Math.sin(this.camYaw);
      const fwdZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      let dx = fwdX * moveF + rightX * moveR;
      let dz = fwdZ * moveF + rightZ * moveR;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;

      // Grounded inertia so movement feels weighty & natural (GTA VI style)
      this.velocity.x = lerp(this.velocity.x, dx * maxSpeed, dt * (this.onGround ? 10 : 3.5));
      this.velocity.z = lerp(this.velocity.z, dz * maxSpeed, dt * (this.onGround ? 10 : 3.5));

      const targetYaw = this.aiming ? this.camYaw + Math.PI : Math.atan2(dx, dz);
      this.yaw = lerpAngle(this.yaw, targetYaw, dt * 11);
    } else {
      this.velocity.x = lerp(this.velocity.x, 0, dt * (this.onGround ? 10 : 2));
      this.velocity.z = lerp(this.velocity.z, 0, dt * (this.onGround ? 10 : 2));
      if (this.aiming) this.yaw = lerpAngle(this.yaw, this.camYaw + Math.PI, dt * 14);
    }

    this.velocity.y -= 24 * dt;
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    if (!world.activeInterior) {
      this.position.x = clamp(this.position.x, WORLD_MIN, WORLD_MAX);
      this.position.z = clamp(this.position.z, WORLD_MIN, WORLD_MAX);
    }

    // Sidewalk step height (+0.22m on blocks, 0.0m on avenues)
    const onRoadX = Math.abs(this.position.x % 64) < 9 || Math.abs(this.position.x % 64) > 55;
    const onRoadZ = Math.abs(this.position.z % 64) < 9 || Math.abs(this.position.z % 64) > 55;
    const baseSurfaceY = !world.activeInterior && !onRoadX && !onRoadZ ? 0.22 : 0.0;

    const res = this.physics.resolveCharacter(this.position, this.radius, this.height, this.velocity.y);
    const floorY = Math.max(baseSurfaceY, res.groundY);
    if (this.position.y <= floorY) {
      this.position.y = floorY;
      this.velocity.y = 0;
      this.onGround = true;
      this.jumpsRemaining = this.ownedImplants.has('double_jump') ? 1 : 0;
      this.airDashUsed = false;
    } else if (this.position.y > floorY + 0.12) {
      this.onGround = false;
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.onGround && horizSpeed > 1.0 && this.rollTimer <= 0) {
      this.stepTimer -= dt * (sprinting ? 1.5 : 1.0);
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.42;
        if (this.sound) this.sound.playFootstep(world.rainIntensity > 0.2);
      }
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;

    let animState = 'idle';
    if (this.rollTimer > 0) animState = 'roll';
    else if (!this.onGround) animState = 'jump';
    else if (this.inCover) animState = 'cover';
    else if (this.crouching) animState = 'crouch';
    else if (horizSpeed > 4.8) animState = 'run';
    else if (horizSpeed > 0.4) animState = 'walk';

    this.rig.animate(dt, animState, clamp(horizSpeed / 8.0, 0, 1), this.attackTimer, this.aiming);
    this._updateCamera(dt, camera, false, null);
  }

  _updateCamera(dt, camera, inVehicle, vehicle) {
    const focusY = inVehicle ? 1.35 : this.crouching ? 1.05 : 1.48;
    const pivot = new THREE.Vector3(this.position.x, this.position.y + focusY, this.position.z);

    if (this.camMode === 3) {
      camera.position.copy(pivot);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.camYaw) * Math.cos(this.camPitch),
        -Math.sin(this.camPitch),
        -Math.cos(this.camYaw) * Math.cos(this.camPitch)
      );
      camera.lookAt(pivot.clone().add(lookDir));
      return;
    }

    let dist = this.camMode === 1 ? 2.6 : this.camMode === 2 ? 6.2 : 3.85;
    let shoulderOffset = this.aiming ? 0.72 : 0.48;
    if (inVehicle) {
      dist = (vehicle.spec.camDist || 5.8) + Math.min(1.8, Math.abs(vehicle.speed) * 0.04);
      shoulderOffset = 0;
      if (Math.abs(vehicle.speed) > 2.2) {
        this.camYaw = lerpAngle(this.camYaw, vehicle.yaw + Math.PI, dt * 2.4);
      }
      const targetFov = 58 + Math.min(18, Math.abs(vehicle.speed) * 0.3) + (vehicle.turboActive ? 8 : 0);
      camera.fov = lerp(camera.fov, targetFov, dt * 6);
      camera.updateProjectionMatrix();
    } else {
      const targetFov = this.aiming ? 42 : 55;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = lerp(camera.fov, targetFov, dt * 10);
        camera.updateProjectionMatrix();
      }
      if (this.aiming) dist = 2.25;
    }

    const offsetX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist + Math.cos(this.camYaw) * shoulderOffset;
    const offsetY = Math.sin(this.camPitch) * dist + (inVehicle ? 1.1 : 0.2);
    const offsetZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist - Math.sin(this.camYaw) * shoulderOffset;

    const desiredPos = new THREE.Vector3(pivot.x + offsetX, Math.max(0.55, pivot.y + offsetY), pivot.z + offsetZ);

    // Wall avoidance raycast
    const dir = desiredPos.clone().sub(pivot);
    const len = dir.length();
    if (len > 0.1) {
      dir.divideScalar(len);
      const hit = this.physics.raycastStatic(pivot, dir, len);
      if (hit && hit.distance < len - 0.35) {
        desiredPos.copy(pivot).addScaledVector(dir, Math.max(0.75, hit.distance - 0.35));
      }
    }

    this.camPos.lerp(desiredPos, Math.min(1, dt * 14));
    const lookTarget = pivot.clone();
    if (!inVehicle) {
      lookTarget.x += Math.cos(this.camYaw) * (this.aiming ? 0.55 : 0.32);
      lookTarget.z -= Math.sin(this.camYaw) * (this.aiming ? 0.55 : 0.32);
    }
    this.camLookAt.lerp(lookTarget, Math.min(1, dt * 16));

    camera.position.copy(this.camPos);
    camera.lookAt(this.camLookAt);
  }
}
