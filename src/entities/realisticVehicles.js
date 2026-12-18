// Real Sculpted 3D Automotive Vehicles (10 Real GLB Models: Sports Cars, Cyberpunk Motorcycle, Police, Taxi, Flying Car, Bus, Van)
// Zero-Glare Projected Underglow & Headlight Beams + Decoupled Driving & Flight Physics
import * as THREE from 'three';
import { clamp, lerp } from '../utils/prng.js';
import { WORLD_MIN, WORLD_MAX } from '../world/districts.js';

export const VEHICLE_CATALOG = {
  kuroda_gt: {
    id: 'kuroda_gt',
    name: 'Kuroda GT-99',
    category: 'Supercarro Conversível',
    modelKey: 'car_sport', // ferrari.glb
    price: 8500,
    color: '#c8102e',
    neon: '#00e5ff',
    maxSpeed: 54, accel: 30, brake: 38, grip: 9.2,
    pitchMul: 1.35, camDist: 5.8,
    showDriver: true, seatMode: 'car', seatOffset: [0.36, -0.46, -0.24],
    radius: 2.1,
  },
  akira_moto: {
    id: 'akira_moto',
    name: 'Akira Cyber-Bike',
    category: 'Motocicleta Cyberpunk',
    modelKey: 'moto_cyber',
    price: 6200,
    color: '#ef4444',
    neon: '#ff2a85',
    maxSpeed: 58, accel: 36, brake: 40, grip: 10.5,
    pitchMul: 1.65, camDist: 4.4,
    isMoto: true, showDriver: true, seatMode: 'moto', seatOffset: [0, -0.08, -0.24],
    radius: 1.2,
  },
  cyber_gt: {
    id: 'cyber_gt',
    name: 'Shibuya Cyber-GT',
    category: 'Esportivo Futurista',
    modelKey: 'car_cyber',
    price: 18500,
    color: '#0f172a',
    neon: '#00f5d4',
    maxSpeed: 58, accel: 33, brake: 40, grip: 9.6,
    pitchMul: 1.45, camDist: 5.8,
    radius: 2.1,
  },
  valkyrie_concept: {
    id: 'valkyrie_concept',
    name: 'Valkyrie Hyperion 2099',
    category: 'Hipercarro Conceito',
    modelKey: 'car_cyber',
    price: 28000,
    color: '#1e3a8a',
    neon: '#ff2a85',
    maxSpeed: 64, accel: 35, brake: 42, grip: 9.8,
    pitchMul: 1.5, camDist: 6.0,
    radius: 2.2,
  },
  drift_sedan: {
    id: 'drift_sedan',
    name: 'Kuroda Drift-R',
    category: 'JDM Drift Urbano',
    modelKey: 'car_drift',
    price: 11200,
    color: '#e2e8f0',
    neon: '#d946ef',
    maxSpeed: 50, accel: 28, brake: 36, grip: 8.2,
    pitchMul: 1.25, camDist: 5.7,
    radius: 2.1,
  },
  npd_police: {
    id: 'npd_police',
    name: 'NPD Interceptor',
    category: 'Viatura Policial',
    modelKey: 'car_police',
    price: 19000,
    color: '#111827',
    neon: '#3b82f6',
    maxSpeed: 55, accel: 31, brake: 38, grip: 9.2,
    pitchMul: 1.3, camDist: 5.9, isPolice: true,
    radius: 2.2,
  },
  neo_taxi: {
    id: 'neo_taxi',
    name: 'Neo-Cab Shibuya',
    category: 'Táxi Executivo',
    modelKey: 'car_taxi',
    price: 5400,
    color: '#18181b',
    neon: '#f59e0b',
    maxSpeed: 42, accel: 23, brake: 32, grip: 8.4,
    pitchMul: 1.05, camDist: 5.8, isTaxi: true,
    radius: 2.1,
  },
  aero_spinner: {
    id: 'aero_spinner',
    name: 'Aero-Spinner 2099',
    category: 'Carro Voador',
    modelKey: 'car_flying',
    price: 42000,
    color: '#38bdf8',
    neon: '#00e5ff',
    maxSpeed: 68, accel: 38, brake: 40, grip: 10.0,
    pitchMul: 1.6, camDist: 6.4, isFlying: true,
    radius: 2.3,
  },
  delivery_van: {
    id: 'delivery_van',
    name: 'Akiba Cargo Van',
    category: 'Van Elétrica',
    modelKey: 'car_van',
    price: 7800,
    color: '#cbd5e1',
    neon: '#38bdf8',
    maxSpeed: 36, accel: 19, brake: 28, grip: 7.8,
    pitchMul: 0.9, camDist: 6.4,
    radius: 2.3,
  },
  city_bus: {
    id: 'city_bus',
    name: 'Shibuya Transit Bus',
    category: 'Ônibus Urbano',
    modelKey: 'car_bus',
    price: 14000,
    color: '#334155',
    neon: '#22c55e',
    maxSpeed: 32, accel: 14, brake: 24, grip: 7.2,
    pitchMul: 0.72, camDist: 9.2,
    radius: 3.1,
  },
};

export const VEHICLE_LIST = Object.values(VEHICLE_CATALOG);

// Shared soft zero-glare projected headlight beam & neon underglow textures (1x created, reused across all vehicles!)
let _sharedGlowTex = null;
let _sharedBeamTex = null;

function getSoftGlowTexture() {
  if (_sharedGlowTex) return _sharedGlowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _sharedGlowTex = new THREE.CanvasTexture(c);
  return _sharedGlowTex;
}

function getHeadlightBeamTexture() {
  if (_sharedBeamTex) return _sharedBeamTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(128, 256, 128, 0);
  g.addColorStop(0, 'rgba(210,235,255,0.34)');
  g.addColorStop(0.45, 'rgba(180,220,255,0.14)');
  g.addColorStop(1, 'rgba(160,210,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(96, 256);
  ctx.lineTo(160, 256);
  ctx.lineTo(246, 0);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  _sharedBeamTex = new THREE.CanvasTexture(c);
  return _sharedBeamTex;
}

export class RealisticVehicle {
  constructor(scene, physics, assets, specId, x, z, yaw = 0, options = {}) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;
    this.spec = { ...(VEHICLE_CATALOG[specId] || VEHICLE_CATALOG.kuroda_gt) };
    this.id = `veh_${Math.random().toString(36).slice(2, 9)}`;

    this.position = new THREE.Vector3(x, this.spec.isFlying ? 0.45 : 0.02, z);
    this.yaw = yaw;
    this.speed = 0;
    this.steerAngle = 0;
    this.lateralVel = 0;
    this.pitchTilt = 0;
    this.rollTilt = 0;
    this.suspBounce = 0;
    this.flyAlt = this.spec.isFlying ? 0.45 : 0.02;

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

    this.aiAxis = options.aiAxis || 'z';
    this.aiDir = options.aiDir || 1;
    this.aiTargetSpeed = 10 + Math.random() * 5;
    this.aiHornCooldown = 0;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.wheels = [];
    this.frontWheels = [];
    this.paintMaterials = [];
    this.sirenLights = [];
    this.underglowDecal = null;
    this.headlightDecal = null;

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
    // Align every vehicle's forward nose cleanly to +Z!
    // ferrari.glb faces -Z -> rotate PI.
    // Mint.gg vehicles (cyberpunk_sports_car, motorcycle, police, taxi, drift, bus, van) face +Z (or -Z) along Z axis.
    // flying_car has X > Z -> rotate PI/2.
    if (this.spec.modelKey === 'car_sport') {
      model.rotation.y = Math.PI;
    } else if (this.spec.modelKey === 'car_flying') {
      model.rotation.y = -Math.PI / 2;
    } else if (cloned.size.x > cloned.size.z * 1.15) {
      model.rotation.y = Math.PI / 2;
    }

    const paintCol = new THREE.Color(this.tuning.paint);
    const isMultiMatHero = this.spec.modelKey === 'car_sport' || this.spec.modelKey === 'car_concept';

    model.traverse((obj) => {
      const name = (obj.name || '').toLowerCase();

      if (/^wheel_(fl|fr|rl|rr)$|^wheel(front|rear)(l|r)$/i.test(obj.name)) {
        this.wheels.push(obj);
        if (/fl|fr|front/i.test(obj.name)) this.frontWheels.push(obj);
      }

      if (!obj.isMesh || !obj.material) return;
      // Soft contact shadow quad grounds every vehicle at 0.001ms GPU cost (saves 350K+ shadow-pass tris!)
      obj.castShadow = false;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        const m = orig.clone();
        const mn = (m.name || '').toLowerCase();
        if ('envMapIntensity' in m) m.envMapIntensity = 1.25;

        if (isMultiMatHero) {
          if (
            (name.includes('body') && !name.includes('glass') && !name.includes('windshield') && !name.includes('window') && !name.includes('light') && !name.includes('underside') && !name.includes('wiper') && !name.includes('gasket')) ||
            mn === 'body' || mn.includes('paint') || mn.includes('color1')
          ) {
            if (m.color) m.color.copy(paintCol);
            if ('metalness' in m) m.metalness = 0.68;
            if ('roughness' in m) m.roughness = 0.22;
            if ('clearcoat' in m) { m.clearcoat = 0.85; m.clearcoatRoughness = 0.12; }
            this.paintMaterials.push(m);
          }
          if (name.includes('headlight') || mn === 'lights' || mn === 'leds') {
            m.emissive = new THREE.Color('#bde8ff');
            m.emissiveIntensity = 1.05;
          }
          if (name.includes('taillight') || mn === 'lights_red') {
            m.emissive = new THREE.Color('#ff1a3c');
            m.emissiveIntensity = 1.35;
          }
        } else {
          if ('roughness' in m) m.roughness = Math.min(0.45, m.roughness ?? 0.35);
          if ('metalness' in m) m.metalness = Math.max(0.28, m.metalness ?? 0.35);
          this.paintMaterials.push(m);
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    this.bodyPivot.add(model);

    // Crisp dark contact shadow grounding the vehicle on the wet asphalt (2 tris!)
    const ugW = this.spec.isMoto ? 1.5 : 3.0;
    const ugL = this.spec.isMoto ? 2.8 : this.spec.id === 'city_bus' ? 10.4 : 5.4;
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(ugW * 0.92, ugL * 0.94),
      new THREE.MeshBasicMaterial({
        map: getSoftGlowTexture(),
        color: 0x000000,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.03, 0);
    this.root.add(contactShadow);

    // Soft ZERO-GLARE projected neon underglow decal on wet asphalt (NO harsh PointLight specular explosion!)
    const underglowMat = new THREE.MeshBasicMaterial({
      map: getSoftGlowTexture(),
      color: new THREE.Color(this.tuning.neon),
      transparent: true,
      opacity: this.isTraffic ? 0.18 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.underglowDecal = new THREE.Mesh(new THREE.PlaneGeometry(ugW * 1.12, ugL * 1.12), underglowMat);
    this.underglowDecal.rotation.x = -Math.PI / 2;
    this.underglowDecal.position.set(0, 0.036, 0);
    this.root.add(this.underglowDecal);

    // Soft ZERO-GLARE projected headlight beam decal on the road ahead!
    const beamW = this.spec.isMoto ? 2.4 : 4.6;
    const beamL = this.spec.isMoto ? 8.0 : 11.5;
    const beamMat = new THREE.MeshBasicMaterial({
      map: getHeadlightBeamTexture(),
      color: new THREE.Color('#cfeaff'),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.headlightDecal = new THREE.Mesh(new THREE.PlaneGeometry(beamW, beamL), beamMat);
    this.headlightDecal.rotation.x = -Math.PI / 2;
    this.headlightDecal.position.set(0, 0.045, (this.spec.isMoto ? 1.2 : 2.3) + beamL * 0.5);
    this.root.add(this.headlightDecal);

    // Sleek Police Lightbar for NPD Interceptor
    if (this.spec.isPolice) {
      const redM = new THREE.MeshBasicMaterial({ color: '#ff1133' });
      const blueM = new THREE.MeshBasicMaterial({ color: '#1188ff' });
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.11, 0.22), redM);
      barR.position.set(-0.26, 1.56, 0.0);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.11, 0.22), blueM);
      barB.position.set(0.26, 1.56, 0.0);
      this.bodyPivot.add(barR, barB);
      this.sirenLights.push({ redM, blueM });
    }
  }

  applyTuning(newTuning) {
    this.tuning = { ...this.tuning, ...newTuning };
    this.maxHp = 100 + (this.tuning.armorLvl - 1) * 40;
    this.hp = this.maxHp;
    const paintCol = new THREE.Color(this.tuning.paint);
    const isMultiMatHero = this.spec.modelKey === 'car_sport' || this.spec.modelKey === 'car_concept';
    for (const m of this.paintMaterials) {
      if (m.color) {
        if (isMultiMatHero) m.color.copy(paintCol);
        else m.color.set('#ffffff').lerp(paintCol, 0.55);
      }
    }
    if (this.underglowDecal) this.underglowDecal.material.color.set(this.tuning.neon);
  }

  repair() {
    this.hp = this.maxHp;
  }

  getGear() {
    if (this.spec.isFlying && this.flyAlt > 2.0) return 'AIR';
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
    const handbrake = Boolean(keys['Space']) && !S.isFlying;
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
    if (Math.abs(this.speed) > 0.35 || (S.isFlying && this.flyAlt > 1.5)) {
      const dirSign = this.speed >= -0.1 ? 1 : -1;
      const turnMul = S.isFlying && this.flyAlt > 1.5 ? Math.max(0.6, speedFactor) : speedFactor;
      this.yaw += this.steerAngle * turnMul * 2.55 * driftFactor * dirSign * dt;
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

    this.position.x = clamp(this.position.x + (fx * this.speed + rx * this.lateralVel) * dt, WORLD_MIN + 4, WORLD_MAX - 4);
    this.position.z = clamp(this.position.z + (fz * this.speed + rz * this.lateralVel) * dt, WORLD_MIN + 4, WORLD_MAX - 4);

    if (S.isFlying) {
      if (keys['Space']) this.flyAlt = Math.min(48, this.flyAlt + 16 * dt);
      if (keys['ControlLeft'] || keys['ControlRight']) this.flyAlt = Math.max(0.45, this.flyAlt - 16 * dt);
      this.position.y = lerp(this.position.y, this.flyAlt + Math.sin(performance.now() * 0.004) * 0.14, dt * 8);
    }

    const col = this.physics.resolveVehicle(this.position, S.radius || 2.1, 1.5);
    if (!S.isFlying) {
      this.position.y = lerp(this.position.y, Math.max(0.02, col.groundY), dt * 14);
    }

    if (col.collided && Math.abs(this.speed) > 4) {
      const impact = Math.abs(this.speed);
      this.hp = Math.max(10, this.hp - impact * 0.3);
      this.speed *= -0.26;
      this.suspBounce = 0.12;
      if (sound) sound.playCollision(impact / 40);
    }

    this.pitchTilt = lerp(this.pitchTilt, -throttle * 0.032 * (wantTurbo ? 1.6 : 1), dt * 8);
    // Motorcycles lean dramatically into corners!
    const maxRoll = S.isMoto ? 0.36 : 0.055;
    this.rollTilt = lerp(this.rollTilt, (S.isMoto ? -steerInput : steerInput) * speedFactor * maxRoll, dt * 9);
    this.suspBounce = lerp(this.suspBounce, 0, dt * 10);

    this._syncVisuals(dt, nightTime);
  }

  _syncVisuals(dt, nightTime) {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.yaw;
    this.bodyPivot.position.y = Math.sin(performance.now() * 0.025) * this.suspBounce;
    this.bodyPivot.rotation.x = this.pitchTilt;
    this.bodyPivot.rotation.z = this.rollTilt;

    const spin = (this.speed * dt) / 0.36;
    for (const w of this.wheels) {
      w.rotation.x += this.spec.modelKey === 'car_sport' ? -spin : spin;
    }

    if (this.headlightDecal) {
      this.headlightDecal.visible = (this.headlightsOn || nightTime) && this.position.y < 1.2;
    }
    if (this.underglowDecal) {
      this.underglowDecal.visible = this.position.y < 2.2;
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
