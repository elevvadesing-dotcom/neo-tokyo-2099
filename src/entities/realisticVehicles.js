// Real Sculpted 3D Automotive Vehicles (ferrari.glb & CarConcept.glb) with Decoupled Driving Physics
import * as THREE from 'three';
import { clamp, lerp } from '../utils/prng.js';
import { WORLD_MIN, WORLD_MAX } from '../world/districts.js';

export const VEHICLE_CATALOG = {
  kuroda_gt: {
    id: 'kuroda_gt',
    name: 'Kuroda GT-99',
    category: 'Supercarro Esportivo',
    modelKey: 'car_sport', // ferrari.glb
    price: 8500,
    color: '#c8102e',
    neon: '#00e5ff',
    maxSpeed: 52, accel: 28, brake: 36, grip: 9.0,
    pitchMul: 1.35, camDist: 5.6,
  },
  valkyrie_concept: {
    id: 'valkyrie_concept',
    name: 'Valkyrie Hyperion 2099',
    category: 'Conceito Futurista',
    modelKey: 'car_concept', // CarConcept.glb
    price: 26000,
    color: '#1e3a8a',
    neon: '#ff2a85',
    maxSpeed: 62, accel: 34, brake: 40, grip: 9.8,
    pitchMul: 1.5, camDist: 5.9,
  },
  npd_police: {
    id: 'npd_police',
    name: 'NPD Interceptor',
    category: 'Viatura Policial',
    modelKey: 'car_concept',
    price: 19000,
    color: '#0f172a',
    neon: '#3b82f6',
    maxSpeed: 54, accel: 31, brake: 38, grip: 9.2,
    pitchMul: 1.3, camDist: 5.9, isPolice: true,
  },
  neo_taxi: {
    id: 'neo_taxi',
    name: 'Neo-Cab Shibuya',
    category: 'Táxi Executivo',
    modelKey: 'car_concept',
    price: 5400,
    color: '#eab308',
    neon: '#f59e0b',
    maxSpeed: 40, accel: 22, brake: 30, grip: 8.2,
    pitchMul: 1.05, camDist: 5.8, isTaxi: true,
  },
  shinjuku_stealth: {
    id: 'shinjuku_stealth',
    name: 'Shinjuku Carbon-R',
    category: 'GT Noturno',
    modelKey: 'car_sport',
    price: 16500,
    color: '#18181b',
    neon: '#d946ef',
    maxSpeed: 56, accel: 30, brake: 38, grip: 9.4,
    pitchMul: 1.4, camDist: 5.6,
  },
};

export const VEHICLE_LIST = Object.values(VEHICLE_CATALOG);

export class RealisticVehicle {
  constructor(scene, physics, assets, specId, x, z, yaw = 0, options = {}) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.spec = { ...(VEHICLE_CATALOG[specId] || VEHICLE_CATALOG.kuroda_gt) };
    this.id = `veh_${Math.random().toString(36).slice(2, 9)}`;

    this.position = new THREE.Vector3(x, 0.02, z);
    this.yaw = yaw;
    this.speed = 0;
    this.steerAngle = 0;
    this.lateralVel = 0;
    this.pitchTilt = 0;
    this.rollTilt = 0;
    this.suspBounce = 0;

    this.driver = null;
    this.isTraffic = Boolean(options.isTraffic);
    this.isPoliceAI = Boolean(options.isPoliceAI);
    this.isParked = Boolean(options.isParked);
    this.hp = 100;
    this.maxHp = 100;
    this.turboFuel = 100;
    this.turboActive = false;
    this.headlightsOn = true;
    this.sirenOn = Boolean(this.spec.isPolice && options.sirenOn);

    this.tuning = {
      paint: options.paint || this.spec.color,
      neon: options.neon || this.spec.neon,
      wheelNeon: options.wheelNeon || this.spec.neon,
      engineLvl: options.engineLvl || 1,
      turboLvl: options.turboLvl || 1,
      armorLvl: options.armorLvl || 1,
    };

    // AI traffic fields
    this.aiAxis = options.aiAxis || 'z';
    this.aiDir = options.aiDir || 1;
    this.aiTargetSpeed = 11 + Math.random() * 5;
    this.aiHornCooldown = 0;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.wheels = [];
    this.frontWheels = [];
    this.paintMaterials = [];
    this.sirenLights = [];
    this.underglowLight = null;
    this.headlightPool = null;

    this._buildFromRealGLB();
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.scene.add(this.root);
  }

  _buildFromRealGLB() {
    while (this.bodyPivot.children.length > 0) this.bodyPivot.remove(this.bodyPivot.children[0]);
    this.wheels = [];
    this.frontWheels = [];
    this.paintMaterials = [];
    this.sirenLights = [];

    const cloned = this.assets.cloneModel(this.spec.modelKey);
    if (!cloned) return;

    const model = cloned.root;
    // Align forward nose cleanly to +Z! (ferrari.glb & CarConcept.glb face -Z / +X depending on model)
    // Inspect bounding box: if X > Z, rotate 90deg; Ferrari faces -Z so rotate PI!
    if (this.spec.modelKey === 'car_sport') {
      model.rotation.y = Math.PI;
    } else if (cloned.size.x > cloned.size.z) {
      model.rotation.y = Math.PI / 2;
    }

    const paintCol = new THREE.Color(this.tuning.paint);

    model.traverse((obj) => {
      const name = (obj.name || '').toLowerCase();

      // Identify independent wheels for real spinning!
      if (/^wheel_(fl|fr|rl|rr)$|^wheel(front|rear)(l|r)$/i.test(obj.name)) {
        this.wheels.push(obj);
        if (/fl|fr|front/i.test(obj.name)) this.frontWheels.push(obj);
      }

      if (!obj.isMesh || !obj.material) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        const m = orig.clone();
        const mn = (m.name || '').toLowerCase();
        if ('envMapIntensity' in m) m.envMapIntensity = 1.85;

        // Glossy metallic clearcoat paint customization on real car body panels!
        if (
          name.includes('body') && !name.includes('glass') && !name.includes('windshield') && !name.includes('window') && !name.includes('light') && !name.includes('underside') && !name.includes('wiper') && !name.includes('gasket')
          || mn === 'body' || mn.includes('paint') || mn.includes('color1')
        ) {
          if (m.color) m.color.copy(paintCol);
          if ('metalness' in m) m.metalness = 0.72;
          if ('roughness' in m) m.roughness = 0.18;
          if ('clearcoat' in m) { m.clearcoat = 1.0; m.clearcoatRoughness = 0.08; }
          this.paintMaterials.push(m);
        }

        // Tasteful Emissive LED Headlights & Taillights (no blinding bloom whiteout!)
        if (name.includes('headlight') || mn === 'lights' || mn === 'leds') {
          m.emissive = new THREE.Color('#cceeff');
          m.emissiveIntensity = 1.35;
        }
        if (name.includes('taillight') || mn === 'lights_red') {
          m.emissive = new THREE.Color('#ff1a3c');
          m.emissiveIntensity = 1.65;
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    this.bodyPivot.add(model);

    // Subtle colored neon underglow light illuminating the wet asphalt underneath!
    if (!this.isTraffic || this.isPoliceAI) {
      this.underglowLight = new THREE.PointLight(this.tuning.neon, 2.2, 6.5, 2.0);
      this.underglowLight.position.set(0, 0.25, 0);
      this.bodyPivot.add(this.underglowLight);
    }

    // Subtle real road-illuminating headlight pool ahead of the car
    if (!this.isTraffic || this.isPoliceAI) {
      this.headlightPool = new THREE.PointLight('#d8f0ff', 2.4, 13, 2.0);
      this.headlightPool.position.set(0, 0.85, 4.4);
      this.bodyPivot.add(this.headlightPool);
    }

    // Sleek low-profile Police Lightbar for NPD Interceptor
    if (this.spec.isPolice) {
      const redM = new THREE.MeshBasicMaterial({ color: '#ff1133' });
      const blueM = new THREE.MeshBasicMaterial({ color: '#1188ff' });
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.2), redM);
      barR.position.set(-0.26, 1.38, 0.0);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.2), blueM);
      barB.position.set(0.26, 1.38, 0.0);
      this.bodyPivot.add(barR, barB);
      this.sirenLights.push({ redM, blueM });
    }
  }

  applyTuning(newTuning) {
    this.tuning = { ...this.tuning, ...newTuning };
    this.maxHp = 100 + (this.tuning.armorLvl - 1) * 40;
    this.hp = this.maxHp;
    const paintCol = new THREE.Color(this.tuning.paint);
    for (const m of this.paintMaterials) {
      if (m.color) m.color.copy(paintCol);
    }
    if (this.underglowLight) this.underglowLight.color.set(this.tuning.neon);
  }

  repair() {
    this.hp = this.maxHp;
  }

  getGear() {
    const kmh = Math.abs(this.speed) * 3.6;
    if (this.speed < -0.5) return 'R';
    if (kmh < 2) return 'N';
    if (kmh < 38) return '1';
    if (kmh < 76) return '2';
    if (kmh < 118) return '3';
    if (kmh < 165) return '4';
    if (kmh < 210) return '5';
    return '6';
  }

  updatePlayerControl(dt, keys, player, sound, nightTime) {
    const S = this.spec;
    const skillMul = player.unlockedSkills.has('driver_1') ? 1.18 : 1.0;
    const engMul = 1 + (this.tuning.engineLvl - 1) * 0.14;
    const maxSpd = S.maxSpeed * engMul * skillMul;
    const accel = S.accel * engMul * skillMul;

    const throttle = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
    const steerInput = (keys['KeyA'] ? 1 : 0) - (keys['KeyD'] ? 1 : 0);
    const handbrake = Boolean(keys['Space']);
    const wantTurbo = Boolean(keys['ShiftLeft'] || keys['ShiftRight']) && throttle > 0 && this.turboFuel > 2;

    this.turboActive = wantTurbo;
    if (wantTurbo) {
      this.turboFuel = Math.max(0, this.turboFuel - dt * (28 / (1 + (this.tuning.turboLvl - 1) * 0.35)));
    } else {
      this.turboFuel = Math.min(100, this.turboFuel + dt * 12);
    }

    const turboMul = wantTurbo ? 1.42 : 1.0;

    if (throttle > 0) this.speed += accel * turboMul * dt;
    else if (throttle < 0) {
      if (this.speed > 1.0) this.speed -= S.brake * dt;
      else this.speed -= accel * 0.52 * dt;
    } else {
      this.speed *= Math.max(0, 1 - dt * 1.45);
    }

    if (handbrake) this.speed *= Math.max(0, 1 - dt * 3.2);
    this.speed = clamp(this.speed, -maxSpd * 0.35, maxSpd * turboMul);

    this.steerAngle = lerp(this.steerAngle, steerInput * 0.46, dt * 9);
    const speedFactor = clamp(Math.abs(this.speed) / 7, 0, 1);
    const driftFactor = handbrake ? 1.65 : 1.0;
    if (Math.abs(this.speed) > 0.35) {
      const dirSign = this.speed >= 0 ? 1 : -1;
      this.yaw += this.steerAngle * speedFactor * 2.55 * driftFactor * dirSign * dt;
    }

    if (handbrake && Math.abs(this.speed) > 8) {
      this.lateralVel = lerp(this.lateralVel, -steerInput * this.speed * 0.32, dt * 6);
    } else {
      this.lateralVel = lerp(this.lateralVel, 0, dt * S.grip);
    }

    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);

    this.position.x = clamp(this.position.x + (fx * this.speed + rx * this.lateralVel) * dt, WORLD_MIN, WORLD_MAX);
    this.position.z = clamp(this.position.z + (fz * this.speed + rz * this.lateralVel) * dt, WORLD_MIN, WORLD_MAX);

    const col = this.physics.resolveVehicle(this.position, 2.2, 1.4);
    this.position.y = lerp(this.position.y, Math.max(0.02, col.groundY), dt * 14);

    if (col.collided && Math.abs(this.speed) > 4) {
      const impact = Math.abs(this.speed);
      this.hp = Math.max(10, this.hp - impact * 0.3);
      this.speed *= -0.26;
      this.suspBounce = 0.14;
      if (sound) sound.playCollision(impact / 40);
    }

    this.pitchTilt = lerp(this.pitchTilt, -throttle * 0.032 * (wantTurbo ? 1.7 : 1), dt * 8);
    this.rollTilt = lerp(this.rollTilt, steerInput * speedFactor * 0.055, dt * 8);
    this.suspBounce = lerp(this.suspBounce, 0, dt * 10);

    this._syncVisuals(dt, nightTime);
  }

  _syncVisuals(dt, nightTime) {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.bodyPivot.position.y = Math.sin(performance.now() * 0.025) * this.suspBounce;
    this.bodyPivot.rotation.x = this.pitchTilt;
    this.bodyPivot.rotation.z = this.rollTilt;

    // Spin real 3D car wheels cleanly!
    const spin = (this.speed * dt) / 0.36;
    for (const w of this.wheels) {
      w.rotation.x += this.spec.modelKey === 'car_sport' ? -spin : spin;
    }

    if (this.headlightPool) {
      this.headlightPool.visible = this.headlightsOn || nightTime;
    }

    if (this.sirenLights.length > 0) {
      const flash = Math.floor(performance.now() / 160) % 2 === 0;
      for (const s of this.sirenLights) {
        s.redM.color.set(this.sirenOn && flash ? '#ff0033' : '#22000a');
        s.blueM.color.set(this.sirenOn && !flash ? '#0099ff' : '#000a22');
      }
    }
  }

  updateAI(dt, nightTime) {
    this._syncVisuals(dt, nightTime);
  }
}
