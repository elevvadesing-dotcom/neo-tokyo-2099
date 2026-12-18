// NEO TOKYO 2099 — AAA PBR Shibuya Nexus Engine Orchestrator
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { AssetManager } from './core/assetManager.js';
import { SoundEngine } from './core/audio.js';
import { PhysicsWorld } from './core/physics.js';
import { getDistrictAt, POIS, PROPERTIES_CATALOG } from './world/districts.js';
import { ShibuyaWorld } from './world/shibuyaWorld.js';
import { PlayerController } from './entities/player.js';
import { TrafficAndNpcManager } from './systems/trafficAndNpcs.js';
import { CombatSystem } from './systems/combatAndWeapons.js';
import { PoliceSystem } from './systems/police.js';
import { MissionManager } from './systems/missions.js';
import { SaveSystem } from './systems/saveSystem.js';
import { MapRenderer } from './ui/minimapAndMap.js';
import { UIManager } from './ui/uiManager.js';
import { dist2D } from './utils/prng.js';

class NeoTokyoAAA {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.inMainMenu = true;
    this.inCustomization = false;
    this.ready = false;
    this.keys = {};
    this.mouseDownLeft = false;
    this.settings = {
      quality: 'MÉDIO',
      showFps: true,
      musicVol: 0.3,
      sfxVol: 0.6,
    };

    // 1. Cinematic WebGL 2.0 Renderer with ACES Filmic Tone Mapping & Soft Shadows (60 FPS optimized!)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 520);

    // Controlled Cinematic Bloom (only glowing neon signs & taillights bloom — ZERO road glare!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.22,
      0.38,
      0.98
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.useBloom = true;

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.fps = 60;
    this.autoSaveTimer = 60;
    this.passiveIncomeTimer = 60;
    this.routeTimer = 0;

    this._boot();
  }

  async _boot() {
    const loadBar = document.getElementById('loading-bar-fill');
    const loadTxt = document.getElementById('loading-status');
    const loadScreen = document.getElementById('loading-screen');

    this.assets = new AssetManager(this.renderer);
    await this.assets.loadAll((pct, label) => {
      if (loadBar) loadBar.style.width = `${pct}%`;
      if (loadTxt) loadTxt.textContent = `${pct}% — ${label}`;
    });

    if (loadTxt) loadTxt.textContent = 'Montando Shibuya Nexus PBR...';

    this.sound = new SoundEngine();
    this.physics = new PhysicsWorld();
    this.city = new ShibuyaWorld(this.scene, this.physics, this.assets);
    this.player = new PlayerController(this.scene, this.physics, this.assets, this.sound);
    this.trafficNpcs = new TrafficAndNpcManager(this.scene, this.physics, this.assets, this.sound);
    this.combat = new CombatSystem(this.scene, this.physics, this.assets, this.sound, this.player);
    this.police = new PoliceSystem(this.scene, this.physics, this.assets, this.sound);
    this.missions = new MissionManager(this.scene, this.sound);
    this.saveSystem = new SaveSystem();
    this.mapRenderer = new MapRenderer();

    this.ui = new UIManager(this);
    this.mapRenderer.bindCanvases(
      document.getElementById('minimap-canvas'),
      document.getElementById('fullmap-canvas')
    );

    this._bindInputs();
    this.applySettings(this.settings);
    this.ready = true;

    if (loadScreen) loadScreen.style.display = 'none';
    this.ui.setMainMenuVisible(true);
    this.animate();
  }

  getCurrentDistrictName() {
    if (this.city.activeInterior) return this.city.activeInterior.name.toUpperCase();
    return getDistrictAt(this.player.position.x, this.player.position.z).name;
  }

  applySettings(newSet) {
    this.settings = { ...this.settings, ...newSet };
    this.city.setQuality(this.settings.quality);
    this.sound.setVolumes(this.settings.musicVol, this.settings.sfxVol);
    if (this.settings.quality === 'BAIXO') {
      this.renderer.setPixelRatio(1);
      this.useBloom = false;
    } else if (this.settings.quality === 'MÉDIO') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.useBloom = true;
      this.bloomPass.strength = 0.2;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.useBloom = true;
      this.bloomPass.strength = 0.26;
    }
  }

  getMissionCallbacks() {
    return {
      combat: this.combat,
      police: this.police,
      notify: (m, t) => this.ui.toast(m, t),
      showDialog: (s, t) => this.ui.showDialog(s, t),
      onRouteUpdate: (x, z) => this.mapRenderer.setGpsTarget(x, z, 'Missão', this.player.position),
      onAutoSave: () => this.autoSave(),
    };
  }

  startNewGame() {
    this.inMainMenu = false;
    this.inCustomization = false;
    this.ui.closeModals();
    this.ui.setMainMenuVisible(false);
    this.player.position.set(-11.2, 0.22, 13.5);
    this.player.yaw = Math.PI * 0.85;
    this.player.camYaw = -0.35;
    this.player.camPitch = 0.16;
    this.police.setWanted(0);
    this.missions.startCampaignMission(0, this.getMissionCallbacks());
    this.requestPointerLockSafe();
    this.ui.toast('Bem-vindo a SHIBUYA NEXUS! Atravesse o cruzamento para encontrar Yuki.', 'cyan');
  }

  enterGameplay() {
    this.inMainMenu = false;
    this.inCustomization = false;
    this.ui.setMainMenuVisible(false);
    this.requestPointerLockSafe();
  }

  async continueSavedGame() {
    const auto = (await this.saveSystem.loadSlot('autosave')) || (await this.saveSystem.loadSlot('slot1'));
    if (auto) {
      this.saveSystem.applySaveData(this, auto);
      this.enterGameplay();
      this.ui.toast('Progresso carregado!', 'cyan');
    } else {
      this.startNewGame();
    }
  }

  returnToMainMenu() {
    document.exitPointerLock?.();
    this.inMainMenu = true;
    this.inCustomization = false;
    this.ui.setMainMenuVisible(true);
  }

  enterCustomizationCamera() {
    this.inCustomization = true;
    if (this.player.currentVehicle) this.exitVehicle();
    if (this.city.activeInterior) this.city.exitInterior(this.player);
    this.player.rig.root.rotation.y = -0.25; // Face Ren frontally toward the studio camera!
  }

  exitCustomizationCamera(returnToMenu) {
    this.inCustomization = false;
    this.city.playerRimLight.intensity = 0.65;
    if (returnToMenu) this.ui.setMainMenuVisible(true);
    else this.requestPointerLockSafe();
  }

  summonOwnedVehicle(specId) {
    const vx = this.player.position.x + Math.sin(this.player.yaw) * 6.0;
    const vz = this.player.position.z + Math.cos(this.player.yaw) * 6.0;
    const v = this.trafficNpcs.spawnVehicleAt(specId, vx, vz, this.player.yaw + Math.PI / 2, { isParked: true });
    this.ui.toast(`${v.spec.name} entregue! Pressione F para dirigir.`, 'cyan');
    return v;
  }

  captureScreenshot() {
    if (this.useBloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    const a = document.createElement('a');
    a.href = this.canvas.toDataURL('image/png');
    a.download = `NEO_TOKYO_2099_SHIBUYA_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async autoSave() {
    try { await this.saveSystem.saveSlot('autosave', this.saveSystem.serializeGame(this)); } catch {}
  }

  requestPointerLockSafe() {
    try {
      if (this.canvas.requestPointerLock && !this.inMainMenu && !this.ui.activeModal) {
        this.canvas.requestPointerLock();
      }
    } catch {}
  }

  toggleVehicle() {
    if (this.city.activeInterior) return;
    if (this.player.currentVehicle) { this.exitVehicle(); return; }
    const near = this.trafficNpcs.findNearestVehicle(this.player.position.x, this.player.position.z, 5.2);
    if (!near) { this.ui.toast('Nenhum veículo próximo. Aproxime-se de um carro ou chame pelo Celular [P]!', 'warn'); return; }
    near.driver = 'player';
    near.isTraffic = false;
    this.player.currentVehicle = near;
    this.sound.playUI('click');
    this.ui.toast(`Dirigindo: ${near.spec.name}`, 'cyan');
  }

  exitVehicle() {
    const v = this.player.currentVehicle;
    if (!v) return;
    v.driver = null;
    v.turboActive = false;
    this.player.currentVehicle = null;
    this.player.position.set(v.position.x - Math.cos(v.yaw) * 2.4, 0.25, v.position.z + Math.sin(v.yaw) * 2.4);
    this.player.velocity.set(0, 0, 0);
    this.player.rig.root.visible = true;
    this.sound.playUI('click');
  }

  getContextualInteraction() {
    if (this.player.currentVehicle) {
      const gar = POIS.find((p) => p.id === 'cyber_garage');
      if (gar && dist2D(this.player.position.x, this.player.position.z, gar.doorX, gar.doorZ) < 12) {
        return { text: '[E] Personalizar Carro na Cyber-Garage • [F] Sair', action: () => this.ui.openEstablishmentService(gar) };
      }
      return null;
    }

    if (this.city.activeInterior) {
      if (this.player.position.distanceTo(this.city.interiorExitPos) < 2.8) {
        return { text: '[E] Sair para Shibuya Nexus', action: () => this.city.exitInterior(this.player) };
      }
      if (this.player.position.distanceTo(this.city.interiorServicePos) < 3.0) {
        const poi = this.city.activeInterior;
        return { text: `[E] Usar Serviços — ${poi.name}`, action: () => this.ui.openEstablishmentService(poi) };
      }
      return null;
    }

    for (const poi of POIS) {
      if (dist2D(this.player.position.x, this.player.position.z, poi.doorX, poi.doorZ) < 4.0) {
        return {
          text: poi.hasInterior ? `[E] Entrar em ${poi.name}` : `[E] ${poi.name}`,
          action: () => {
            if (poi.hasInterior) {
              this.city.enterInterior(poi, this.player);
              this.ui.toast(`Entrou em ${poi.name}. Aproxime-se do balcão e aperte E!`, 'cyan');
            } else this.ui.openEstablishmentService(poi);
          },
        };
      }
    }

    const npc = this.trafficNpcs.findNearestNpc(this.player.position.x, this.player.position.z, 3.2);
    if (npc) {
      return {
        text: `[E] Falar com ${npc.name}`,
        action: () => {
          const line = npc.dialog[Math.floor(Math.random() * npc.dialog.length)];
          this.ui.showDialog(npc.name, line);
          this.sound.playUI('click');
        },
      };
    }

    const veh = this.trafficNpcs.findNearestVehicle(this.player.position.x, this.player.position.z, 5.0);
    if (veh) return { text: `[F] Dirigir ${veh.spec.name}`, action: () => this.toggleVehicle() };
    return null;
  }

  _bindInputs() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.sound.init();
      if (this.inMainMenu || this.ui.activeModal) return;
      if (document.pointerLockElement !== this.canvas) this.requestPointerLockSafe();
      if (e.button === 0) { this.mouseDownLeft = true; this._performPlayerAttack(); }
      else if (e.button === 2) this.player.aiming = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.player.aiming = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mousemove', (e) => {
      if (this.inMainMenu || this.ui.activeModal) return;
      if (document.pointerLockElement === this.canvas || e.buttons === 2) {
        this.player.handleMouseMove(e.movementX, e.movementY);
      }
    });

    window.addEventListener('keydown', (e) => {
      this.sound.init();
      if (['Tab', 'Space'].includes(e.code) && !this.inMainMenu && document.activeElement?.tagName !== 'INPUT') e.preventDefault();
      this.keys[e.code] = true;
      if (this.inMainMenu) return;

      if (e.code === 'Escape') {
        if (this.ui.activeModal) {
          if (this.ui.activeModal === 'custom-modal') this.exitCustomizationCamera(false);
          this.ui.closeModals();
        } else this.ui.openPauseMenu();
        return;
      }
      if (e.code === 'KeyM') { this.ui.toggleMap(); return; }
      if (e.code === 'KeyP') { this.ui.togglePhone(); return; }
      if (e.code === 'KeyI') { this.ui.toggleInventory(); return; }
      if (e.code === 'Tab') { this.ui.toggleWeaponWheel(); return; }
      if (this.ui.activeModal) return;

      if (e.code === 'Space' && !this.player.currentVehicle) this.player.jump();
      if (e.code === 'AltLeft' || e.code === 'AltRight') this.player.startRoll();
      if (e.code === 'KeyF') this.toggleVehicle();
      if (e.code === 'KeyE') { const c = this.getContextualInteraction(); if (c) c.action(); }
      if (e.code === 'KeyR') this.combat.startReload();
      if (e.code === 'KeyQ' && !this.player.currentVehicle) {
        this.player.inCover = !this.player.inCover;
        this.ui.toast(this.player.inCover ? 'Modo Cobertura ATIVADO' : 'Saiu da cobertura', 'info');
      }
      if (e.code === 'KeyC') this.ui.toast(`Câmera: ${this.player.cycleCamera()}`, 'info');
      if (e.code === 'KeyV') this.player.triggerSpecialAbility((m, t) => this.ui.toast(m, t));
      if (e.code === 'KeyH' && this.player.currentVehicle) this.sound.playHorn(false);
      if (e.code === 'KeyL' && this.player.currentVehicle) {
        this.player.currentVehicle.headlightsOn = !this.player.currentVehicle.headlightsOn;
      }
    });

    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  _performPlayerAttack() {
    this.combat.attack(
      this.camera,
      this.trafficNpcs,
      this.police,
      () => this.police.addCrime(1, (m, t) => this.ui.toast(m, t)),
      (killed) => {
        if (killed.id.startsWith('pol_') || killed.id.startsWith('air_')) {
          this.police.addCrime(1, (m, t) => this.ui.toast(m, t));
        }
      }
    );
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (!this.ready) return;

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += rawDt;
    if (rawDt > 0) this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;

    const timeScale = this.player.slowMoActive && !this.inMainMenu && !this.ui.activeModal ? 0.38 : 1.0;
    const dt = rawDt * timeScale;

    if (this.inCustomization) {
      const p = this.player.position;
      this.player.rig.root.visible = true;
      this.player.rig.root.position.copy(p);
      this.player.rig.root.rotation.y += rawDt * 0.45;
      this.player.rig.animate(rawDt, 'idle', 0);
      this.camera.position.set(p.x - 0.75, p.y + 1.38, p.z + 2.5);
      this.camera.lookAt(p.x - 0.55, p.y + 1.15, p.z);
      this.city.playerRimLight.position.set(p.x - 0.5, p.y + 2.1, p.z + 2.2);
      this.city.playerRimLight.intensity = 5.5;
    } else if (this.inMainMenu) {
      // Sweeping low-altitude cinematic view centered cleanly over open Shibuya Scramble looking toward neon towers, sakura & Tokyo TV Tower!
      const sway = Math.sin(this.elapsed * 0.22);
      this.camera.position.set(sway * 7.5, 9.5 + Math.cos(this.elapsed * 0.3) * 1.8, 22.0 + Math.cos(this.elapsed * 0.18) * 5.0);
      this.camera.lookAt(sway * -4.0, 11.5, -48);
      this.city.update(rawDt, this.camera.position, this.sound, this.elapsed);
      this.trafficNpcs.update(rawDt, this.player, this.city);
    } else if (!this.ui.activeModal) {
      if (this.mouseDownLeft) {
        const eq = this.combat.getEquipped();
        if (eq && !eq.melee && (eq.id === 'smg' || eq.id === 'rifle')) this._performPlayerAttack();
      }
      if (this.player.currentVehicle) {
        this.player.currentVehicle.updatePlayerControl(dt, this.keys, this.player, this.sound, this.city.isNightTime());
      }
      this.player.update(dt, this.keys, this.camera, this.city);
      this.physics.step(dt, this.scene);
      this.city.update(dt, this.player.position, this.sound, this.elapsed);
      this.trafficNpcs.update(dt, this.player, this.city);

      const handleHit = (dmg) => {
        this.player.takeDamage(dmg, (fee) => {
          this.police.setWanted(0);
          this.ui.toast(`Reanimado no Hospital Neo-Tokyo (-N¥ ${fee}).`, 'danger');
          this.missions.failCurrentMission('Ren derrotado', this.getMissionCallbacks());
        });
      };
      this.combat.update(dt, handleHit);
      this.police.update(dt, this.player, this.city, this.combat, handleHit, () => this.ui.toast('Polícia despistada!', 'cyan'));
      this.missions.update(dt, this.player, this.combat, this.police, this.getMissionCallbacks(), this.elapsed);

      const v = this.player.currentVehicle;
      this.sound.updateContinuous(
        Boolean(v),
        v ? Math.min(1, Math.abs(v.speed) / v.spec.maxSpeed) : 0,
        Boolean(v && v.turboActive),
        v ? v.spec.pitchMul : 1,
        this.city.activeInterior ? 0 : this.city.rainIntensity,
        this.police.wantedLevel >= 2 || Boolean(v && v.sirenOn),
        this.elapsed
      );

      this.routeTimer -= rawDt;
      if (this.routeTimer <= 0) { this.routeTimer = 0.5; this.mapRenderer.updateRoute(this.player.position); }
      this.passiveIncomeTimer -= rawDt;
      if (this.passiveIncomeTimer <= 0) {
        this.passiveIncomeTimer = 60;
        const inc = Array.from(this.player.ownedProperties).reduce((a, id) => {
          const pr = PROPERTIES_CATALOG.find((x) => x.id === id);
          return a + (pr ? pr.incomePerMin : 0);
        }, 0);
        if (inc > 0) this.player.addMoney(inc, 'Renda de Imóveis');
      }
      this.autoSaveTimer -= rawDt;
      if (this.autoSaveTimer <= 0) { this.autoSaveTimer = 60; this.autoSave(); }

      this.mapRenderer.renderMinimap(this);
      const ctx = this.getContextualInteraction();
      this.ui.updateHUD(this.fps, ctx ? ctx.text : null);
    }

    if (this.useBloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__NEO_TOKYO_GAME__ = new NeoTokyoAAA();
});
