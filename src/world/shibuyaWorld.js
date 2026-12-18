// AAA PBR Reconstruction of SHIBUYA NEXUS using Real 3D GLB/glTF Architecture, Photoscanned Street Furniture & HDRI IBL
import * as THREE from 'three';
import { BLOCK_SIZE, ROAD_WIDTH, HALF_ROAD, POIS, getDistrictAt } from './districts.js';
import { lerp, clamp } from '../utils/prng.js';

export const WEATHERS = ['Chuva', 'Noite Limpa', 'Tempestade', 'Neblina', 'Céu Nublado'];

export class ShibuyaWorld {
  constructor(scene, physics, assets) {
    this.scene = scene;
    this.physics = physics;
    this.assets = assets;

    // Cinematic Night Dusk Start (21:30) with wet reflections & neon bounce!
    this.timeOfDay = 21.5;
    this.dayDurationSec = 1800;
    this.weather = 'Chuva';
    this.weatherTimer = 180;
    this.rainIntensity = 0.65;
    this.lightningFlash = 0;

    // Traffic light phase synced with Traffic AI
    this.trafficPhase = 0;
    this.trafficTimer = 0;
    this.trafficLightMats = {
      ns: new THREE.MeshBasicMaterial({ color: 0x00ff88 }),
      ew: new THREE.MeshBasicMaterial({ color: 0xff2244 }),
    };

    // Animated world elements
    this.mixers = [];
    this.monorailTrains = [];
    this.airship = null;
    this.drones = [];
    this.neonPointLights = [];
    this.poiRings = [];

    // Accessible Interiors
    this.activeInterior = null;
    this.interiorGroup = new THREE.Group();
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);
    this.savedExteriorPos = new THREE.Vector3();

    this._initCinematicLighting();
    this._buildWetPBRStreetsAndSidewalks();
    this._buildRealArchitectureBlocks();
    this._populatePhotoscannedStreetDressing();
    this._buildElevatedMonorailAndSkyTraffic();
    this._initWeatherParticles();
    this._initPOIMarkers();
  }

  _initCinematicLighting() {
    // 1. Apply Real Poly Haven Asian Skyline HDRI for Metallic/Wet IBL Reflections + Deep Moody Night Sky!
    const nightHdri = this.assets.hdris.get('night');
    if (nightHdri) {
      this.scene.environment = nightHdri.envMap;
      this.scene.environmentIntensity = 0.75;
    }
    this.scene.background = new THREE.Color('#080d1b');

    // Moody deep Tokyo night fog blending distant skyline naturally
    this.scene.fog = new THREE.FogExp2('#080d1b', 0.0052);

    // 2. Soft cool-to-warm city sky hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight('#5c82c4', '#161124', 0.58);
    this.scene.add(this.hemiLight);

    // 3. Key Moonlight / Rim Directional Light with crisp soft shadows
    this.sunLight = new THREE.DirectionalLight('#9ec2f5', 0.85);
    this.sunLight.position.set(65, 110, 55);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 4. Subtle local character rim light following Ren softly
    this.playerRimLight = new THREE.PointLight('#67e8f9', 1.4, 14, 2.0);
    this.scene.add(this.playerRimLight);
  }

  _buildWetPBRStreetsAndSidewalks() {
    const asphalt = this.assets.pbrSets.get('asphalt') || {};
    const sidewalk = this.assets.pbrSets.get('sidewalk') || {};

    // Clone texture repeats for wide wet avenues
    const roadMap = asphalt.map ? asphalt.map.clone() : null;
    const roadNor = asphalt.normalMap ? asphalt.normalMap.clone() : null;
    const roadArm = asphalt.armMap ? asphalt.armMap.clone() : null;
    [roadMap, roadNor, roadArm].forEach((t) => {
      if (!t) return;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(42, 42);
      t.needsUpdate = true;
    });

    // Real PBR Wet Asphalt with Controlled Clearcoat Reflections (Zero Whiteout Glare!)
    this.wetAsphaltMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#202530'),
      map: roadMap,
      normalMap: roadNor,
      normalScale: new THREE.Vector2(0.9, 0.9),
      aoMap: roadArm,
      roughnessMap: roadArm,
      metalnessMap: roadArm,
      roughness: 0.48,
      metalness: 0.08,
      clearcoat: 0.62,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.92,
    });

    const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), this.wetAsphaltMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = 0;
    groundPlane.receiveShadow = true;
    this.scene.add(groundPlane);

    // Crisp High-Res Japanese Road Markings & Shibuya Scramble Crosswalk Decals
    const markingsTex = this._createShibuyaMarkingsTexture();
    const markingsMat = new THREE.MeshStandardMaterial({
      map: markingsTex,
      transparent: true,
      roughness: 0.32,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    // Place crisp Japanese crosswalk intersections at the 3x3 avenue grid (-64, 0, +64)
    const intCoords = [-64, 0, 64];
    for (const ix of intCoords) {
      for (const iz of intCoords) {
        const cross = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH), markingsMat);
        cross.rotation.x = -Math.PI / 2;
        cross.position.set(ix, 0.015, iz);
        cross.receiveShadow = true;
        this.scene.add(cross);
      }
    }

    // Crisp straight Japanese yellow double-lines & white lane dashes along every avenue segment
    const laneTex = this._createLaneMarkingsTexture();
    const laneMat = new THREE.MeshStandardMaterial({
      map: laneTex,
      transparent: true,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const segLen = BLOCK_SIZE - ROAD_WIDTH;
    for (const axisVal of [-64, 0, 64]) {
      for (const mid of [-96, -32, 32, 96]) {
        const ns = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, segLen), laneMat);
        ns.rotation.x = -Math.PI / 2;
        ns.position.set(axisVal, 0.014, mid);
        ns.receiveShadow = true;
        this.scene.add(ns);

        const ew = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, segLen), laneMat);
        ew.rotation.x = -Math.PI / 2;
        ew.rotation.z = Math.PI / 2;
        ew.position.set(mid, 0.014, axisVal);
        ew.receiveShadow = true;
        this.scene.add(ew);
      }
    }

    // Raised PBR Concrete Paver Sidewalk Platforms for every city block (4x4 grid of blocks)
    const swMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6b7280'),
      map: sidewalk.map || null,
      normalMap: sidewalk.normalMap || null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: sidewalk.armMap || null,
      roughnessMap: sidewalk.armMap || null,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 1.1,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.7,
      metalness: 0.1,
    });
    const tactileMat = new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.55,
      metalness: 0.05,
    });

    const blockCenters = [-96, -32, 32, 96];
    const padSize = BLOCK_SIZE - ROAD_WIDTH; // 46m x 46m
    for (const bx of blockCenters) {
      for (const bz of blockCenters) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(padSize, 0.22, padSize), swMat);
        pad.position.set(bx, 0.11, bz);
        pad.receiveShadow = true;
        this.scene.add(pad);

        // Beveled granite curb edge & Japanese yellow tenji tactile paving strips near crosswalk corners
        const edge = new THREE.Mesh(new THREE.BoxGeometry(padSize + 0.3, 0.18, padSize + 0.3), curbMat);
        edge.position.set(bx, 0.09, bz);
        edge.receiveShadow = true;
        this.scene.add(edge);

        const tStripN = new THREE.Mesh(new THREE.BoxGeometry(padSize - 4, 0.02, 0.45), tactileMat);
        tStripN.position.set(bx, 0.225, bz - padSize * 0.5 + 1.15);
        this.scene.add(tStripN);
        const tStripS = tStripN.clone();
        tStripS.position.z = bz + padSize * 0.5 - 1.15;
        this.scene.add(tStripS);
      }
    }
  }

  _createShibuyaMarkingsTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 1024, 1024);

    // Classic Shibuya Scramble Zebra Crosswalks on all 4 sides + subtle diagonal scramble stripes!
    ctx.fillStyle = 'rgba(232, 238, 248, 0.85)';
    for (let i = 110; i < 914; i += 64) {
      ctx.fillRect(i, 24, 34, 118);
      ctx.fillRect(i, 882, 34, 118);
      ctx.fillRect(24, i, 118, 34);
      ctx.fillRect(882, i, 118, 34);
    }

    // Diagonal Shibuya Scramble Crosswalk stripes across the intersection center!
    ctx.save();
    ctx.translate(512, 512);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.48)';
    for (let x = -300; x <= 300; x += 58) {
      ctx.fillRect(x, -46, 28, 92);
    }
    ctx.restore();

    // Stop lines
    ctx.fillStyle = 'rgba(240, 244, 250, 0.78)';
    ctx.fillRect(100, 160, 380, 14);
    ctx.fillRect(544, 850, 380, 14);
    ctx.fillRect(160, 544, 14, 380);
    ctx.fillRect(850, 100, 14, 380);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  _createLaneMarkingsTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);

    // White edge lines
    ctx.fillStyle = 'rgba(235, 242, 252, 0.75)';
    ctx.fillRect(22, 0, 10, 512);
    ctx.fillRect(480, 0, 10, 512);

    // Double Japanese amber/yellow center divider
    ctx.fillStyle = 'rgba(245, 180, 40, 0.85)';
    ctx.fillRect(248, 0, 6, 512);
    ctx.fillRect(258, 0, 6, 512);

    // Dashed lane dividers
    ctx.fillStyle = 'rgba(230, 238, 250, 0.62)';
    for (let y = 20; y < 512; y += 84) {
      ctx.fillRect(134, y, 7, 42);
      ctx.fillRect(371, y, 7, 42);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  _buildRealArchitectureBlocks() {
    // 1. HERO JAPANESE MULTI-STORY ARCHITECTURE (LittlestTokyo.glb) anchoring ALL 4 corners of Shibuya Scramble!
    const japaneseCorners = [
      { x: 32, z: -32, rot: -Math.PI * 0.25, animate: true, id: 'arch_hero_ne', neonSide: 'west', accent: '#00e5ff' },
      { x: -32, z: -32, rot: Math.PI * 0.75, animate: false, id: 'arch_hero_nw', neonSide: 'east', accent: '#ff2a85' },
      { x: -32, z: 32, rot: Math.PI * 1.25, animate: false, id: 'arch_hero_sw', neonSide: 'east', accent: '#d946ef' },
      { x: 32, z: 32, rot: Math.PI * 0.25, animate: false, id: 'arch_hero_se', neonSide: 'west', accent: '#38bdf8' },
    ];
    japaneseCorners.forEach((jc, idx) => {
      const hero = this.assets.cloneModel('littlest_tokyo');
      if (!hero) return;
      hero.root.position.set(jc.x, 0.22, jc.z);
      hero.root.rotation.y = jc.rot;
      hero.root.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if ('envMapIntensity' in m) m.envMapIntensity = 1.1;
            if (m.name && /light|glow|neon|window|lamp/i.test(m.name)) {
              m.emissive = new THREE.Color('#ffaa55');
              m.emissiveIntensity = 1.05;
            }
          });
        }
      });
      this.scene.add(hero.root);
      if (jc.animate && hero.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(hero.root);
        mixer.clipAction(hero.animations[0]).play();
        this.mixers.push(mixer);
      }
      this.physics.addStaticBox(jc.id, jc.x, 10, jc.z, 24, 20, 24, 'building');
      this._mountNeonSignageOnBlock(jc, idx);
    });

    // 2. OUTER HORIZON SKYSCRAPER CLUSTERS (VirtualCity.glb with UNIFORM proportional scaling — zero distortion!)
    const cityBlocks = [
      { x: -32, z: -96, rot: Math.PI, accent: '#d946ef', neonSide: 'south' },
      { x: 32, z: -96, rot: -Math.PI / 2, accent: '#00f5d4', neonSide: 'south' },
      { x: 96, z: -32, rot: Math.PI / 2, accent: '#38bdf8', neonSide: 'west' },
      { x: 96, z: 32, rot: 0, accent: '#6366f1', neonSide: 'west' },
      { x: -96, z: 32, rot: Math.PI, accent: '#ef4444', neonSide: 'east' },
      { x: -96, z: -32, rot: -Math.PI / 2, accent: '#ff5e1a', neonSide: 'east' },
    ];

    cityBlocks.forEach((b, idx) => {
      const vc = this.assets.cloneModel('virtual_city');
      if (!vc) return;

      // Uniform proportional scaling so buildings keep realistic architectural aspect ratios!
      const footprint = Math.max(vc.size.x, vc.size.z) || 1;
      const uniformScale = 44.0 / footprint;
      vc.root.scale.setScalar(uniformScale);
      vc.root.position.set(b.x, 0.22, b.z);
      vc.root.rotation.y = b.rot;

      let meshIdx = 0;
      vc.root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.castShadow = false;
        meshIdx++;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const clonedMats = mats.map((orig) => {
          const m = orig.clone();
          if ('envMapIntensity' in m) m.envMapIntensity = 1.15;
          if ('roughness' in m) m.roughness = clamp((m.roughness ?? 0.6) * 0.85, 0.25, 0.85);
          const mn = (m.name || '').toLowerCase();
          if (mn.includes('glass') || mn.includes('window') || meshIdx % 6 === 0) {
            m.emissive = new THREE.Color(meshIdx % 3 === 0 ? b.accent : '#ffdcb0');
            m.emissiveIntensity = meshIdx % 3 === 0 ? 0.55 : 0.35;
          } else if (m.color) {
            m.color.multiplyScalar(0.5);
          }
          return m;
        });
        obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
      });

      this.scene.add(vc.root);
      this.physics.addStaticBox(`arch_block_${idx}`, b.x, 16, b.z, 34, 32, 34, 'building');
      this._mountNeonSignageOnBlock(b, idx + 4);
    });
  }

  _mountNeonSignageOnBlock(b, idx) {
    if (this.assets.neonBillboards.length === 0) return;
    const bb = this.assets.neonBillboards[idx % this.assets.neonBillboards.length];
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#181e2c',
      metalness: 0.85,
      roughness: 0.28,
    });

    const signGroup = new THREE.Group();
    const w = 10.5;
    const h = 5.25;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h + 0.4, 0.35), frameMat);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bb.material);
    screen.position.z = 0.2;
    signGroup.add(backing, screen);

    let sx = b.x, sz = b.z, sy = 9.2 + (idx % 3) * 3.0, rotY = 0;
    if (b.neonSide === 'east') { sx = b.x + 18.2; rotY = Math.PI / 2; }
    else if (b.neonSide === 'west') { sx = b.x - 18.2; rotY = -Math.PI / 2; }
    else if (b.neonSide === 'south') { sz = b.z + 18.2; rotY = 0; }
    else { sz = b.z - 18.2; rotY = Math.PI; }

    signGroup.position.set(sx, sy, sz);
    signGroup.rotation.y = rotY;
    this.scene.add(signGroup);
  }

  _populatePhotoscannedStreetDressing() {
    const place = (key, x, y, z, rotY = 0, scale = 1, collider = null) => {
      const m = this.assets.cloneModel(key);
      if (!m) return null;
      m.root.position.set(x, y, z);
      m.root.rotation.y = rotY;
      if (scale !== 1) m.root.scale.setScalar(scale);
      this.scene.add(m.root);
      if (collider) {
        this.physics.addStaticBox(
          `prop_${key}_${Math.round(x)}_${Math.round(z)}`,
          x,
          y + collider[1] * 0.5,
          z,
          collider[0],
          collider[1],
          collider[2],
          'prop'
        );
      }
      return m.root;
    };

    // 1. Photoscanned Street Lamps lining all central Shibuya Nexus avenues
    const lampSpots = [
      [-10.5, -14, Math.PI / 2], [10.5, -14, -Math.PI / 2],
      [-10.5, 14, Math.PI / 2], [10.5, 14, -Math.PI / 2],
      [-10.5, -46, Math.PI / 2], [10.5, -46, -Math.PI / 2],
      [-10.5, 46, Math.PI / 2], [10.5, 46, -Math.PI / 2],
      [-46, -10.5, 0], [46, -10.5, 0],
      [-46, 10.5, Math.PI], [46, 10.5, Math.PI],
      [-14, -10.5, 0], [14, -10.5, 0],
      [-14, 10.5, Math.PI], [14, 10.5, Math.PI],
    ];
    lampSpots.forEach(([x, z, rot], i) => {
      place(i % 2 === 0 ? 'street_lamp_1' : 'street_lamp_2', x, 0.22, z, rot, 1.0);
    });

    // Tasteful colored neon & warm street bounce pools at the 4 corners of Shibuya Scramble!
    [[-12, -12, '#ff8c42'], [12, -12, '#00d4ff'], [-12, 12, '#ff2a85'], [12, 12, '#6366f1']].forEach(([lx, lz, col]) => {
      const pt = new THREE.PointLight(col, 4.8, 24, 1.9);
      pt.position.set(lx, 5.2, lz);
      this.scene.add(pt);
      this.neonPointLights.push(pt);
    });

    // 2. Authentic Japanese Overhead Utility Poles along side streets
    [[-48, -22, 0], [48, 22, Math.PI]].forEach(([x, z, r]) => {
      place('elec_pole', x, 0.22, z, r, 1.0);
    });

    // 3. Illuminated Glass-Door Japanese Beverage Vending Machines (CommercialRefrigerator.glb!)
    const vendingSpots = [
      [-13.5, 22, Math.PI / 2],
      [13.5, -24, -Math.PI / 2],
    ];
    vendingSpots.forEach(([x, z, r]) => {
      place('vending', x, 0.22, z, r, 1.0, [1.1, 2.1, 0.9]);
    });

    // 4. Photoscanned Urban Greenery in Concrete Planters (keeping Yuki's plaza at 13.5,-13.5 wide open!)
    const treeSpots = [
      [19.5, -12.0], [44, -15.5], [12.0, -28],
      [-15.5, 34], [15.5, 34], [-34, -15.5],
    ];
    treeSpots.forEach(([x, z]) => {
      place('planter', x, 0.22, z, 0, 1.15);
      place('tree', x, 0.72, z, Math.random() * Math.PI * 2, 0.9);
    });
    [[-12.5, 17.5], [18.5, -18.5], [-13.5, -16], [13.5, 16]].forEach(([x, z]) => {
      place('plant', x, 0.22, z, Math.random() * Math.PI * 2, 1.0);
    });

    // 5. Real Photoscanned Street Benches, Trash Cans, Utility Boxes, Fire Hydrants, Barriers, Manholes, Crates & Lanterns
    [
      [18.5, -24, -Math.PI / 2], [23, -13.5, 0], [-14.5, 28, Math.PI / 2],
    ].forEach(([x, z, r]) => place('bench', x, 0.22, z, r, 1.0, [1.8, 0.9, 0.8]));

    [
      [-12.5, 19.5, 0], [12.5, -21, 0], [12.5, 19, 0], [-12.5, -22, 0],
    ].forEach(([x, z, r]) => place('trash_can', x, 0.22, z, r, 1.0));

    [
      [-15, 20.5, 0.4], [-15.8, 21.1, 1.2], [15.2, 22, 0.9],
    ].forEach(([x, z, r]) => place('trashbag', x, 0.22, z, r, 1.0));

    [
      [-13.8, -14, Math.PI / 2], [13.8, 14, -Math.PI / 2],
    ].forEach(([x, z, r]) => place('utility_box', x, 0.22, z, r, 1.0, [1.0, 1.5, 0.8]));

    [
      [-10.2, 11.2, 0], [10.2, -11.2, Math.PI],
    ].forEach(([x, z, r]) => place('hydrant', x, 0.22, z, r, 1.0));

    [
      [-11.2, -28, Math.PI / 2], [42, 11.2, 0],
    ].forEach(([x, z, r]) => place('barrier', x, 0.22, z, r, 1.0, [2.2, 0.95, 0.7]));

    // Cast-iron manhole covers flush with the wet asphalt!
    [[3.5, 16], [-3.5, -18], [18, -3.5], [-22, 3.5], [3.5, -42], [-3.5, 42]].forEach(([x, z]) => {
      place('manhole', x, 0.015, z, 0, 1.15);
    });

    // Storefront crates, pipes, lanterns & security cameras
    [[-15, 12.5, 0.2], [-15.8, 12.6, 0.5]].forEach(([x, z, r]) => place('crate', x, 0.22, z, r, 1.0));
    [[21, -18, 0.5], [-14.5, -14.5, 0]].forEach(([x, z, r]) => place('lantern', x, 0.22, z, r, 0.9));
    [[-14, 15, Math.PI / 2], [14, -15, -Math.PI / 2], [-14, -15, Math.PI / 2]].forEach(([x, z, r]) => place('sec_cam', x, 4.2, z, r, 1.2));
    [[-14.6, 26, Math.PI / 2], [14.6, 26, -Math.PI / 2]].forEach(([x, z, r]) => place('pipes', x, 0.22, z, r, 1.0));
    [[-14.2, 15, Math.PI / 2], [14.2, 18, -Math.PI / 2], [-14.2, -18, Math.PI / 2]].forEach(([x, z, r]) => place('fluor_light', x, 3.6, z, r, 1.0));

    // Live Traffic Lights at Shibuya Scramble Corners (synced with AI traffic!)
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.75, roughness: 0.3 });
    const corners = [
      [HALF_ROAD + 1.2, HALF_ROAD + 1.2],
      [-HALF_ROAD - 1.2, -HALF_ROAD - 1.2],
      [HALF_ROAD + 1.2, -64 + HALF_ROAD + 1.2],
      [HALF_ROAD + 1.2, 64 + HALF_ROAD + 1.2],
    ];
    corners.forEach(([cx, cz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 10), poleMat);
      post.position.set(cx, 3.1, cz);
      this.scene.add(post);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.18), poleMat);
      arm.position.set(cx - Math.sign(cx) * 1.6, 5.9, cz);
      this.scene.add(arm);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.42), poleMat);
      housing.position.set(cx - Math.sign(cx) * 2.8, 5.75, cz);
      this.scene.add(housing);
      const bulbNS = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.trafficLightMats.ns);
      bulbNS.position.set(cx - Math.sign(cx) * 2.8, 5.75, cz + 0.22);
      const bulbEW = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.trafficLightMats.ew);
      bulbEW.position.set(cx - Math.sign(cx) * 2.8, 5.75, cz - 0.22);
      this.scene.add(bulbNS, bulbEW);
    });
  }

  _buildElevatedMonorailAndSkyTraffic() {
    const metalSet = this.assets.pbrSets.get('metal') || {};
    const beamMat = new THREE.MeshStandardMaterial({
      color: '#252d3d',
      map: metalSet.map || null,
      normalMap: metalSet.normalMap || null,
      roughness: 0.45,
      metalness: 0.72,
    });
    const neonRail = new THREE.MeshBasicMaterial({ color: '#00e5ff' });

    // Elevated cyber-monorail viaduct spanning East-West above z = -64 at y = 15.5m
    const viaduct = new THREE.Mesh(new THREE.BoxGeometry(280, 1.3, 4.4), beamMat);
    viaduct.position.set(0, 15.5, -64);
    this.scene.add(viaduct);
    const railStrip = new THREE.Mesh(new THREE.BoxGeometry(280, 0.18, 4.55), neonRail);
    railStrip.position.set(0, 16.25, -64);
    this.scene.add(railStrip);

    // Support pillars along viaduct
    for (let x = -120; x <= 120; x += 48) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 15.5, 12), beamMat);
      p.position.set(x, 7.75, -64);
      this.scene.add(p);
    }

    // Real 3D Futuristic Train GLB gliding across the viaduct!
    const trainModel = this.assets.cloneModel('train');
    if (trainModel) {
      trainModel.root.position.set(-110, 16.2, -64);
      trainModel.root.rotation.y = Math.PI / 2;
      this.scene.add(trainModel.root);
      this.monorailTrains.push({ mesh: trainModel.root, x: -110, speed: 28 });
    }

    // Real 3D Futuristic Airship (Aero_Airship_01.glb) slowly cruising high over Shibuya Nexus!
    const ship = this.assets.cloneModel('airship');
    if (ship) {
      ship.root.position.set(20, 48, -20);
      this.scene.add(ship.root);
      this.airship = { mesh: ship.root, angle: 0 };
    }

    // Patrolling Cyber Security Drones built from DamagedHelmet.glb PBR sci-fi chassis!
    for (let i = 0; i < 6; i++) {
      const dr = this.assets.cloneModel('helmet_drone');
      if (!dr) continue;
      const g = new THREE.Group();
      g.add(dr.root);
      const col = i % 2 === 0 ? '#00e5ff' : '#ff2a85';
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 10, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.055,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      cone.position.y = -5.0;
      g.add(cone);
      this.scene.add(g);
      this.drones.push({
        mesh: g,
        angle: (i / 6) * Math.PI * 2,
        radius: 26 + (i % 3) * 20,
        alt: 13.5 + (i % 3) * 4.5,
        speed: (0.14 + (i % 2) * 0.06) * (i % 2 === 0 ? 1 : -1),
      });
    }
  }

  _initWeatherParticles() {
    // Sleek cinematic diagonal anime/cyberpunk rain streaks
    const rainCount = 950;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 85;
      const y = Math.random() * 40;
      const z = (Math.random() - 0.5) * 85;
      rainPos[i * 6] = x;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 2] = z;
      rainPos[i * 6 + 3] = x + 0.12;
      rainPos[i * 6 + 4] = y - 1.25;
      rainPos[i * 6 + 5] = z + 0.1;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.rainSystem = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainSystem.frustumCulled = false;
    this.scene.add(this.rainSystem);

    // Subtle atmospheric blossom petals & street mist particles
    const petalCount = 160;
    const petalPos = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = (Math.random() - 0.5) * 80;
      petalPos[i * 3 + 1] = 1 + Math.random() * 18;
      petalPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    const petalMat = new THREE.PointsMaterial({
      map: this.assets.petalTexture,
      size: 0.28,
      transparent: true,
      opacity: 0.75,
      alphaTest: 0.15,
      depthWrite: false,
    });
    this.petalSystem = new THREE.Points(petalGeo, petalMat);
    this.petalSystem.frustumCulled = false;
    this.scene.add(this.petalSystem);
  }

  _initPOIMarkers() {
    for (const poi of POIS) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.25, 28),
        new THREE.MeshBasicMaterial({
          color: poi.color,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      g.add(ring);

      g.position.set(poi.doorX, 0, poi.doorZ);
      this.scene.add(g);
      this.poiRings.push({ poi, group: g, ring });
    }
  }

  enterInterior(poi, player) {
    if (this.activeInterior) return;
    this.activeInterior = poi;
    this.savedExteriorPos.copy(player.position);
    this._clearInterior();

    const ox = 5000, oz = 5000, w = 16, d = 14, h = 4.6;
    const accent = poi.color || '#00e5ff';
    const concrete = this.assets.pbrSets.get('concrete') || {};
    const metal = this.assets.pbrSets.get('metal') || {};

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#1e2433',
      map: metal.map || null,
      normalMap: metal.normalMap || null,
      roughness: 0.28,
      metalness: 0.45,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#333d4f',
      map: concrete.map || null,
      normalMap: concrete.normalMap || null,
      roughness: 0.65,
      metalness: 0.15,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ox, 0, oz);
    floor.receiveShadow = true;
    this.interiorGroup.add(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), wallMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(ox, h, oz);
    this.interiorGroup.add(ceil);

    [
      [ox, h / 2, oz - d / 2, w, h, 0.5],
      [ox, h / 2, oz + d / 2, w, h, 0.5],
      [ox - w / 2, h / 2, oz, 0.5, h, d],
      [ox + w / 2, h / 2, oz, 0.5, h, d],
    ].forEach(([wx, wy, wz, sx, sy, sz], i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wallMat);
      m.position.set(wx, wy, wz);
      this.interiorGroup.add(m);
      this.physics.addStaticBox(`int_wall_${i}`, wx, wy, wz, sx, sy, sz, 'interior');
    });

    // Real 3D interior props!
    const vm = this.assets.cloneModel('vending');
    if (vm) { vm.root.position.set(ox - 5.5, 0, oz - 4.8); this.interiorGroup.add(vm.root); }
    const kat = this.assets.cloneModel('katana');
    if (kat) { kat.root.position.set(ox + 4.8, 0.9, oz - 5.2); this.interiorGroup.add(kat.root); }
    const bench = this.assets.cloneModel('bench');
    if (bench) { bench.root.position.set(ox + 5.2, 0, oz + 1.5); bench.root.rotation.y = -Math.PI / 2; this.interiorGroup.add(bench.root); }
    const fl = this.assets.cloneModel('fluor_light');
    if (fl) { fl.root.position.set(ox, h - 0.2, oz); this.interiorGroup.add(fl.root); }

    const roomLight = new THREE.PointLight(accent, 14, 24, 1.5);
    roomLight.position.set(ox, 3.8, oz - 1);
    this.interiorGroup.add(roomLight);
    const fill = new THREE.PointLight('#f8fafc', 8, 22, 1.6);
    fill.position.set(ox, 3.8, oz + 3.5);
    this.interiorGroup.add(fill);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 1.05, 1.2),
      new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.25 })
    );
    counter.position.set(ox, 0.525, oz - 4.2);
    this.interiorGroup.add(counter);
    this.physics.addStaticBox('int_counter', ox, 0.525, oz - 4.2, 5.2, 1.05, 1.2, 'interior');

    const exitDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 3.0, 0.2),
      new THREE.MeshBasicMaterial({ color: '#00e5ff', transparent: true, opacity: 0.55 })
    );
    exitDoor.position.set(ox, 1.5, oz + d / 2 - 0.35);
    this.interiorGroup.add(exitDoor);

    const serviceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide })
    );
    serviceRing.rotation.x = -Math.PI / 2;
    serviceRing.position.set(ox, 0.04, oz - 2.0);
    this.interiorGroup.add(serviceRing);

    this.interiorExitPos = new THREE.Vector3(ox, 0, oz + d / 2 - 1.4);
    this.interiorServicePos = new THREE.Vector3(ox, 0, oz - 2.0);
    this.interiorGroup.visible = true;
    player.position.set(ox, 0.05, oz + 3.6);
    player.velocity.set(0, 0, 0);
  }

  exitInterior(player) {
    if (!this.activeInterior) return;
    this._clearInterior();
    this.interiorGroup.visible = false;
    player.position.copy(this.savedExteriorPos);
    player.velocity.set(0, 0, 0);
    this.activeInterior = null;
  }

  _clearInterior() {
    while (this.interiorGroup.children.length > 0) this.interiorGroup.remove(this.interiorGroup.children[0]);
    for (let i = 0; i < 4; i++) this.physics.removeStaticBox(`int_wall_${i}`);
    this.physics.removeStaticBox('int_counter');
  }

  setQuality(level) {
    this.sunLight.castShadow = level !== 'BAIXO';
    if (level === 'ALTO') {
      this.sunLight.shadow.mapSize.set(2048, 2048);
    } else if (level === 'MÉDIO') {
      this.sunLight.shadow.mapSize.set(1024, 1024);
    }
  }

  isNightTime() {
    return this.timeOfDay < 6.5 || this.timeOfDay >= 18.0;
  }

  setWeather(w) {
    if (WEATHERS.includes(w)) {
      this.weather = w;
      this.weatherTimer = 180;
    }
  }

  update(dt, playerPos, sound, timeSec) {
    this.timeOfDay = (this.timeOfDay + (dt / this.dayDurationSec) * 24) % 24;

    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 150 + Math.random() * 120;
      this.weather = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
    }

    const targetRain = this.weather === 'Tempestade' ? 1.0 : this.weather === 'Chuva' ? 0.65 : 0.0;
    this.rainIntensity = lerp(this.rainIntensity, targetRain, dt * 1.2);

    if (this.weather === 'Tempestade' && Math.random() < dt * 0.08) {
      this.lightningFlash = 1.0;
      if (sound) sound.playThunder();
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);

    // Dynamic Wet Road Clearcoat Glossiness based on rain (controlled so reflections stay crisp without glare!)
    if (this.wetAsphaltMat) {
      this.wetAsphaltMat.clearcoat = lerp(0.25, 0.65, this.rainIntensity);
      this.wetAsphaltMat.clearcoatRoughness = lerp(0.42, 0.22, this.rainIntensity);
    }

    // HDRI Environment IBL adaptation (deep moody Tokyo night sky at night, warm dusk HDRI during evening/day!)
    const night = this.isNightTime();
    const desiredHdriKey = night ? 'night' : 'evening';
    if (this._currentHdriKey !== desiredHdriKey) {
      const h = this.assets.hdris.get(desiredHdriKey);
      if (h) {
        this.scene.environment = h.envMap;
        this.scene.background = night ? new THREE.Color('#080d1b') : h.equirect;
        this._currentHdriKey = desiredHdriKey;
      }
    }

    this.scene.environmentIntensity = night ? 0.72 : 1.05;
    this.sunLight.intensity = (night ? 0.82 : 1.85) + this.lightningFlash * 2.0;
    this.hemiLight.intensity = night ? 0.56 : 1.05;
    this.scene.fog.density = this.weather === 'Neblina' ? 0.0085 : 0.0044;

    // Keep shadow camera & rim light centered smoothly around player
    this.sunLight.position.set(playerPos.x + 55, 95, playerPos.z + 45);
    this.sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    this.playerRimLight.position.set(playerPos.x + 2.2, playerPos.y + 3.2, playerPos.z + 2.4);

    // Update built-in GLB animations (LittlestTokyo animated tram & details!)
    for (const m of this.mixers) m.update(dt);

    // Traffic lights cycle
    this.trafficTimer += dt;
    const dur = this.trafficPhase % 2 === 0 ? 10 : 2;
    if (this.trafficTimer >= dur) {
      this.trafficTimer = 0;
      this.trafficPhase = (this.trafficPhase + 1) % 4;
      if (this.trafficPhase === 0) {
        this.trafficLightMats.ns.color.setHex(0x00ff88);
        this.trafficLightMats.ew.color.setHex(0xff2244);
      } else if (this.trafficPhase === 1) {
        this.trafficLightMats.ns.color.setHex(0xffd000);
        this.trafficLightMats.ew.color.setHex(0xff2244);
      } else if (this.trafficPhase === 2) {
        this.trafficLightMats.ns.color.setHex(0xff2244);
        this.trafficLightMats.ew.color.setHex(0x00ff88);
      } else {
        this.trafficLightMats.ns.color.setHex(0xff2244);
        this.trafficLightMats.ew.color.setHex(0xffd000);
      }
    }

    // Animate Elevated Monorail Train
    for (const tr of this.monorailTrains) {
      tr.x += tr.speed * dt;
      if (tr.x > 135) tr.x = -135;
      tr.mesh.position.x = tr.x;
    }

    // Animate Overhead Holographic Airship
    if (this.airship) {
      this.airship.angle += dt * 0.055;
      this.airship.mesh.position.set(
        Math.cos(this.airship.angle) * 62,
        46 + Math.sin(timeSec * 0.6) * 2.2,
        Math.sin(this.airship.angle) * 62
      );
      this.airship.mesh.rotation.y = -this.airship.angle;
    }

    // Animate Patrolling Drones
    for (const dr of this.drones) {
      dr.angle += dr.speed * dt;
      dr.mesh.position.set(
        Math.cos(dr.angle) * dr.radius,
        dr.alt + Math.sin(timeSec * 2 + dr.radius) * 0.9,
        Math.sin(dr.angle) * dr.radius
      );
      dr.mesh.rotation.y = -dr.angle;
    }

    // Pulse POI entrance rings
    for (const pr of this.poiRings) {
      pr.ring.scale.setScalar(1 + Math.sin(timeSec * 3.2) * 0.08);
    }

    // Animate Sleek Rain Streaks
    this.rainSystem.visible = this.rainIntensity > 0.05 && !this.activeInterior;
    if (this.rainSystem.visible) {
      this.rainMat.opacity = this.rainIntensity * 0.36;
      this.rainSystem.position.set(playerPos.x, 0, playerPos.z);
      const pos = this.rainSystem.geometry.attributes.position.array;
      const fall = (30 + this.rainIntensity * 22) * dt;
      for (let i = 0; i < pos.length; i += 6) {
        pos[i + 1] -= fall;
        pos[i + 4] -= fall;
        if (pos[i + 1] < 0.2) {
          const ny = 38 + Math.random() * 4;
          pos[i + 1] = ny;
          pos[i + 4] = ny - 1.25;
        }
      }
      this.rainSystem.geometry.attributes.position.needsUpdate = true;
    }

    // Animate Sakura Petals
    this.petalSystem.visible = !this.activeInterior;
    if (this.petalSystem.visible) {
      this.petalSystem.position.set(playerPos.x, 0, playerPos.z);
      const pPos = this.petalSystem.geometry.attributes.position.array;
      for (let i = 0; i < pPos.length; i += 3) {
        pPos[i] += Math.sin(timeSec + i) * 0.45 * dt;
        pPos[i + 1] -= 1.05 * dt;
        pPos[i + 2] += Math.cos(timeSec * 0.7 + i) * 0.4 * dt;
        if (pPos[i + 1] < 0.2) pPos[i + 1] = 18;
      }
      this.petalSystem.geometry.attributes.position.needsUpdate = true;
    }
  }
}
