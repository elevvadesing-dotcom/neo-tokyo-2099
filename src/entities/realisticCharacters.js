// Real Rigged 3D Humanoid Character Controller (Mixamo Skeletal Animations + PBR Cyberpunk Styling)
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

    this.build();
  }

  setLook(newLook) {
    this.look = { ...this.look, ...newLook };
    this.build();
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

    // Clone & upgrade PBR materials per character instance so customization & NPC variety work cleanly!
    const outfitTint = new THREE.Color(L.outfitTint || '#ffffff');
    const accentColor = new THREE.Color(L.accentColor || '#00e5ff');
    const armGlow = new THREE.Color(L.cyberArmGlow || '#00e5ff');

    model.traverse((obj) => {
      if (obj.isBone && /RightHand$/i.test(obj.name)) {
        this.rightHandBone = obj;
      }
      if (!obj.isMesh || !obj.material) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((orig) => {
        const m = orig.clone();
        if ('envMapIntensity' in m) m.envMapIntensity = 1.35;
        const mn = (m.name || obj.name || '').toLowerCase();

        if (mn.includes('visor') || mn.includes('joints') || mn.includes('accent') || mn.includes('eye')) {
          m.emissive = accentColor.clone();
          m.emissiveIntensity = 1.65;
          m.roughness = 0.15;
          m.metalness = 0.75;
        } else {
          if (m.color) {
            // Subtle PBR tinting preserving original detailed human skin/fabric textures
            if (key === 'yuki') {
              m.color.lerp(outfitTint, 0.28);
            } else if (key === 'android') {
              m.color.copy(outfitTint);
              m.metalness = 0.72;
              m.roughness = 0.28;
            } else {
              // Ren Kurosaki (Soldier.glb): sleek dark carbon-slate tactical cyberpunk suit
              m.color.copy(outfitTint);
              m.metalness = Math.max(m.metalness ?? 0.3, L.metallic ?? 0.45);
              m.roughness = 0.42;
            }
          }
        }
        return m;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    // Attach weapon mount directly to Mixamo Right Hand bone (or fallback to chest height)
    if (this.rightHandBone) {
      this.weaponMount.position.set(0, 0.08, 0.03);
      this.rightHandBone.add(this.weaponMount);
    } else {
      this.weaponMount.position.set(0.28, 1.05, 0.25);
      model.add(this.weaponMount);
    }

    // Subtle glowing cyberpunk shoulder/wrist node on Ren & Androids (adds crisp night silhouette without looking blocky!)
    if (key === 'ren') {
      let leftForeArm = null;
      model.traverse((o) => {
        if (o.isBone && /LeftForeArm$/i.test(o.name)) leftForeArm = o;
      });
      if (leftForeArm) {
        const cyberRing = new THREE.Mesh(
          new THREE.TorusGeometry(4.5, 0.55, 8, 18),
          new THREE.MeshBasicMaterial({ color: armGlow })
        );
        cyberRing.rotation.x = Math.PI / 2;
        cyberRing.position.y = 12;
        leftForeArm.add(cyberRing);
      }
    }

    this.modelPivot.add(model);

    // Setup real THREE.AnimationMixer with Mixamo Skeletal Clips!
    this.mixer = new THREE.AnimationMixer(model);

    // Soldier.glb has Idle, Walk, Run; Xbot.glb has idle, walk, run, sneak_pose;
    // Michelle.glb shares exact Mixamo bone names so she seamlessly uses Soldier's Idle/Walk/Run clips!
    const ownClips = cloned.animations || [];
    const soldierClips = this.assets.getAnimationClips('ren') || [];
    const xbotClips = this.assets.getAnimationClips('android') || [];

    const findClip = (list, rx) => list.find((c) => rx.test(c.name));

    const idleClip =
      findClip(ownClips, /^idle$/i) ||
      findClip(soldierClips, /^idle$/i) ||
      findClip(xbotClips, /^idle$/i);
    const walkClip =
      findClip(ownClips, /^walk$/i) ||
      findClip(soldierClips, /^walk$/i) ||
      findClip(xbotClips, /^walk$/i);
    const runClip =
      findClip(ownClips, /^run$/i) ||
      findClip(soldierClips, /^run$/i) ||
      findClip(xbotClips, /^run$/i);
    const sneakClip = findClip(ownClips, /sneak/i) || findClip(xbotClips, /sneak/i);

    if (idleClip) this.actions.idle = this.mixer.clipAction(idleClip);
    if (walkClip) this.actions.walk = this.mixer.clipAction(walkClip);
    if (runClip) this.actions.run = this.mixer.clipAction(runClip);
    if (sneakClip) this.actions.crouch = this.mixer.clipAction(sneakClip);

    this._fadeTo('idle', 0.01);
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

  animate(dt, state = 'idle', speedNorm = 0, attackTimer = 0, aiming = false) {
    if (!this.mixer) return;

    // Grounded weight & stride speed synchronization!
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

    // Subtle body roll/lean for dodge-roll & combat feedback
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

    this.mixer.update(dt);
  }
}
