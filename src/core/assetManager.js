// Real 3D Asset, HDRI IBL, Instancing & PBR Texture Manager for NEO TOKYO 2099
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export class AssetManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./assets/draco/');

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    this.rgbeLoader = new RGBELoader();
    this.texLoader = new THREE.TextureLoader();

    this.models = new Map();     // key -> { scene, rawScene, animations, size }
    this.hdris = new Map();      // key -> { envMap, equirect }
    this.pbrSets = new Map();    // key -> { map, normalMap, armMap }
    this.neonBillboards = [];
    this.verticalSigns = [];
  }

  async loadAll(onProgress = () => {}) {
    const tasks = [
      // 1. HDRI Environment Maps (Poly Haven CC0)
      { type: 'hdri', key: 'night', url: './assets/hdri/shanghai_bund_1k.hdr', label: 'Iluminação Global HDRI (Noite Asiática)' },
      { type: 'hdri', key: 'evening', url: './assets/hdri/modern_evening_street_1k.hdr', label: 'Iluminação Global HDRI (Entardecer)' },

      // 2. Poly Haven 1K PBR Texture Sets
      { type: 'pbr', key: 'asphalt', base: './assets/textures/asphalt_02', repeat: [1, 1], label: 'Texturas PBR Asfalto Molhado' },
      { type: 'pbr', key: 'sidewalk', base: './assets/textures/concrete_pavers_02', repeat: [4, 4], label: 'Texturas PBR Calçada Japonesa' },
      { type: 'pbr', key: 'concrete', base: './assets/textures/concrete_wall_005', repeat: [2, 2], label: 'Texturas PBR Concreto Arquitetônico' },
      { type: 'pbr', key: 'metal', base: './assets/textures/metal_plate_02', repeat: [2, 2], label: 'Texturas PBR Metal Escovado' },

      // 3. Rigged Mixamo Humanoid Characters
      { type: 'glb', key: 'ren', url: './assets/models/Soldier.glb', targetHeight: 1.80, isCharacter: true, label: 'Personagem 3D Rigado: Ren Kurosaki' },
      { type: 'glb', key: 'yuki', url: './assets/models/Michelle.glb', targetHeight: 1.72, isCharacter: true, label: 'Personagem 3D Rigado: Yuki & Cidadãos' },
      { type: 'glb', key: 'android', url: './assets/models/Xbot.glb', targetHeight: 1.84, isCharacter: true, label: 'Personagem 3D Rigado: Androides & Polícia' },

      // 4. Sculpted Real 3D Vehicles (9 Lean High-Detail GLB Models!)
      { type: 'glb', key: 'car_sport', url: './assets/models/ferrari.glb', targetLength: 4.55, isVehicle: true, label: 'Veículo 3D: Kuroda GT-99' },
      { type: 'glb', key: 'car_cyber', url: './assets/models/vehicles/cyberpunk_sports_car.glb', targetLength: 4.65, isVehicle: true, label: 'Veículo 3D: Shibuya Cyber-GT' },
      { type: 'glb', key: 'moto_cyber', url: './assets/models/vehicles/cyberpunk_motorcycle.glb', targetLength: 2.35, isVehicle: true, label: 'Moto 3D: Akira Cyber-Bike' },
      { type: 'glb', key: 'car_drift', url: './assets/models/vehicles/drift_sedan.glb', targetLength: 4.60, isVehicle: true, label: 'Veículo 3D: Kuroda Drift-R' },
      { type: 'glb', key: 'car_police', url: './assets/models/vehicles/police_car.glb', targetLength: 4.80, isVehicle: true, label: 'Viatura 3D: NPD Interceptor' },
      { type: 'glb', key: 'car_taxi', url: './assets/models/vehicles/tokyo_taxi.glb', targetLength: 4.65, isVehicle: true, label: 'Veículo 3D: Neo-Cab Shibuya' },
      { type: 'glb', key: 'car_flying', url: './assets/models/vehicles/flying_car.glb', targetLength: 4.90, isVehicle: true, label: 'Veículo Aéreo: Aero-Spinner 2099' },
      { type: 'glb', key: 'car_bus', url: './assets/models/vehicles/city_bus.glb', targetLength: 9.80, isVehicle: true, label: 'Veículo 3D: Ônibus Urbano' },
      { type: 'glb', key: 'car_van', url: './assets/models/vehicles/delivery_van.glb', targetLength: 5.20, isVehicle: true, label: 'Veículo 3D: Van de Entregas' },
      { type: 'glb', key: 'train', url: './assets/models/Train_01_Art.glb', targetLength: 26, label: 'Trem Elevado Futurista 3D' },
      { type: 'glb', key: 'airship', url: './assets/models/Aero_Airship_01.glb', targetLength: 34, label: 'Dirigível Holográfico 3D' },

      // 5. Real CC0 Japanese & Cyberpunk Architecture (15 distinct PBR buildings!)
      { type: 'glb', key: 'littlest_tokyo', url: './assets/models/LittlestTokyo.glb', targetHeight: 22, isBuilding: true, label: 'Marco Histórico: Galeria Littlest Tokyo' },
      { type: 'glb', key: 'bldg_cyber_tower', url: './assets/models/city/cyberpunk_building.glb', targetHeight: 54, isBuilding: true, label: 'Arquitetura 3D: Torre Cyberpunk' },
      { type: 'glb', key: 'bldg_cyber_block', url: './assets/models/city/cyberpunk_block.glb', targetHeight: 28, isBuilding: true, label: 'Arquitetura 3D: Quarteirão Cyberpunk' },
      { type: 'glb', key: 'bldg_jp_city', url: './assets/models/city/japanese_building.glb', targetHeight: 34, isBuilding: true, label: 'Arquitetura 3D: Edifício Japonês' },
      { type: 'glb', key: 'bldg_jp_apt', url: './assets/models/city/japanese_apartment.glb', targetHeight: 26, isBuilding: true, label: 'Arquitetura 3D: Apartamentos de Shibuya' },
      { type: 'glb', key: 'bldg_ramen', url: './assets/models/city/japanese_ramen_shop.glb', targetHeight: 16, isBuilding: true, label: 'Estabelecimento 3D: Kurosaki Ramen' },
      { type: 'glb', key: 'bldg_konbini', url: './assets/models/city/japanese_konbini.glb', targetHeight: 15, isBuilding: true, label: 'Estabelecimento 3D: Konbini Japonês' },
      { type: 'glb', key: 'bldg_hk_tower', url: './assets/models/city/hk_tower.glb', targetHeight: 62, isBuilding: true, label: 'Arranha-Céu 3D: Torre Residencial Neon' },
      { type: 'glb', key: 'bldg_futuristic', url: './assets/models/city/futuristic_skyscraper.glb', targetHeight: 74, isBuilding: true, label: 'Arranha-Céu 3D: Torre ECHO Futurista' },
      { type: 'glb', key: 'bldg_glass', url: './assets/models/city/glass_skyscraper.glb', targetHeight: 82, isBuilding: true, label: 'Arranha-Céu 3D: Torre de Vidro Skyline' },
      { type: 'glb', key: 'bldg_office', url: './assets/models/city/office_skyscraper.glb', targetHeight: 64, isBuilding: true, label: 'Arranha-Céu 3D: Centro Corporativo' },
      { type: 'glb', key: 'bldg_garage', url: './assets/models/city/auto_garage.glb', targetHeight: 12, isBuilding: true, label: 'Estabelecimento 3D: Oficina Cyber-Garage' },
      { type: 'glb', key: 'bldg_hospital', url: './assets/models/city/hospital_building.glb', targetHeight: 28, isBuilding: true, label: 'Estabelecimento 3D: Hospital Neo-Tokyo' },
      { type: 'glb', key: 'bldg_tv_tower', url: './assets/models/city/tokyo_tv_tower.glb', targetHeight: 138, isBuilding: true, label: 'Marco Skyline: Neo Tokyo TV Tower' },
      { type: 'glb', key: 'torii_gate', url: './assets/models/city/torii_gate.glb', targetHeight: 7.5, label: 'Marco Japonês: Portal Torii' },

      // 6. Lean High-Detail Drones & Photoscanned CC0 Street Furniture (<25K tris each!)
      { type: 'glb', key: 'quad_drone', url: './assets/models/props/quadcopter_drone.glb', targetWidth: 1.35, label: 'Drones Quadricópteros de Patrulha' },
      { type: 'glb', key: 'utility_box', url: './assets/models/ph/utility_box_01/utility_box_01.gltf', targetHeight: 1.55, label: 'Caixas Elétricas Urbanas' },
      { type: 'glb', key: 'manhole', url: './assets/models/ph/water_manhole_cover/water_manhole_cover.gltf', targetWidth: 0.95, label: 'Bueiros de Ferro Fundido' },
      { type: 'glb', key: 'bench', url: './assets/models/ph/modular_street_seating/modular_street_seating.gltf', targetHeight: 0.92, label: 'Bancos de Praça Modernos' },
      { type: 'glb', key: 'trash_can', url: './assets/models/ph/metal_trash_can/metal_trash_can.gltf', targetHeight: 0.95, label: 'Lixeiras Metálicas' },
      { type: 'glb', key: 'planter', url: './assets/models/ph/planter_box_01/planter_box_01.gltf', targetHeight: 0.72, label: 'Floreiras de Concreto' },
      { type: 'glb', key: 'pistol', url: './assets/models/ph/service_pistol/service_pistol.gltf', targetLength: 0.28, label: 'Arma 3D PBR: Pistola' },
      { type: 'glb', key: 'katana', url: './assets/models/ph/katana_stand_01/katana_stand_01.gltf', targetLength: 1.05, label: 'Arma 3D PBR: Katana' },
      { type: 'glb', key: 'fluor_light', url: './assets/models/ph/mounted_fluorescent_lights/mounted_fluorescent_lights.gltf', targetLength: 1.6, label: 'Luminárias de Fachada' },
    ];

    let done = 0;
    const total = tasks.length;
    const batchSize = 6;
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (t) => {
          try {
            if (t.type === 'hdri') await this._loadHDRI(t.key, t.url);
            else if (t.type === 'pbr') await this._loadPBRSet(t.key, t.base, t.repeat);
            else if (t.type === 'glb') await this._loadGLTF(t);
          } catch (err) {
            console.warn(`[AssetManager] Warning loading ${t.key}:`, err);
          } finally {
            done++;
            onProgress(Math.round((done / total) * 100), t.label);
          }
        })
      );
    }

    this._createHighResJapaneseBillboards();
    this._createVerticalJapaneseSigns();
    this.petalTexture = this._createSakuraPetalTexture();
  }

  _loadHDRI(key, url) {
    return new Promise((resolve, reject) => {
      this.rgbeLoader.load(
        url,
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          const envRT = this.pmrem.fromEquirectangular(tex);
          this.hdris.set(key, { envMap: envRT.texture, equirect: tex });
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  async _loadPBRSet(key, base, repeat = [1, 1]) {
    const loadTex = (url, srgb) =>
      new Promise((resolve) => {
        this.texLoader.load(
          url,
          (tex) => {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repeat[0], repeat[1]);
            tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
            resolve(tex);
          },
          undefined,
          () => resolve(null)
        );
      });

    const [map, normalMap, armMap] = await Promise.all([
      loadTex(`${base}/Diffuse.jpg`, true),
      loadTex(`${base}/nor_gl.jpg`, false),
      loadTex(`${base}/arm.jpg`, false),
    ]);
    this.pbrSets.set(key, { map, normalMap, armMap });
  }

  _loadGLTF(task) {
    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        task.url,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);

          const box = new THREE.Box3().setFromObject(root);
          const rawSize = new THREE.Vector3();
          box.getSize(rawSize);

          let scale = 1;
          if (task.targetHeight && rawSize.y > 0.001) {
            scale = task.targetHeight / rawSize.y;
          } else if (task.targetLength) {
            const maxHoriz = Math.max(rawSize.x, rawSize.z);
            if (maxHoriz > 0.001) scale = task.targetLength / maxHoriz;
          } else if (task.targetWidth && rawSize.x > 0.001) {
            scale = task.targetWidth / rawSize.x;
          }

          const wrapper = new THREE.Group();
          wrapper.name = `asset_${task.key}`;
          root.scale.multiplyScalar(scale);
          root.updateMatrixWorld(true);

          const scaledBox = new THREE.Box3().setFromObject(root);
          const center = new THREE.Vector3();
          const finalSize = new THREE.Vector3();
          scaledBox.getCenter(center);
          scaledBox.getSize(finalSize);

          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= scaledBox.min.y;

          // Only hero characters cast real-time PCF shadows (vehicles use crisp contact shadows!)
          const castsShadow = Boolean(task.isCharacter);

          root.traverse((obj) => {
            if (obj.isSkinnedMesh || task.isCharacter) {
              obj.frustumCulled = false;
            }
            if (obj.isMesh) {
              obj.castShadow = castsShadow;
              obj.receiveShadow = !task.isCharacter;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (!m) continue;
                if ('envMapIntensity' in m) {
                  m.envMapIntensity = task.isVehicle ? 1.25 : task.isBuilding ? 0.72 : 0.9;
                }
                // Moody cinematic Tokyo midnight color grading on daytime-albedo building models!
                if (task.isBuilding && task.key !== 'littlest_tokyo' && m.map) {
                  if (m.color) m.color.set('#6d7b9c');
                  if (!m.emissiveMap) {
                    m.emissiveMap = m.map;
                    m.emissive = new THREE.Color('#1d2a48');
                    m.emissiveIntensity = 0.36;
                  }
                  if ('roughness' in m) m.roughness = Math.min(0.82, Math.max(0.35, m.roughness ?? 0.65));
                }
                if ('emissiveIntensity' in m && m.emissiveIntensity > 1.2) {
                  m.emissiveIntensity = 1.1;
                }
                if ('transmission' in m && m.transmission > 0) {
                  m.transmission = 0;
                  m.transparent = true;
                  m.opacity = 0.34;
                  m.roughness = 0.1;
                  m.metalness = 0.15;
                  m.envMapIntensity = 1.3;
                  m.needsUpdate = true;
                }
              }
            }
          });

          wrapper.add(root);
          wrapper.updateMatrixWorld(true);

          this.models.set(task.key, {
            scene: wrapper,
            rawScene: root,
            animations: gltf.animations || [],
            size: finalSize,
          });
          resolve();
        },
        undefined,
        reject
      );
    });
  }

  cloneModel(key) {
    const entry = this.models.get(key);
    if (!entry) return null;
    const cloned = entry.scene.clone(true);
    return { root: cloned, size: entry.size.clone(), animations: entry.animations };
  }

  cloneSkinnedModel(key) {
    const entry = this.models.get(key);
    if (!entry) return null;
    const cloned = SkeletonUtils.clone(entry.scene);
    cloned.traverse((obj) => {
      if (obj.isSkinnedMesh || obj.isMesh) {
        obj.frustumCulled = false;
      }
    });
    return { root: cloned, size: entry.size.clone(), animations: entry.animations };
  }

  // Convert ANY loaded static GLB (1 or multiple sub-meshes) into ultra-fast GPU InstancedMeshes!
  buildInstancedBatch(key, transforms, options = {}) {
    const entry = this.models.get(key);
    if (!entry || transforms.length === 0) return null;

    entry.scene.updateMatrixWorld(true);
    const group = new THREE.Group();
    const dummy = new THREE.Object3D();
    const meshMatrix = new THREE.Matrix4();
    const finalMatrix = new THREE.Matrix4();

    entry.scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const inst = new THREE.InstancedMesh(obj.geometry, mat, transforms.length);
      inst.castShadow = Boolean(options.castShadow);
      inst.receiveShadow = options.receiveShadow !== false;
      inst.frustumCulled = true;

      meshMatrix.copy(obj.matrixWorld);
      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        dummy.position.set(t.x || 0, t.y || 0, t.z || 0);
        dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
        const sx = t.sx ?? t.s ?? 1;
        const sy = t.sy ?? t.s ?? 1;
        const sz = t.sz ?? t.s ?? 1;
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        finalMatrix.multiplyMatrices(dummy.matrix, meshMatrix);
        inst.setMatrixAt(i, finalMatrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    });

    return group;
  }

  getModelSize(key) {
    const entry = this.models.get(key);
    return entry ? entry.size.clone() : new THREE.Vector3(1, 1, 1);
  }

  getAnimationClips(key) {
    const entry = this.models.get(key);
    return entry ? entry.animations : [];
  }

  _createHighResJapaneseBillboards() {
    const designs = [
      { jp: '渋谷ネクサス', sub: 'SHIBUYA NEXUS // SECTOR 01', bg: '#0c081a', acc: '#ff1f7a', fg: '#00f0ff', tag: 'CYBER DISTRICT' },
      { jp: 'エコー神経科学', sub: 'ECHO CORP // NEURAL LINK', bg: '#061124', acc: '#00d4ff', fg: '#ffffff', tag: 'SYNAPSE OS 9.4' },
      { jp: '新宿ゼロ夜', sub: 'SHINJUKU ZERO // CLUB', bg: '#1d0718', acc: '#d946ef', fg: '#fde047', tag: 'OPEN 24H' },
      { jp: '秋葉原テック', sub: 'AKIBA CYBER // AUGMENTS', bg: '#051c22', acc: '#00f5d4', fg: '#ff47c2', tag: 'MIL-GRADE' },
      { jp: '極上ラーメン', sub: 'KUROSAKI RAMEN 24H', bg: '#1e0b05', acc: '#ff6b1a', fg: '#fef08a', tag: 'N¥ 150' },
      { jp: 'クロダ自動車', sub: 'KURODA MOTORSPORTS GT', bg: '#081229', acc: '#3b82f6', fg: '#38bdf8', tag: 'TURBO HYBRID' },
    ];

    this.neonBillboards = designs.map((d) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const ctx = c.getContext('2d');

      const grad = ctx.createLinearGradient(0, 0, 1024, 512);
      grad.addColorStop(0, d.bg);
      grad.addColorStop(1, '#090d1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let y = 0; y < 512; y += 8) ctx.fillRect(0, y, 1024, 2);

      ctx.fillStyle = d.acc;
      ctx.fillRect(0, 0, 26, 512);
      ctx.strokeStyle = d.acc;
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, 988, 476);

      ctx.save();
      ctx.strokeStyle = d.fg;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(865, 256, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(865, 256, 72, 0.4, Math.PI * 1.7);
      ctx.stroke();
      ctx.restore();

      ctx.shadowColor = d.acc;
      ctx.shadowBlur = 22;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 112px "Segoe UI", sans-serif';
      ctx.fillText(d.jp, 64, 215);

      ctx.shadowColor = d.fg;
      ctx.shadowBlur = 12;
      ctx.fillStyle = d.fg;
      ctx.font = 'bold 42px monospace';
      ctx.fillText(d.sub, 68, 315);

      ctx.shadowBlur = 0;
      ctx.fillStyle = d.acc;
      ctx.fillRect(68, 372, 310, 68);
      ctx.fillStyle = '#070a14';
      ctx.font = '900 34px monospace';
      ctx.fillText(d.tag, 90, 418);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return {
        texture: tex,
        accent: d.acc,
        material: new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.15,
          roughness: 0.3,
          metalness: 0.15,
        }),
      };
    });
  }

  _createVerticalJapaneseSigns() {
    const items = [
      { chars: ['渋', '谷', '電', '脳', '街'], bg: '#16071d', acc: '#ff2a85', fg: '#ffffff' },
      { chars: ['秋', '葉', '武', '器', '店'], bg: '#051a24', acc: '#00e5ff', fg: '#ffffff' },
      { chars: ['極', '上', '拉', '麺', '館'], bg: '#210c05', acc: '#ff7b00', fg: '#fef08a' },
      { chars: ['新', '宿', '夜', '光', '楼'], bg: '#140826', acc: '#c026d3', fg: '#38bdf8' },
      { chars: ['神', '経', '改', '造', '院'], bg: '#041f1c', acc: '#00f5d4', fg: '#ffffff' },
      { chars: ['高', '速', '改', '造', '廠'], bg: '#0a142e', acc: '#3b82f6', fg: '#fde047' },
    ];

    this.verticalSigns = items.map((item) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 1024;
      const ctx = c.getContext('2d');
      ctx.fillStyle = item.bg;
      ctx.fillRect(0, 0, 256, 1024);

      ctx.strokeStyle = item.acc;
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 236, 1004);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = item.acc;
      ctx.shadowBlur = 24;
      ctx.fillStyle = item.fg;
      ctx.font = '900 132px "Segoe UI", sans-serif';
      item.chars.forEach((ch, idx) => {
        ctx.fillText(ch, 128, 128 + idx * 192);
      });

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return {
        accent: item.acc,
        material: new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 1.2,
          roughness: 0.25,
          metalness: 0.15,
        }),
      };
    });
  }

  _createSakuraPetalTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffb3d9';
    ctx.beginPath();
    ctx.ellipse(32, 32, 18, 10, Math.PI / 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4f2';
    ctx.beginPath();
    ctx.ellipse(28, 28, 8, 5, Math.PI / 5, 0, Math.PI * 2);
    ctx.fill();
    return new THREE.CanvasTexture(c);
  }
}
