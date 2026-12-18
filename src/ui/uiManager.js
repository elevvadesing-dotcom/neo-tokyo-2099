// Futuristic UI Manager for NEO TOKYO 2099 (AAA PBR Shibuya Edition)
import { POIS, PROPERTIES_CATALOG } from '../world/districts.js';
import { WEATHERS } from '../world/shibuyaWorld.js';
import { CYBERNETIC_IMPLANTS, SKILL_TREE } from '../entities/player.js';
import { VEHICLE_CATALOG, VEHICLE_LIST } from '../entities/realisticVehicles.js';
import { CAMPAIGN_MISSIONS } from '../systems/missions.js';

export class UIManager {
  constructor(game) {
    this.game = game;
    this.activeModal = null;
    this.phoneApp = 'home';
    this.dialogTimer = null;
    this.messages = [
      { from: 'Yuki Tanaka', text: 'Ren, me encontra em frente à Galeria Littlest Tokyo no cruzamento de Shibuya Nexus!' },
      { from: 'Kenji (Oficina)', text: 'Seu Kuroda GT-99 e o Valkyrie Concept estão estacionados na avenida de Shibuya.' },
      { from: 'NeoBank 2099', text: 'Saldo inicial de N¥ 4.500 creditado.' },
    ];
    this._mountDOM();
    this._bindEvents();
  }

  _mountDOM() {
    const root = document.getElementById('ui-root');
    root.innerHTML = `
      <div id="main-menu" style="display:none;">
        <div class="menu-tag">SHIBUYA NEXUS // ASSETS 3D PBR REAIS & HDRI IBL</div>
        <h1 class="menu-title">NEO TOKYO<br>2099</h1>
        <p class="menu-sub">Reconstrução AAA de Shibuya Nexus com arquitetura japonesa 3D real, iluminação global HDRI, asfalto molhado PBR, humanos rigados com animações Mixamo e supercarros esculpidos.</p>
        <div class="menu-buttons">
          <button class="cyber-btn primary" id="btn-new-game">NOVO JOGO</button>
          <button class="cyber-btn" id="btn-continue">CONTINUAR</button>
          <button class="cyber-btn" id="btn-load-menu">CARREGAR JOGO</button>
          <button class="cyber-btn" id="btn-customize-menu">PERSONALIZAR REN</button>
          <button class="cyber-btn" id="btn-settings-menu">CONFIGURAÇÕES</button>
          <button class="cyber-btn" id="btn-fullscreen">TELA CHEIA</button>
          <button class="cyber-btn" id="btn-credits">CRÉDITOS & ASSETS</button>
        </div>
        <div class="menu-footer">WEBGL 2.0 + THREE.JS + DRACO GLB + POLY HAVEN PBR/HDRI + CANNON-ES // OFFLINE</div>
      </div>

      <div id="hud">
        <div class="hud-tl">
          <div class="cyber-panel vitals-card">
            <div class="vital-row"><span class="vital-label">VIDA</span><div class="vital-bar"><div class="vital-fill hp" id="bar-hp"></div></div><span class="vital-num" id="num-hp">100</span></div>
            <div class="vital-row"><span class="vital-label">ENERGIA</span><div class="vital-bar"><div class="vital-fill en" id="bar-en"></div></div><span class="vital-num" id="num-en">100</span></div>
            <div class="vital-row"><span class="vital-label">BLINDAGEM</span><div class="vital-bar"><div class="vital-fill ar" id="bar-ar"></div></div><span class="vital-num" id="num-ar">60</span></div>
          </div>
          <div class="cyber-panel world-badge">
            <span class="district-name" id="hud-district">SHIBUYA NEXUS</span>
            <span class="clock-weather" id="hud-clock">21:30 | Chuva</span>
          </div>
          <div class="cyber-panel mission-box" id="hud-mission">Carregando missão...</div>
        </div>

        <div class="hud-tr">
          <div class="cyber-panel money-badge" id="hud-money">N¥ 4.500</div>
          <div class="wanted-stars" id="hud-wanted"></div>
          <div class="cyber-panel weapon-card">
            <div class="weapon-name" id="hud-weapon">Pistola Tática N-9</div>
            <div class="weapon-ammo" id="hud-ammo">15 / 90</div>
          </div>
          <div class="fps-counter" id="hud-fps" style="display:none">60 FPS</div>
        </div>

        <div class="hud-bl">
          <div class="minimap-frame"><canvas id="minimap-canvas" width="176" height="176"></canvas></div>
          <div class="minimap-hint">[M] Mapa GPS • [P] Celular</div>
        </div>

        <div class="hud-br">
          <div class="cyber-panel speedo-card" id="hud-speedo">
            <div class="speedo-top">
              <div><span class="speed-val" id="speed-num">0</span> <span class="speed-unit">KM/H</span></div>
              <div class="gear-badge" id="gear-val">N</div>
            </div>
            <div class="turbo-bar"><div class="turbo-fill" id="turbo-fill"></div></div>
            <div class="veh-sub"><span id="veh-name">Kuroda GT-99</span><span id="veh-hp">100%</span></div>
          </div>
          <div class="cyber-panel controls-strip">
            <span><b>WASD</b> Mover</span><span><b>Shift</b> Correr</span><span><b>Espaço</b> Pular</span>
            <span><b>Ctrl</b> Agachar</span><span><b>Q</b> Cobertura</span><span><b>F</b> Veículo</span>
            <span><b>E</b> Interagir</span><span><b>Tab</b> Armas</span><span><b>I</b> Inventário</span>
            <span><b>V</b> Implante</span><span><b>C</b> Câmera</span><span><b>Esc</b> Pausar</span>
          </div>
        </div>

        <div id="crosshair"></div>
        <div id="pointer-hint">Clique na tela para girar a câmera 360° • ESC libera</div>
        <div id="interact-prompt"></div>
        <div id="toast-container"></div>
        <div class="cyber-panel" id="dialog-box">
          <div class="dialog-speaker" id="dialog-speaker"></div>
          <div class="dialog-text" id="dialog-text"></div>
        </div>
      </div>

      <div class="modal-overlay" id="phone-modal">
        <div class="phone-frame">
          <div class="phone-status"><span>NEO-OS 2099</span><span id="phone-clock">21:30</span><span>5G+ 100%</span></div>
          <div class="phone-body" id="phone-body"></div>
          <div class="phone-nav">
            <button class="cyber-btn small" id="phone-home-btn">INÍCIO</button>
            <button class="cyber-btn small danger" id="phone-close-btn">FECHAR [P]</button>
          </div>
        </div>
      </div>

      <div class="modal-overlay" id="map-modal">
        <div class="cyber-panel modal-window">
          <div class="modal-header">
            <span class="modal-title">MAPA DE SHIBUYA NEXUS — GPS INTERATIVO</span>
            <div style="display:flex;gap:8px;">
              <button class="cyber-btn small" id="map-clear-gps">LIMPAR ROTA</button>
              <button class="cyber-btn small danger" data-close>FECHAR [M]</button>
            </div>
          </div>
          <canvas id="fullmap-canvas" width="820" height="500"></canvas>
          <div class="grid-3" id="map-quick-pois"></div>
        </div>
      </div>

      <div class="modal-overlay" id="weapon-wheel-modal">
        <div class="cyber-panel wheel-panel">
          <div class="modal-header">
            <span class="modal-title">RODA DE ARMAS — ARSENAL PBR</span>
            <button class="cyber-btn small danger" data-close>FECHAR [TAB]</button>
          </div>
          <div class="wheel-grid" id="weapon-wheel-grid"></div>
        </div>
      </div>

      <div class="modal-overlay" id="inventory-modal">
        <div class="cyber-panel modal-window">
          <div class="modal-header">
            <span class="modal-title">REN KUROSAKI — INVENTÁRIO, HABILIDADES E IMPLANTES</span>
            <button class="cyber-btn small danger" data-close>FECHAR [I]</button>
          </div>
          <div class="tab-bar">
            <button class="cyber-btn small tab-btn active" data-inv-tab="items">INVENTÁRIO</button>
            <button class="cyber-btn small tab-btn" data-inv-tab="skills">HABILIDADES</button>
            <button class="cyber-btn small tab-btn" data-inv-tab="implants">IMPLANTES</button>
          </div>
          <div id="inventory-body"></div>
        </div>
      </div>

      <div class="modal-overlay" id="custom-modal">
        <div class="cyber-panel modal-window">
          <div class="modal-header">
            <span class="modal-title">ESTÚDIO PBR — REN KUROSAKI</span>
            <button class="cyber-btn small primary" id="custom-done-btn">CONCLUIR</button>
          </div>
          <div id="custom-controls" style="display:flex;flex-direction:column;gap:10px;"></div>
        </div>
      </div>

      <div class="modal-overlay" id="generic-modal">
        <div class="cyber-panel modal-window">
          <div class="modal-header">
            <span class="modal-title" id="generic-title">PAINEL</span>
            <button class="cyber-btn small danger" data-close>FECHAR</button>
          </div>
          <div id="generic-body"></div>
        </div>
      </div>

      <input type="file" id="import-save-input" accept=".json" style="display:none" />
    `;
  }

  _bindEvents() {
    const g = this.game;
    document.getElementById('btn-new-game').onclick = () => { g.sound.init(); g.startNewGame(); };
    document.getElementById('btn-continue').onclick = () => { g.sound.init(); g.continueSavedGame(); };
    document.getElementById('btn-load-menu').onclick = () => { g.sound.init(); this.openSaveLoadModal(false); };
    document.getElementById('btn-customize-menu').onclick = () => { g.sound.init(); this.openCustomization(true); };
    document.getElementById('btn-settings-menu').onclick = () => { g.sound.init(); this.openSettingsModal(); };
    document.getElementById('btn-fullscreen').onclick = () => {
      g.sound.init();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    };
    document.getElementById('btn-credits').onclick = () => {
      g.sound.init();
      this.openGeneric('CRÉDITOS & LICENÇAS DE ASSETS 3D REAIS', `
        <div class="item-card">
          <h4>NEO TOKYO 2099 — Reconstrução Visual PBR</h4>
          <p>• Arquitetura 3D: 14 Arranha-céus, lojas japonesas, garagem, hospital, TV Tower e Torii (Mint.gg CC0 1.0) + Galeria Littlest Tokyo (Glen Fox, CC-BY 4.0)<br>
          • Personagens Rigados Mixamo: Soldier.glb, Michelle.glb, Xbot.glb (Three.js / Mixamo)<br>
          • Veículos 3D Esculpidos (10 modelos): Ferrari 458, CarConcept PBR, Cyberpunk Sports Car, Akira Cyber-Bike, Drift Sedan, Viatura Japonesa, Táxi, Ônibus, Van e Aero-Spinner (Mint.gg CC0 1.0 / Three.js / Khronos)<br>
          • Cerejeiras Sakura, Drones Quadricópteros, HDRI IBL, Texturas PBR 1K & Mobiliário Photoscanned: Poly Haven & Mint.gg (CC0 1.0)<br>
          • Trem Elevado & Dirigível: Polygonal Mind (CC0 1.0)<br>
          • Lista completa em ASSETS_LICENSES.md</p>
        </div>
      `);
    };

    document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => this.closeModals()));
    document.getElementById('phone-home-btn').onclick = () => { this.phoneApp = 'home'; this.renderPhone(); };
    document.getElementById('phone-close-btn').onclick = () => this.closeModals();
    document.getElementById('map-clear-gps').onclick = () => { g.mapRenderer.clearGps(); g.mapRenderer.renderFullMap(g); };
    document.getElementById('custom-done-btn').onclick = () => {
      const fromMenu = g.inMainMenu;
      this.closeModals();
      g.exitCustomizationCamera(fromMenu);
    };

    document.getElementById('fullmap-canvas').onclick = (e) => {
      const rect = e.target.getBoundingClientRect();
      const wPos = g.mapRenderer.screenToWorldOnFullMap(
        (e.clientX - rect.left) * (e.target.width / rect.width),
        (e.clientY - rect.top) * (e.target.height / rect.height)
      );
      g.mapRenderer.setGpsTarget(wPos.x, wPos.z, 'Ponto GPS', g.player.position);
      g.mapRenderer.renderFullMap(g);
      this.toast('Rota GPS calculada pelas avenidas!', 'cyan');
    };

    document.querySelectorAll('[data-inv-tab]').forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll('[data-inv-tab]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.renderInventoryTab(b.dataset.invTab);
      };
    });

    document.getElementById('import-save-input').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = await g.saveSystem.importJSONFile(file);
        g.saveSystem.applySaveData(g, data);
        if (g.inMainMenu) g.enterGameplay();
        this.closeModals();
        this.toast('Progresso importado!', 'cyan');
      } catch (err) {
        this.toast('Erro ao importar: ' + err.message, 'danger');
      }
      e.target.value = '';
    };
  }

  setMainMenuVisible(v) {
    document.getElementById('main-menu').style.display = v ? 'flex' : 'none';
    document.getElementById('hud').classList.toggle('active', !v);
  }

  toast(msg, tone = 'info') {
    const c = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  showDialog(speaker, text) {
    const box = document.getElementById('dialog-box');
    document.getElementById('dialog-speaker').textContent = speaker;
    document.getElementById('dialog-text').textContent = text;
    box.style.display = 'block';
    clearTimeout(this.dialogTimer);
    this.dialogTimer = setTimeout(() => (box.style.display = 'none'), 7500);
    box.onclick = () => (box.style.display = 'none');
  }

  closeModals() {
    document.querySelectorAll('.modal-overlay').forEach((m) => m.classList.remove('open'));
    this.activeModal = null;
  }

  _openModal(id) {
    this.closeModals();
    document.exitPointerLock?.();
    document.getElementById(id).classList.add('open');
    this.activeModal = id;
    this.game.sound.playUI('click');
  }

  openGeneric(title, html) {
    document.getElementById('generic-title').textContent = title;
    document.getElementById('generic-body').innerHTML = html;
    this._openModal('generic-modal');
  }

  toggleMap() {
    if (this.activeModal === 'map-modal') { this.closeModals(); return; }
    this._openModal('map-modal');
    this.game.mapRenderer.renderFullMap(this.game);
    const list = document.getElementById('map-quick-pois');
    list.innerHTML = POIS.map((p) => `<button class="cyber-btn small" data-gps-poi="${p.id}">${p.icon} ${p.name}</button>`).join('');
    list.querySelectorAll('[data-gps-poi]').forEach((b) => {
      b.onclick = () => {
        const poi = POIS.find((x) => x.id === b.dataset.gpsPoi);
        if (poi) {
          this.game.mapRenderer.setGpsTarget(poi.doorX, poi.doorZ, poi.name, this.game.player.position);
          this.game.mapRenderer.renderFullMap(this.game);
          this.toast(`GPS: ${poi.name}`, 'cyan');
        }
      };
    });
  }

  togglePhone() {
    if (this.activeModal === 'phone-modal') { this.closeModals(); return; }
    this.phoneApp = 'home';
    this._openModal('phone-modal');
    this.renderPhone();
  }

  renderPhone() {
    const g = this.game, p = g.player;
    const body = document.getElementById('phone-body');
    const hrs = Math.floor(g.city.timeOfDay), mins = Math.floor((g.city.timeOfDay - hrs) * 60);
    document.getElementById('phone-clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

    if (this.phoneApp === 'home') {
      const apps = [
        ['gps', '🧭', 'GPS'], ['bank', '💳', 'Banco'], ['messages', '💬', 'Mensagens'],
        ['contacts', '📞', 'Contatos'], ['missions', '🎯', 'Missões'], ['garage', '🏎️', 'Garagem'],
        ['veh_shop', '🛒', 'Veículos'], ['prop_shop', '🏙️', 'Imóveis'], ['camera', '📸', 'Câmera'],
        ['music', '🎵', 'Música'], ['news', '📰', 'Notícias'], ['settings', '⚙️', 'Config.'],
      ];
      body.innerHTML = `<div class="phone-grid">${apps.map(([id, ic, lb]) => `<button class="phone-app-btn" data-app="${id}"><span class="phone-app-icon">${ic}</span><span class="phone-app-label">${lb}</span></button>`).join('')}</div>`;
      body.querySelectorAll('[data-app]').forEach((b) => { b.onclick = () => { this.phoneApp = b.dataset.app; this.renderPhone(); g.sound.playUI('click'); }; });
      return;
    }

    if (this.phoneApp === 'gps') {
      body.innerHTML = POIS.map((poi) => `<div class="item-card" style="margin-bottom:8px;"><h4>${poi.icon} ${poi.name}</h4><p>${poi.desc}</p><button class="cyber-btn small" data-gps="${poi.id}">TRAÇAR ROTA</button></div>`).join('');
      body.querySelectorAll('[data-gps]').forEach((b) => {
        b.onclick = () => {
          const poi = POIS.find((x) => x.id === b.dataset.gps);
          g.mapRenderer.setGpsTarget(poi.doorX, poi.doorZ, poi.name, p.position);
          this.toast(`GPS ativo: ${poi.name}`, 'cyan');
          this.closeModals();
        };
      });
    } else if (this.phoneApp === 'bank') {
      body.innerHTML = `<div class="item-card" style="margin-bottom:10px;"><h4>NeoBank 2099</h4><div class="item-price" style="font-size:22px;">N¥ ${p.money.toLocaleString('pt-BR')}</div></div>` +
        p.transactions.map((t) => `<div style="display:flex;justify-content:space-between;font-size:11px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.08);"><span>${t.label}</span><span style="color:${t.amount >= 0 ? '#4ade80' : '#f87171'};font-family:monospace;">${t.amount >= 0 ? '+' : ''}${t.amount}</span></div>`).join('');
    } else if (this.phoneApp === 'messages') {
      body.innerHTML = this.messages.map((m) => `<div class="item-card" style="margin-bottom:8px;"><h4>${m.from}</h4><p>${m.text}</p></div>`).join('');
    } else if (this.phoneApp === 'contacts') {
      body.innerHTML = `
        <div class="item-card" style="margin-bottom:8px;"><h4>Yuki Tanaka</h4><p>Objetivo da missão atual.</p><button class="cyber-btn small" id="c-yuki">LIGAR</button></div>
        <div class="item-card" style="margin-bottom:8px;"><h4>Kenji (Oficina)</h4><p>Entregar Kuroda GT-99 na rua (N¥ 150).</p><button class="cyber-btn small" id="c-car">SOLICITAR</button></div>
        <div class="item-card"><h4>Fixer Sato</h4><p>Iniciar contrato extra de combate.</p><button class="cyber-btn small" id="c-fix">CONTRATO</button></div>
      `;
      document.getElementById('c-yuki').onclick = () => { this.showDialog('Yuki Tanaka', g.missions.getObjectiveText()); this.closeModals(); };
      document.getElementById('c-car').onclick = () => { if (p.spendMoney(150, 'Entrega Kenji')) { g.summonOwnedVehicle('kuroda_gt'); this.closeModals(); } };
      document.getElementById('c-fix').onclick = () => { g.missions.startSideJob('bounty', g.getMissionCallbacks()); this.closeModals(); };
    } else if (this.phoneApp === 'missions') {
      body.innerHTML = `
        <div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;">
          <button class="cyber-btn small primary" id="ph-rm">REINICIAR</button>
          <button class="cyber-btn small" id="ph-jr">CORRIDA</button>
          <button class="cyber-btn small" id="ph-jd">ENTREGA</button>
        </div>
        ${CAMPAIGN_MISSIONS.map((m, idx) => `<div class="item-card" style="margin-bottom:7px;"><h4>${m.code}. ${m.title} ${g.missions.completedIds.has(m.id) ? '✅' : ''}</h4><p>${m.subtitle}</p><button class="cyber-btn small" data-sm="${idx}">INICIAR (N¥ ${m.rewardMoney})</button></div>`).join('')}
      `;
      document.getElementById('ph-rm').onclick = () => { g.missions.restartActiveMission(g.getMissionCallbacks()); this.closeModals(); };
      document.getElementById('ph-jr').onclick = () => { g.missions.startSideJob('race', g.getMissionCallbacks()); this.closeModals(); };
      document.getElementById('ph-jd').onclick = () => { g.missions.startSideJob('delivery', g.getMissionCallbacks()); this.closeModals(); };
      body.querySelectorAll('[data-sm]').forEach((b) => { b.onclick = () => { g.missions.startCampaignMission(Number(b.dataset.sm), g.getMissionCallbacks()); this.closeModals(); }; });
    } else if (this.phoneApp === 'garage') {
      body.innerHTML = Array.from(p.ownedVehicles).map((vid) => {
        const s = VEHICLE_CATALOG[vid];
        return s ? `<div class="item-card" style="margin-bottom:8px;"><h4>${s.name}</h4><p>${s.category}</p><button class="cyber-btn small primary" data-sum="${vid}">CHAMAR PARA RUA</button></div>` : '';
      }).join('');
      body.querySelectorAll('[data-sum]').forEach((b) => { b.onclick = () => { g.summonOwnedVehicle(b.dataset.sum); this.closeModals(); }; });
    } else if (this.phoneApp === 'veh_shop') {
      body.innerHTML = VEHICLE_LIST.map((v) => {
        const owned = p.ownedVehicles.has(v.id);
        return `<div class="item-card" style="margin-bottom:8px;"><h4>${v.name}</h4><p>${v.category}</p><div style="display:flex;justify-content:space-between;align-items:center;"><span class="item-price">${owned ? 'NA GARAGEM' : 'N¥ ' + v.price}</span>${owned ? `<button class="cyber-btn small" data-sv="${v.id}">CHAMAR</button>` : `<button class="cyber-btn small primary" data-bv="${v.id}">COMPRAR</button>`}</div></div>`;
      }).join('');
      body.querySelectorAll('[data-bv]').forEach((b) => {
        b.onclick = () => {
          const sp = VEHICLE_CATALOG[b.dataset.bv];
          if (!p.spendMoney(sp.price, sp.name)) return this.toast('NeoYen insuficiente!', 'danger');
          p.ownedVehicles.add(sp.id); g.summonOwnedVehicle(sp.id); this.renderPhone();
        };
      });
      body.querySelectorAll('[data-sv]').forEach((b) => { b.onclick = () => { g.summonOwnedVehicle(b.dataset.sv); this.closeModals(); }; });
    } else if (this.phoneApp === 'prop_shop') {
      body.innerHTML = PROPERTIES_CATALOG.map((pr) => {
        const owned = p.ownedProperties.has(pr.id);
        return `<div class="item-card" style="margin-bottom:8px;"><h4>${pr.name}</h4><p>${pr.desc}</p><span class="item-price">${owned ? 'SUA PROPRIEDADE' : 'N¥ ' + pr.price}</span>${owned ? '' : `<button class="cyber-btn small primary" data-bp="${pr.id}">COMPRAR</button>`}</div>`;
      }).join('');
      body.querySelectorAll('[data-bp]').forEach((b) => {
        b.onclick = () => {
          const pr = PROPERTIES_CATALOG.find((x) => x.id === b.dataset.bp);
          if (!p.spendMoney(pr.price, pr.name)) return this.toast('NeoYen insuficiente!', 'danger');
          p.ownedProperties.add(pr.id); this.renderPhone();
        };
      });
    } else if (this.phoneApp === 'camera') {
      body.innerHTML = `<div class="item-card"><h4>Modo Foto PBR</h4><p>Salva uma captura PNG em alta resolução do mundo 3D atual.</p><button class="cyber-btn primary" id="ph-cam">📸 CAPTURAR PNG</button></div>`;
      document.getElementById('ph-cam').onclick = () => { g.captureScreenshot(); this.toast('Foto salva!', 'cyan'); };
    } else if (this.phoneApp === 'music') {
      const tr = g.sound.tracks[g.sound.trackIndex];
      body.innerHTML = `<div class="item-card"><h4>${tr.name}</h4><div style="display:flex;gap:8px;margin-top:8px;"><button class="cyber-btn small primary" id="m-tg">${g.sound.musicPlaying ? 'PAUSAR' : 'TOCAR'}</button><button class="cyber-btn small" id="m-nx">PRÓXIMA</button></div></div>`;
      document.getElementById('m-tg').onclick = () => { g.sound.toggleMusic(); this.renderPhone(); };
      document.getElementById('m-nx').onclick = () => { g.sound.nextTrack(); this.renderPhone(); };
    } else if (this.phoneApp === 'news') {
      body.innerHTML = g.missions.newsFeed.map((n) => `<div class="item-card" style="margin-bottom:8px;"><p style="color:#e2e8f0;">${n}</p></div>`).join('');
    } else if (this.phoneApp === 'settings') {
      this.openSettingsModal();
    }
  }

  toggleWeaponWheel() {
    if (this.activeModal === 'weapon-wheel-modal') { this.closeModals(); return; }
    this._openModal('weapon-wheel-modal');
    const grid = document.getElementById('weapon-wheel-grid');
    const eq = this.game.combat.getEquipped();
    grid.innerHTML = this.game.combat.weapons.map((w) => `
      <button class="wheel-slot ${w.id === eq.id ? 'equipped' : ''} ${w.owned ? '' : 'locked'}" data-weap="${w.id}">
        <div><div style="font-weight:800;font-size:13px;">${w.name}</div><div style="font-size:11px;color:#94a3b8;">Dano: ${w.dmg} • ${w.melee ? 'Corpo a Corpo' : `${w.ammoInClip}/${w.ammoReserve}`}</div></div>
        <span style="font-size:11px;color:${w.owned ? '#00e5ff' : '#ef4444'};">${w.owned ? (w.id === eq.id ? 'EQUIPADA' : 'USAR') : 'LOJA'}</span>
      </button>`).join('');
    grid.querySelectorAll('[data-weap]').forEach((b) => { b.onclick = () => { if (this.game.combat.equipById(b.dataset.weap)) this.closeModals(); }; });
  }

  toggleInventory() {
    if (this.activeModal === 'inventory-modal') { this.closeModals(); return; }
    this._openModal('inventory-modal');
    this.renderInventoryTab('items');
  }

  renderInventoryTab(tab) {
    const p = this.game.player;
    const body = document.getElementById('inventory-body');
    if (tab === 'items') {
      body.innerHTML = `<div class="grid-2">${p.inventory.map((it) => `<div class="item-card"><h4>${it.name} (x${it.count})</h4><p>${it.desc}</p><button class="cyber-btn small primary" data-ui="${it.id}" ${it.count <= 0 ? 'disabled' : ''}>USAR</button></div>`).join('')}</div>`;
      body.querySelectorAll('[data-ui]').forEach((b) => { b.onclick = () => { if (p.useInventoryItem(b.dataset.ui)) this.renderInventoryTab('items'); }; });
    } else if (tab === 'skills') {
      body.innerHTML = `<p style="font-size:12px;color:#00f5d4;margin-bottom:8px;">Pontos disponíveis: <b>${p.skillPoints}</b></p><div class="grid-2">${SKILL_TREE.map((s) => {
        const has = p.unlockedSkills.has(s.id);
        return `<div class="item-card"><h4>${s.name} ${has ? '✅' : ''}</h4><p>${s.desc}</p><button class="cyber-btn small ${has ? '' : 'primary'}" data-sk="${s.id}" ${has ? 'disabled' : ''}>${has ? 'ATIVA' : `DESBLOQUEAR (${s.costPts} PT)`}</button></div>`;
      }).join('')}</div>`;
      body.querySelectorAll('[data-sk]').forEach((b) => { b.onclick = () => { if (p.unlockSkill(b.dataset.sk)) this.renderInventoryTab('skills'); }; });
    } else {
      body.innerHTML = `<div class="grid-2">${CYBERNETIC_IMPLANTS.map((im) => {
        const has = p.ownedImplants.has(im.id), isAct = p.activeAbilityId === im.id;
        return `<div class="item-card"><h4>${im.name} (${im.key})</h4><p>${im.desc}</p>${has ? `<button class="cyber-btn small ${isAct ? 'primary' : ''}" data-si="${im.id}">${isAct ? 'EM [V]' : 'EQUIPAR'}</button>` : `<button class="cyber-btn small" data-bi="${im.id}">COMPRAR N¥ ${im.cost}</button>`}</div>`;
      }).join('')}</div>`;
      body.querySelectorAll('[data-si]').forEach((b) => { b.onclick = () => { p.activeAbilityId = b.dataset.si; this.renderInventoryTab('implants'); }; });
      body.querySelectorAll('[data-bi]').forEach((b) => { b.onclick = () => { if (p.buyImplant(b.dataset.bi)) this.renderInventoryTab('implants'); else this.toast('NeoYen insuficiente!', 'danger'); }; });
    }
  }

  openCustomization(fromMenu = false) {
    this.game.enterCustomizationCamera();
    if (fromMenu) document.getElementById('main-menu').style.display = 'none';
    this._openModal('custom-modal');
    const L = this.game.player.look;
    const c = document.getElementById('custom-controls');
    c.innerHTML = `
      <div class="form-row"><label>Modelo Humano 3D</label><select id="c-model">
        <option value="ren" ${L.modelKey === 'ren' ? 'selected' : ''}>Ren Kurosaki (Tático Urbano)</option>
        <option value="yuki" ${L.modelKey === 'yuki' ? 'selected' : ''}>Estilo Civil Urbano</option>
        <option value="android" ${L.modelKey === 'android' ? 'selected' : ''}>Corpo Cibernético Full-Borg</option>
      </select></div>
      <div class="form-row"><label>Tonalidade da Roupa PBR</label><input type="color" id="c-outfit" value="${L.outfitTint}"></div>
      <div class="form-row"><label>Neon do Visor / Detalhes</label><input type="color" id="c-accent" value="${L.accentColor}"></div>
      <div class="form-row"><label>Implante Braço Cibernético</label><input type="color" id="c-arm" value="${L.cyberArmGlow}"></div>
      <div class="form-row"><label>Acabamento Metálico</label><input type="range" id="c-metal" min="0.05" max="0.95" step="0.05" value="${L.metallic}"></div>
      <div class="form-row"><label>Estatura / Porte</label><input type="range" id="c-build" min="0.92" max="1.12" step="0.02" value="${L.bodyBuild}"></div>
    `;
    const apply = () => {
      this.game.player.applyCustomization({
        modelKey: document.getElementById('c-model').value,
        outfitTint: document.getElementById('c-outfit').value,
        accentColor: document.getElementById('c-accent').value,
        cyberArmGlow: document.getElementById('c-arm').value,
        metallic: parseFloat(document.getElementById('c-metal').value),
        bodyBuild: parseFloat(document.getElementById('c-build').value),
      });
      this.game.combat._equipModel();
    };
    c.querySelectorAll('input,select').forEach((el) => { el.oninput = apply; el.onchange = apply; });
  }

  openEstablishmentService(poi) {
    const g = this.game, p = g.player;
    if (poi.type === 'weapon_shop' || poi.type === 'black_market') {
      const render = () => {
        this.openGeneric(`${poi.icon} ${poi.name}`, `<div class="grid-2">${g.combat.weapons.map((w) => `<div class="item-card"><h4>${w.name}</h4><p>Dano: ${w.dmg}</p><span class="item-price">${w.owned ? (w.melee ? 'ADQUIRIDA' : 'Munição: N¥ 220') : 'N¥ ' + w.price}</span><button class="cyber-btn small primary" data-bw="${w.id}">${w.owned ? (w.melee ? 'EQUIPAR' : '+MUNIÇÃO') : 'COMPRAR'}</button></div>`).join('')}</div>`);
        document.querySelectorAll('[data-bw]').forEach((b) => {
          b.onclick = () => { const r = g.combat.buyWeapon(b.dataset.bw); this.toast(r.msg, r.ok ? 'cyan' : 'danger'); render(); };
        });
      };
      render();
    } else if (poi.type === 'clinic') {
      this._openModal('inventory-modal'); this.renderInventoryTab('implants');
    } else if (poi.type === 'garage') {
      const veh = p.currentVehicle || g.trafficNpcs.findNearestVehicle(poi.doorX, poi.doorZ, 45) || g.trafficNpcs.vehicles[0];
      const renderGarage = () => {
        const t = veh.tuning;
        this.openGeneric(`🔧 OFICINA CYBER-GARAGE — ${veh.spec.name}`, `
          <div class="grid-2">
            <div class="item-card">
              <h4>Pintura Clearcoat & Neon (N¥ 300)</h4>
              <div class="form-row"><label>Pintura Metálica</label><input type="color" id="g-paint" value="${t.paint}"></div>
              <div class="form-row"><label>Neon Inferior</label><input type="color" id="g-neon" value="${t.neon}"></div>
              <button class="cyber-btn small primary" id="g-apply">APLICAR (N¥ 300)</button>
            </div>
            <div class="item-card">
              <h4>Motor ${t.engineLvl}/4 • Turbo ${t.turboLvl}/4</h4>
              <button class="cyber-btn small" id="g-eng">UPGRADE MOTOR (N¥ 1.200)</button>
              <button class="cyber-btn small" id="g-trb">UPGRADE TURBO (N¥ 1.000)</button>
              <button class="cyber-btn small primary" id="g-rep">REPARAR (N¥ 200)</button>
            </div>
          </div>
        `);
        document.getElementById('g-apply').onclick = () => { if (p.spendMoney(300, 'Pintura')) { veh.applyTuning({ paint: document.getElementById('g-paint').value, neon: document.getElementById('g-neon').value }); this.toast('Pintura aplicada!', 'cyan'); } };
        document.getElementById('g-eng').onclick = () => { if (t.engineLvl < 4 && p.spendMoney(1200, 'Motor')) { veh.applyTuning({ engineLvl: t.engineLvl + 1 }); renderGarage(); } };
        document.getElementById('g-trb').onclick = () => { if (t.turboLvl < 4 && p.spendMoney(1000, 'Turbo')) { veh.applyTuning({ turboLvl: t.turboLvl + 1 }); renderGarage(); } };
        document.getElementById('g-rep').onclick = () => { if (p.spendMoney(200, 'Reparo')) { veh.repair(); this.toast('Reparado!', 'cyan'); } };
      };
      renderGarage();
    } else if (poi.type === 'food') {
      this.openGeneric('🍜 KUROSAKI RAMEN 24H', `<div class="item-card"><h4>Cyber Ramen Quente</h4><p>+45 Vida e +30 Energia.</p><button class="cyber-btn small primary" id="buy-rmn">COMPRAR N¥ 150</button></div>`);
      document.getElementById('buy-rmn').onclick = () => { if (p.spendMoney(150, 'Cyber Ramen')) { p.addInventoryItem({ id: 'ramen', name: 'Kurosaki Ramen Quente', heal: 45, energy: 30, desc: '+45 Vida e +30 Energia.' }); this.toast('Ramen adicionado!', 'cyan'); } };
    } else if (poi.type === 'apartment') {
      this.openGeneric('🏠 APARTAMENTO DE REN', `<div class="grid-2"><button class="cyber-btn primary" id="apt-r">DESCANSAR (+100% VIDA)</button><button class="cyber-btn" id="apt-c">PERSONALIZAR REN</button><button class="cyber-btn" id="apt-s">SALVAR JOGO</button></div>`);
      document.getElementById('apt-r').onclick = () => { p.hp = p.maxHp; p.energy = p.maxEnergy; this.toast('Descanso completo!', 'cyan'); this.closeModals(); };
      document.getElementById('apt-c').onclick = () => this.openCustomization(false);
      document.getElementById('apt-s').onclick = () => this.openSaveLoadModal(true);
    } else {
      this.openGeneric(`${poi.icon} ${poi.name}`, `<div class="item-card"><p>${poi.desc}</p></div>`);
    }
  }

  async openSaveLoadModal(canSave = true) {
    const slots = await this.game.saveSystem.listSlots();
    this.openGeneric(canSave ? 'SALVAR / CARREGAR' : 'CARREGAR JOGO', `
      <div style="display:flex;gap:10px;margin-bottom:10px;">
        ${canSave ? '<button class="cyber-btn small primary" id="sv-exp">EXPORTAR JSON</button>' : ''}
        <button class="cyber-btn small" id="sv-imp">IMPORTAR JSON</button>
      </div>
      <div class="grid-2">${slots.map((s) => `<div class="item-card"><h4>${s.slot.toUpperCase()}</h4><p>${s.data ? `N¥ ${s.data.player?.money || 0} • ${new Date(s.data.savedAt).toLocaleString('pt-BR')}` : 'Vazio'}</p><div style="display:flex;gap:8px;">${canSave ? `<button class="cyber-btn small primary" data-sv="${s.slot}">SALVAR</button>` : ''}${s.data ? `<button class="cyber-btn small" data-ld="${s.slot}">CARREGAR</button>` : ''}</div></div>`).join('')}</div>
    `);
    const exp = document.getElementById('sv-exp');
    if (exp) exp.onclick = () => this.game.saveSystem.exportJSON(this.game.saveSystem.serializeGame(this.game));
    document.getElementById('sv-imp').onclick = () => document.getElementById('import-save-input').click();
    document.querySelectorAll('[data-sv]').forEach((b) => { b.onclick = async () => { await this.game.saveSystem.saveSlot(b.dataset.sv, this.game.saveSystem.serializeGame(this.game)); this.toast('Salvo!', 'cyan'); this.openSaveLoadModal(canSave); }; });
    document.querySelectorAll('[data-ld]').forEach((b) => { b.onclick = async () => { const d = await this.game.saveSystem.loadSlot(b.dataset.ld); if (d) { this.game.saveSystem.applySaveData(this.game, d); if (this.game.inMainMenu) this.game.enterGameplay(); this.closeModals(); } }; });
  }

  openSettingsModal() {
    const g = this.game, s = g.settings;
    this.openGeneric('CONFIGURAÇÕES PBR', `
      <div class="grid-2">
        <div class="item-card">
          <h4>Gráficos & Pós-Processamento</h4>
          <div class="form-row"><label>Qualidade</label><select id="set-q"><option value="BAIXO" ${s.quality === 'BAIXO' ? 'selected' : ''}>BAIXO</option><option value="MÉDIO" ${s.quality === 'MÉDIO' ? 'selected' : ''}>MÉDIO</option><option value="ALTO" ${s.quality === 'ALTO' ? 'selected' : ''}>ALTO</option></select></div>
          <div class="form-row"><label>Mostrar FPS</label><input type="checkbox" id="set-f" ${s.showFps ? 'checked' : ''}></div>
        </div>
        <div class="item-card">
          <h4>Clima & Horário HDRI</h4>
          <div class="form-row"><label>Horário</label><input type="range" id="set-h" min="0" max="23.9" step="0.5" value="${g.city.timeOfDay}"></div>
          <div class="form-row"><label>Clima</label><select id="set-w">${WEATHERS.map((w) => `<option value="${w}" ${g.city.weather === w ? 'selected' : ''}>${w}</option>`).join('')}</select></div>
        </div>
      </div>
    `);
    const sync = () => {
      g.applySettings({ quality: document.getElementById('set-q').value, showFps: document.getElementById('set-f').checked });
      g.city.timeOfDay = parseFloat(document.getElementById('set-h').value);
      g.city.setWeather(document.getElementById('set-w').value);
    };
    document.querySelectorAll('#set-q,#set-f,#set-h,#set-w').forEach((el) => { el.onchange = sync; el.oninput = sync; });
  }

  openPauseMenu() {
    this.openGeneric('PAUSADO — NEO TOKYO 2099', `
      <div class="grid-2">
        <button class="cyber-btn primary" id="pm-r">CONTINUAR</button>
        <button class="cyber-btn" id="pm-s">SALVAR / CARREGAR</button>
        <button class="cyber-btn" id="pm-c">PERSONALIZAR REN</button>
        <button class="cyber-btn" id="pm-cf">CONFIGURAÇÕES</button>
        <button class="cyber-btn danger" id="pm-m">MENU PRINCIPAL</button>
      </div>
    `);
    document.getElementById('pm-r').onclick = () => this.closeModals();
    document.getElementById('pm-s').onclick = () => this.openSaveLoadModal(true);
    document.getElementById('pm-c').onclick = () => this.openCustomization(false);
    document.getElementById('pm-cf').onclick = () => this.openSettingsModal();
    document.getElementById('pm-m').onclick = () => { this.closeModals(); this.game.returnToMainMenu(); };
  }

  updateHUD(fps, promptText) {
    const g = this.game, p = g.player;
    document.getElementById('bar-hp').style.width = `${(p.hp / p.maxHp) * 100}%`;
    document.getElementById('num-hp').textContent = Math.ceil(p.hp);
    document.getElementById('bar-en').style.width = `${(p.energy / p.maxEnergy) * 100}%`;
    document.getElementById('num-en').textContent = Math.ceil(p.energy);
    document.getElementById('bar-ar').style.width = `${(p.armor / p.maxArmor) * 100}%`;
    document.getElementById('num-ar').textContent = Math.ceil(p.armor);

    const hrs = Math.floor(g.city.timeOfDay), mins = Math.floor((g.city.timeOfDay - hrs) * 60);
    document.getElementById('hud-district').textContent = g.getCurrentDistrictName();
    document.getElementById('hud-clock').textContent = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} | ${g.city.weather}`;
    document.getElementById('hud-mission').textContent = g.missions.getObjectiveText();

    document.getElementById('hud-money').textContent = `N¥ ${p.money.toLocaleString('pt-BR')}`;
    const ws = document.getElementById('hud-wanted');
    ws.textContent = g.police.wantedLevel > 0 ? '★'.repeat(g.police.wantedLevel) + '☆'.repeat(5 - g.police.wantedLevel) : '';
    ws.classList.toggle('flashing', g.police.wantedLevel > 0);

    const w = g.combat.getEquipped();
    document.getElementById('hud-weapon').textContent = w ? w.name : 'Combate';
    document.getElementById('hud-ammo').textContent = w.melee ? '∞ CORPO A CORPO' : g.combat.reloadTimer > 0 ? 'RECARREGANDO...' : `${w.ammoInClip} / ${w.ammoReserve}`;

    const fpsEl = document.getElementById('hud-fps');
    fpsEl.style.display = g.settings.showFps ? 'block' : 'none';
    if (g.settings.showFps) fpsEl.textContent = `${Math.round(fps)} FPS`;

    const speedo = document.getElementById('hud-speedo');
    if (p.currentVehicle) {
      const v = p.currentVehicle;
      speedo.classList.add('visible');
      document.getElementById('speed-num').textContent = Math.round(Math.abs(v.speed) * 3.6);
      document.getElementById('gear-val').textContent = v.getGear();
      document.getElementById('turbo-fill').style.width = `${v.turboFuel}%`;
      document.getElementById('veh-name').textContent = v.spec.name;
      document.getElementById('veh-hp').textContent = `${Math.round((v.hp / v.maxHp) * 100)}%`;
    } else speedo.classList.remove('visible');

    const prEl = document.getElementById('interact-prompt');
    if (promptText && !this.activeModal) { prEl.textContent = promptText; prEl.style.display = 'block'; }
    else prEl.style.display = 'none';

    const phEl = document.getElementById('pointer-hint');
    phEl.style.display = !g.inMainMenu && !this.activeModal && document.pointerLockElement !== g.canvas ? 'block' : 'none';
    g.canvas.classList.toggle('night-vision-filter', p.nightVisionOn);
  }
}
