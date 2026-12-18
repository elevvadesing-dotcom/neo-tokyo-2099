// Save System using IndexedDB with localStorage fallback + JSON Export / Import
const DB_NAME = 'NeoTokyo2099_SaveDB';
const STORE_NAME = 'saves';
const LS_PREFIX = 'NEOTOKYO2099_SLOT_';

export class SaveSystem {
  constructor() {
    this.db = null;
    this.ready = this._openDB();
  }

  _openDB() {
    return new Promise((resolve) => {
      try {
        if (!window.indexedDB) return resolve(false);
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
          }
        };
        req.onsuccess = (e) => {
          this.db = e.target.result;
          resolve(true);
        };
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  serializeGame(game) {
    const p = game.player;
    return {
      version: '2099.1',
      savedAt: new Date().toISOString(),
      district: game.getCurrentDistrictName(),
      player: {
        x: p.position.x,
        y: p.position.y,
        z: p.position.z,
        yaw: p.yaw,
        hp: p.hp,
        maxHp: p.maxHp,
        energy: p.energy,
        maxEnergy: p.maxEnergy,
        armor: p.armor,
        maxArmor: p.maxArmor,
        money: p.money,
        xp: p.xp,
        level: p.level,
        skillPoints: p.skillPoints,
        reputation: p.reputation,
        look: { ...p.look },
        ownedImplants: Array.from(p.ownedImplants),
        activeAbilityId: p.activeAbilityId,
        unlockedSkills: Array.from(p.unlockedSkills),
        ownedProperties: Array.from(p.ownedProperties),
        ownedVehicles: Array.from(p.ownedVehicles),
        inventory: p.inventory.map((i) => ({ ...i })),
      },
      weapons: game.combat.weapons.map((w) => ({
        id: w.id,
        owned: w.owned,
        ammoInClip: w.ammoInClip,
        ammoReserve: w.ammoReserve,
      })),
      equippedWeaponIdx: game.combat.equippedIdx,
      missions: {
        currentCampaignIdx: game.missions.currentCampaignIdx,
        completedIds: Array.from(game.missions.completedIds),
        factionChoice: game.missions.factionChoice,
      },
      world: {
        timeOfDay: game.city.timeOfDay,
        weather: game.city.weather,
      },
      settings: { ...game.settings },
    };
  }

  applySaveData(game, data) {
    if (!data || !data.player) return false;
    const p = game.player;
    const sp = data.player;

    if (p.currentVehicle) {
      p.currentVehicle.driver = null;
      p.currentVehicle = null;
    }
    if (game.city.activeInterior) {
      game.city.exitInterior(p);
    }

    p.position.set(sp.x ?? -14, Math.max(0.25, sp.y ?? 0.25), sp.z ?? 16);
    p.velocity.set(0, 0, 0);
    p.yaw = sp.yaw ?? Math.PI;
    p.hp = sp.hp ?? 100;
    p.maxHp = sp.maxHp ?? 100;
    p.energy = sp.energy ?? 100;
    p.maxEnergy = sp.maxEnergy ?? 100;
    p.armor = sp.armor ?? 50;
    p.maxArmor = sp.maxArmor ?? 100;
    p.money = sp.money ?? 3500;
    p.xp = sp.xp ?? 0;
    p.level = sp.level ?? 1;
    p.skillPoints = sp.skillPoints ?? 1;
    p.reputation = sp.reputation ?? 10;
    if (sp.look) p.applyCustomization(sp.look);
    if (Array.isArray(sp.ownedImplants)) p.ownedImplants = new Set(sp.ownedImplants);
    if (sp.activeAbilityId) p.activeAbilityId = sp.activeAbilityId;
    if (Array.isArray(sp.unlockedSkills)) p.unlockedSkills = new Set(sp.unlockedSkills);
    if (Array.isArray(sp.ownedProperties)) p.ownedProperties = new Set(sp.ownedProperties);
    if (Array.isArray(sp.ownedVehicles)) p.ownedVehicles = new Set(sp.ownedVehicles);
    if (Array.isArray(sp.inventory)) p.inventory = sp.inventory.map((i) => ({ ...i }));

    if (Array.isArray(data.weapons)) {
      for (const sw of data.weapons) {
        const w = game.combat.weapons.find((x) => x.id === sw.id);
        if (w) {
          w.owned = Boolean(sw.owned);
          w.ammoInClip = sw.ammoInClip ?? w.clip;
          w.ammoReserve = sw.ammoReserve ?? w.reserve;
        }
      }
      game.combat.equippedIdx = data.equippedWeaponIdx ?? 2;
      game.combat._equipModel();
    }

    if (data.missions) {
      game.missions.currentCampaignIdx = data.missions.currentCampaignIdx ?? 0;
      game.missions.completedIds = new Set(data.missions.completedIds || []);
      game.missions.factionChoice = data.missions.factionChoice || null;
      game.missions.activeMission = null;
      game.missions.sideJobActive = null;
      if (game.missions.currentCampaignIdx < 10) {
        game.missions.startCampaignMission(game.missions.currentCampaignIdx, game.getMissionCallbacks());
      }
    }

    if (data.world) {
      if (typeof data.world.timeOfDay === 'number') game.city.timeOfDay = data.world.timeOfDay;
      if (data.world.weather) game.city.setWeather(data.world.weather);
    }

    if (data.settings) {
      game.applySettings(data.settings);
    }
    return true;
  }

  async saveSlot(slot, data) {
    await this.ready;
    const record = { slot, data };
    // Always mirror to localStorage as fallback
    try {
      localStorage.setItem(LS_PREFIX + slot, JSON.stringify(data));
    } catch { /* ignore quota or file:// restrictions */ }

    if (this.db) {
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(true);
        } catch {
          resolve(true);
        }
      });
    }
    return true;
  }

  async loadSlot(slot) {
    await this.ready;
    if (this.db) {
      const fromDb = await new Promise((resolve) => {
        try {
          const tx = this.db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(slot);
          req.onsuccess = () => resolve(req.result ? req.result.data : null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (fromDb) return fromDb;
    }
    try {
      const raw = localStorage.getItem(LS_PREFIX + slot);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async listSlots() {
    const names = ['autosave', 'slot1', 'slot2', 'slot3'];
    const out = [];
    for (const s of names) {
      const d = await this.loadSlot(s);
      out.push({ slot: s, data: d });
    }
    return out;
  }

  exportJSON(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEO_TOKYO_2099_SAVE_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  importJSONFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed.player) return reject(new Error('Arquivo de save inválido.'));
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
      reader.readAsText(file);
    });
  }
}
