// Real Rigged 3D Humanoid Character Controller (Fixed Mixamo Skeletal Animations, Zero Frustum Culling Bugs & Seated Vehicle Riding!)
import * as THREE from 'three';

export const DEFAULT_REN_LOOK = {
  name: 'Ren Kurosaki',
  modelKey: 'ren',        // 'ren' (Soldier.glb) | 'yuki' (Michelle.glb) | 'android' (Xbot.glb)
  outfitTint: '#263042',  // Sleek dark carbon-slate cyberpunk streetwear
  accentColor: '#00e5ff', // Glowing cyber visor / trim emissive
  cyberArmGlow: '#00e5ff',
  metallic: 0.45,
  bodyBuild: 1.0,
};

const _qTmp = new THREE.Quaternion();
const _eTmp = new THREE.Euler();

export class RealisticHumanoidRig {
  constructor(assets, look = DEFAULT_REN_LOOK) {
    this.assets = assets;
    this.look = { ...DEFAULT_REN_LOOK, ...look };
    this.root = new THREE.Group();
    this.modelPivot = new THREE.Group();
    this.root.add(this.modelPivot);

    this.mixer = null;
    this.actions = {};
    this.currentActionName = null;
    this.weaponMount = new THREE.Group();
    this.rightHandBone = null;
    this.bones = {};
    this.useProceduralMixamo = false;
    this.animPhase = Math.random() * Math.PI * 2;
    this.seatedMode = null; // null | 'car' | 'moto'

    this.build();
  }

  setLook(newLook) {
    this.look = { ...this.look, ...newLook };
    this.build();
  }

  setSeatedMode(mode) {
    this.seatedMode = mode;
    if (!mode) {
      this.modelPivot.position.set(0, 0, 0);
      this.modelPivot.rotation.set(0, 0, 0);
    }
  }

  setStealthOpacity(alpha) {
    this.modelPivot.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          m.transparent = alpha < 0.99;
          m.opacity = alpha;
        });
      }
    });
  }

  build() {
    while (this.modelPivot.children.length > 0) {
      this.modelPivot.remove(this.modelPivot.children[0]);
    }
    this.actions = {};
    this.currentActionName = null;
    this.rightHandBone = null;
    this.bones = {};
    this.useProceduralMixamo = false;

    const L = this.look;
    const key = L.modelKey || 'ren';
    const cloned = this.assets.cloneSkinnedModel(key);
    if (!cloned) return;

    const model = cloned.root;
    // Soldier.glb faces -Z natively; Michelle & Xbot face +Z natively -> align all to face +Z forward!
    if (key === 'ren') {
      model.rotation.y = Math.PI;
    }

    const scale = L.bodyBuild || 1.0;
    model.scale.set(scale, scale, scale);

    const outfitTint = new THREE.Color(L.outfitTint || '#ffffff');
    const accentColor = new THREE.Color(L.accentColor || '#00e5ff');
    const armGlow = new THREE.Color(L.cyberArmGlow || '#00e5ff');

    model.traverse((obj) => {
      if (obj.isBone) {
        // Strip prefix like "mixamorig:" for clean cross-rig bone lookup
        const shortName = obj.name.replace(/^mixamorig:?/i, '');
        this.bones[shortName] = obj;
        obj.userData.restQuat = obj.quaternion.clone();
        obj.userData.restPos = obj.position.clone();
        if (/RightHand$/i.test(shortName)) {
          this.rightHandBone = obj;
        }
      }
      if (!obj.isMesh || !obj.material) return;
      // CRITICAL: Never frustum-cull SkinnedMeshes (prevents invisible NPCs!)
      obj.frustumCulled = false;
      obj.castShadow = true;
      obj.receiveShadow = false;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        const m = orig.clone();
        if ('envMapIntensity' in m) m.envMapIntensity = 1.25;
        const mn = (m.name || obj.name || '').toLowerCase();

        if (mn.includes('visor') || mn.includes('joints') || mn.includes('accent') || mn.includes('eye')) {
          m.emissive = accentColor.clone();
          m.emissiveIntensity = 1.4;
          m.roughness = 0.18;
          m.metalness = 0.72;
        } else if (m.color) {
          if (key === 'yuki') {
            // Preserve Michelle's natural human skin/hair/clothes textures while tinting outfit subtly
            m.color.lerp(outfitTint, 0.22);
            m.roughness = 0.62;
            m.metalness = 0.08;
          } else if (key === 'android') {
            m.color.copy(outfitTint);
            m.metalness = 0.68;
            m.roughness = 0.30;
          } else {
            m.color.copy(outfitTint);
            m.metalness = Math.max(m.metalness ?? 0.3, L.metallic ?? 0.45);
            m.roughness = 0.42;
          }
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    // Attach weapon mount directly to Mixamo Right Hand bone
    if (this.rightHandBone) {
      this.weaponMount.position.set(0, 0.08, 0.03);
      this.rightHandBone.add(this.weaponMount);
    } else {
      this.weaponMount.position.set(0.28, 1.05, 0.25);
      model.add(this.weaponMount);
    }

    // Glowing cybernetic forearm ring on Ren
    if (key === 'ren' && this.bones.LeftForeArm) {
      const cyberRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.5, 0.55, 8, 18),
        new THREE.MeshBasicMaterial({ color: armGlow })
      );
      cyberRing.rotation.x = Math.PI / 2;
      cyberRing.position.y = 12;
      this.bones.LeftForeArm.add(cyberRing);
    }

    this.modelPivot.add(model);

    // Setup native AnimationMixer ONLY using each rig's OWN native compatible clips!
    // NOTE: Michelle.glb has a different Hips bind-axis than Soldier/Xbot (Z = -102.6 vs +106.1),
    // so playing foreign Hips tracks on Michelle buried her underground!
    // Therefore: Soldier & Xbot use their native Mixamo Idle/Walk/Run clips,
    // while Michelle uses clean rest-pose-relative skeletal locomotion (100% upright & grounded!).
    const ownClips = cloned.animations || [];
    const findClip = (rx) => ownClips.find((c) => rx.test(c.name));
    const idleClip = findClip(/^idle$/i);
    const walkClip = findClip(/^walk$/i);
    const runClip = findClip(/^run$/i);
    const sneakClip = findClip(/sneak/i);

    if (idleClip && walkClip && runClip) {
      this.mixer = new THREE.AnimationMixer(model);
      this.actions.idle = this.mixer.clipAction(idleClip);
      this.actions.walk = this.mixer.clipAction(walkClip);
      this.actions.run = this.mixer.clipAction(runClip);
      if (sneakClip) this.actions.crouch = this.mixer.clipAction(sneakClip);
      this._fadeTo('idle', 0.01);
      this.useProceduralMixamo = false;
    } else {
      // Michelle.glb: apply her native TPose frame once as clean base, then animate smoothly from restQuat!
      this.mixer = null;
      this.useProceduralMixamo = true;
      this._applyProceduralMixamoPose(0, 'idle', 0);
    }
  }

  _fadeTo(name, duration = 0.2) {
    const target = this.actions[name] || this.actions.idle;
    if (!target || this.currentActionName === name) return;
    const prev = this.actions[this.currentActionName];
    target.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (prev && prev !== target) {
      prev.crossFadeTo(target, duration, true);
    }
    this.currentActionName = name;
  }

  _rotBone(name, rx, ry, rz) {
    const b = this.bones[name];
    if (!b || !b.userData.restQuat) return;
    _eTmp.set(rx, ry, rz, 'XYZ');
    _qTmp.setFromEuler(_eTmp);
    b.quaternion.copy(b.userData.restQuat).multiply(_qTmp);
  }

  _applyProceduralMixamoPose(dt, state, speedNorm) {
    const freq = state === 'run' ? 11.5 : state === 'walk' ? 7.2 : 2.1;
    this.animPhase += dt * freq;
    const t = this.animPhase;
    const s = Math.sin(t);
    const c = Math.cos(t);

    // Note on Michelle.glb bone axes (verified in Chrome):
    // Arms start in horizontal T-pose (+X left, -X right). Local X tilts arm down toward hips (+1.18 lowers arms naturally to sides!),
    // while local Z swings arms forward/backward!
    if (state === 'walk' || state === 'run') {
      const amp = state === 'run' ? 0.55 : 0.32;
      const kneeAmp = state === 'run' ? 0.58 : 0.28;
      const armSwing = state === 'run' ? 0.48 : 0.26;

      this._rotBone('Spine', state === 'run' ? 0.12 : 0.04, s * 0.05, 0);
      this._rotBone('Spine1', 0.03, -s * 0.04, 0);
      this._rotBone('Head', -0.04, -s * 0.03, 0);

      this._rotBone('LeftUpLeg', s * amp, 0, 0);
      this._rotBone('RightUpLeg', -s * amp, 0, 0);
      this._rotBone('LeftLeg', Math.max(0, -c) * kneeAmp, 0, 0);
      this._rotBone('RightLeg', Math.max(0, c) * kneeAmp, 0, 0);

      // Lower arms naturally to sides via X (+1.15) and swing gently forward/back via Z
      this._rotBone('LeftArm', 1.14, 0, -s * armSwing);
      this._rotBone('RightArm', 1.14, 0, s * armSwing);
      this._rotBone('LeftForeArm', 0, 0, state === 'run' ? -0.45 : -0.18);
      this._rotBone('RightForeArm', 0, 0, state === 'run' ? 0.45 : 0.18);

      this.modelPivot.position.y = Math.abs(Math.sin(t)) * (state === 'run' ? 0.05 : 0.02);
    } else {
      // Natural relaxed standing idle — arms lowered comfortably by sides!
      this._rotBone('Spine', Math.sin(t) * 0.02, 0, 0);
      this._rotBone('Spine1', Math.sin(t) * 0.015, 0, 0);
      this._rotBone('Head', Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.45) * 0.10, 0);

      this._rotBone('LeftUpLeg', 0, 0, 0.02);
      this._rotBone('RightUpLeg', 0, 0, -0.02);
      this._rotBone('LeftLeg', 0.03, 0, 0);
      this._rotBone('RightLeg', 0.03, 0, 0);

      this._rotBone('LeftArm', 1.22, 0, 0.06 + Math.sin(t) * 0.02);
      this._rotBone('RightArm', 1.22, 0, -0.06 - Math.sin(t) * 0.02);
      this._rotBone('LeftForeArm', 0, 0, -0.14);
      this._rotBone('RightForeArm', 0, 0, 0.14);

      this.modelPivot.position.y = 0;
    }
  }

  _applySeatedOverlay(steerAngle = 0) {
    // Keep Soldier/Xbot native lowered Idle arm posture (zero overhead arm-flip!) while leaning forward & bending knees cleanly!
    const isMoto = this.seatedMode === 'moto';
    this.modelPivot.rotation.x = isMoto ? 0.32 : 0.04;
    this.modelPivot.rotation.y = steerAngle * 0.18;
    this._rotBone('LeftUpLeg', isMoto ? 0.72 : 1.12, 0, isMoto ? -0.22 : -0.06);
    this._rotBone('RightUpLeg', isMoto ? 0.72 : 1.12, 0, isMoto ? 0.22 : 0.06);
    this._rotBone('LeftLeg', isMoto ? -1.05 : -1.12, 0, 0);
    this._rotBone('RightLeg', isMoto ? -1.05 : -1.12, 0, 0);
  }

  animate(dt, state = 'idle', speedNorm = 0, attackTimer = 0, aiming = false, steerAngle = 0) {
    if (this.seatedMode) {
      if (this.mixer) {
        this._fadeTo('idle', 0.15);
        this.mixer.update(dt * 0.35);
      }
      this._applySeatedOverlay(steerAngle);
      return;
    }

    if (this.useProceduralMixamo) {
      this._applyProceduralMixamoPose(dt, state, speedNorm);
    } else if (this.mixer) {
      if (state === 'run') {
        this._fadeTo('run', 0.18);
        if (this.actions.run) this.actions.run.setEffectiveTimeScale(0.95 + speedNorm * 0.35);
      } else if (state === 'walk') {
        this._fadeTo('walk', 0.2);
        if (this.actions.walk) this.actions.walk.setEffectiveTimeScale(0.85 + speedNorm * 0.65);
      } else if (state === 'crouch' || state === 'cover') {
        if (this.actions.crouch) this._fadeTo('crouch', 0.2);
        else this._fadeTo(speedNorm > 0.1 ? 'walk' : 'idle', 0.2);
      } else if (state === 'jump') {
        this._fadeTo('run', 0.12);
        if (this.actions.run) this.actions.run.setEffectiveTimeScale(0.35);
      } else {
        this._fadeTo('idle', 0.24);
      }
      this.mixer.update(dt);
    }

    if (state === 'roll') {
      this.modelPivot.rotation.x += dt * 13;
    } else {
      this.modelPivot.rotation.x *= Math.max(0, 1 - dt * 12);
    }

    if (attackTimer > 0) {
      this.modelPivot.rotation.y = Math.sin(attackTimer * Math.PI * 3.5) * 0.32;
    } else {
      this.modelPivot.rotation.y *= Math.max(0, 1 - dt * 10);
    }
  }
}
