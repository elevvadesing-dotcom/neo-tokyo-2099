// Real 3D Asset, HDRI IBL & PBR Texture Manager for NEO TOKYO 2099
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

    this.models = new Map();     // key -> { scene, animations, size }
    this.hdris = new Map();      // key -> envMap Texture (PMREM)
    this.pbrSets = new Map();    // key -> { map, normalMap, armMap }
    this.neonBillboards = [];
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
      { type: 'pbr', key: 'corrugated', base: './assets/textures/corrugated_iron_02', repeat: [2, 2], label: 'Texturas PBR Becos Industriais' },

      // 3. Rigged Mixamo Humanoid Characters
      { type: 'glb', key: 'ren', url: './assets/models/Soldier.glb', targetHeight: 1.78, label: 'Personagem 3D Rigado: Ren Kurosaki' },
      { type: 'glb', key: 'yuki', url: './assets/models/Michelle.glb', targetHeight: 1.70, label: 'Personagem 3D Rigado: Yuki & Cidadãos' },
      { type: 'glb', key: 'android', url: './assets/models/Xbot.glb', targetHeight: 1.82, label: 'Personagem 3D Rigado: Androides & Polícia' },

      // 4. Sculpted Real 3D Vehicles
      { type: 'glb', key: 'car_sport', url: './assets/models/ferrari.glb', targetLength: 4.55, label: 'Veículo 3D Esculpido: Kuroda GT-99' },
      { type: 'glb', key: 'car_concept', url: './assets/models/CarConcept.glb', targetLength: 4.75, label: 'Veículo 3D Futurista: Valkyrie / NPD' },
      { type: 'glb', key: 'train', url: './assets/models/Train_01_Art.glb', targetLength: 26, label: 'Trem Elevado Futurista 3D' },
      { type: 'glb', key: 'airship', url: './assets/models/Aero_Airship_01.glb', targetLength: 32, label: 'Dirigível Holográfico 3D' },

      // 5. Real 3D Japanese & Urban Architecture
      { type: 'glb', key: 'littlest_tokyo', url: './assets/models/LittlestTokyo.glb', targetHeight: 22, label: 'Arquitetura Japonesa: Marco Shibuya Nexus' },
      { type: 'glb', key: 'virtual_city', url: './assets/models/VirtualCity.glb', targetHeight: 36, label: 'Quarteirões Urbanos 3D Reais' },

      // 6. Photoscanned CC0 Urban Furniture, Props, Weapons & Vegetation
      { type: 'glb', key: 'street_lamp_1', url: './assets/models/ph/street_lamp_01/street_lamp_01.gltf', targetHeight: 5.8, label: 'Postes Urbanos Photoscanned' },
      { type: 'glb', key: 'street_lamp_2', url: './assets/models/ph/street_lamp_02/street_lamp_02.gltf', targetHeight: 5.5, label: 'Postes de Avenida' },
      { type: 'glb', key: 'elec_pole', url: './assets/models/ph/modular_electricity_poles/modular_electricity_poles.gltf', targetHeight: 7.4, label: 'Postes Elétricos Japoneses' },
      { type: 'glb', key: 'vending', url: './assets/models/CommercialRefrigerator.glb', targetHeight: 2.15, label: 'Máquinas de Venda Iluminadas PBR' },
      { type: 'glb', key: 'utility_box', url: './assets/models/ph/utility_box_01/utility_box_01.gltf', targetHeight: 1.55, label: 'Caixas Elétricas Urbanas' },
      { type: 'glb', key: 'manhole', url: './assets/models/ph/water_manhole_cover/water_manhole_cover.gltf', targetWidth: 0.95, label: 'Bueiros de Ferro Fundido' },
      { type: 'glb', key: 'bench', url: './assets/models/ph/modular_street_seating/modular_street_seating.gltf', targetHeight: 0.92, label: 'Bancos de Praça Modernos' },
      { type: 'glb', key: 'trash_can', url: './assets/models/ph/metal_trash_can/metal_trash_can.gltf', targetHeight: 0.95, label: 'Lixeiras Metálicas' },
      { type: 'glb', key: 'trashbag', url: './assets/models/ph/trashbag/trashbag.gltf', targetHeight: 0.65, label: 'Detalhes de Becos Urbanos' },
      { type: 'glb', key: 'hydrant', url: './assets/models/ph/fire_hydrant/fire_hydrant.gltf', targetHeight: 0.88, label: 'Hidrantes Urbanos' },
      { type: 'glb', key: 'barrier', url: './assets/models/ph/concrete_road_barrier/concrete_road_barrier.gltf', targetHeight: 0.95, label: 'Barreiras Rodoviárias' },
      { type: 'glb', key: 'sec_cam', url: './assets/models/ph/security_camera_01/security_camera_01.gltf', targetHeight: 0.42, label: 'Câmeras de Vigilância' },
      { type: 'glb', key: 'pipes', url: './assets/models/ph/modular_industrial_pipes_01/modular_industrial_pipes_01.gltf', targetHeight: 4.5, label: 'Tubulações Industriais' },
      { type: 'glb', key: 'tree', url: './assets/models/ph/shrub_01/shrub_01.gltf', targetHeight: 2.2, label: 'Vegetação Urbana Photoscanned' },
      { type: 'glb', key: 'planter', url: './assets/models/ph/planter_box_01/planter_box_01.gltf', targetHeight: 0.72, label: 'Floreiras de Concreto' },
      { type: 'glb', key: 'plant', url: './assets/models/ph/potted_plant_01/potted_plant_01.gltf', targetHeight: 1.45, label: 'Plantas de Calçada PBR' },
      { type: 'glb', key: 'pistol', url: './assets/models/ph/service_pistol/service_pistol.gltf', targetLength: 0.28, label: 'Arma 3D PBR: Pistola' },
      { type: 'glb', key: 'katana', url: './assets/models/ph/katana_stand_01/katana_stand_01.gltf', targetLength: 1.05, label: 'Arma 3D PBR: Katana' },
      { type: 'glb', key: 'crate', url: './assets/models/ph/plastic_crate_01/plastic_crate_01.gltf', targetHeight: 0.42, label: 'Caixas Comerciais' },
      { type: 'glb', key: 'fluor_light', url: './assets/models/ph/mounted_fluorescent_lights/mounted_fluorescent_lights.gltf', targetLength: 1.6, label: 'Luminárias de Fachada' },
      { type: 'glb', key: 'helmet_drone', url: './assets/models/DamagedHelmet.glb', targetHeight: 0.9, label: 'Drones & Capacetes Cyber PBR' },
      { type: 'glb', key: 'lantern', url: './assets/models/Lantern.glb', targetHeight: 3.4, label: 'Lanternas Urbanas PBR' },
    ];

    let done = 0;
    const total = tasks.length;

    // Load sequentially in small parallel batches of 4 so browser stays smooth and progress bar updates cleanly
    const batchSize = 4;
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (t) => {
          try {
            if (t.type === 'hdri') {
              await this._loadHDRI(t.key, t.url);
            } else if (t.type === 'pbr') {
              await this._loadPBRSet(t.key, t.base, t.repeat);
            } else if (t.type === 'glb') {
              await this._loadGLTF(t);
            }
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

          // Keep ONLY the real 3D multi-story skyscraper buildings from VirtualCity.glb
          // (stripping the giant skybox dome & wide empty ground plane that shrank building scale!)
          if (task.key === 'virtual_city') {
            const toRemove = [];
            root.traverse((o) => {
              if (o.isMesh && !/^build|^b02/i.test(o.name || '')) {
                toRemove.push(o);
              }
            });
            toRemove.forEach((o) => o.parent && o.parent.remove(o));
          }

          root.updateMatrixWorld(true);

          // Compute raw bounding box to normalize scale & ground alignment cleanly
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

          // Wrap inside normalized pivot container so min.y === 0 and X/Z centered!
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

          // Configure PBR shadow & environment map reflection fidelity across every sub-mesh
          // IMPORTANT: Convert KHR_materials_transmission (extra full-scene render pass!)
          // and clamp excessive KHR_materials_emissive_strength (which caused white glare on CarConcept!)
          const castsShadow = ['ren', 'yuki', 'android', 'car_sport', 'car_concept', 'tree', 'street_lamp_1', 'street_lamp_2'].includes(task.key);
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = castsShadow;
              obj.receiveShadow = true;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) {
                if (!m) continue;
                if ('envMapIntensity' in m) m.envMapIntensity = 1.25;
                if ('emissiveIntensity' in m && m.emissiveIntensity > 1.25) {
                  m.emissiveIntensity = 1.15;
                }
                if ('transmission' in m && m.transmission > 0) {
                  m.transmission = 0;
                  m.transparent = true;
                  m.opacity = 0.36;
                  m.roughness = 0.08;
                  m.metalness = 0.15;
                  m.envMapIntensity = 1.85;
                  m.needsUpdate = true;
                }
              }
            }
          });

          wrapper.add(root);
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
    return { root: cloned, size: entry.size.clone(), animations: entry.animations };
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

      // Subtle holographic grid & scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let y = 0; y < 512; y += 8) ctx.fillRect(0, y, 1024, 2);

      // Glowing accent side bar
      ctx.fillStyle = d.acc;
      ctx.fillRect(0, 0, 26, 512);
      ctx.strokeStyle = d.acc;
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 18, 988, 476);

      // Geometric cyberpunk emblem
      ctx.save();
      ctx.strokeStyle = d.fg;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(865, 256, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(865, 256, 72, 0.4, Math.PI * 1.7);
      ctx.stroke();
      ctx.restore();

      // Crisp 1024px Japanese typography
      ctx.shadowColor = d.acc;
      ctx.shadowBlur = 28;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 112px "Segoe UI", sans-serif';
      ctx.fillText(d.jp, 64, 215);

      ctx.shadowColor = d.fg;
      ctx.shadowBlur = 14;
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
          emissiveIntensity: 1.55,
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
