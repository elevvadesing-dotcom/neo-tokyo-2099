// Shibuya Nexus Story Campaign & Repeatable Side Contracts for NEO TOKYO 2099
import * as THREE from 'three';
import { dist2D } from '../utils/prng.js';

export const CAMPAIGN_MISSIONS = [
  {
    id: 1, code: '01', title: 'O Despertar em Shibuya',
    subtitle: 'Atravesse o cruzamento de Shibuya Nexus e encontre Yuki Tanaka em frente à Galeria Littlest Tokyo.',
    rewardMoney: 1400, rewardXp: 130, type: 'reach',
    target: { x: 13.5, z: -13.5 }, radius: 4.8,
    introDialog: { speaker: 'Yuki Tanaka (Rádio)', text: 'Ren! Acorda! Seu implante ECHO acabou de emitir um pulso no cruzamento de Shibuya. Me encontra agora em frente à Galeria Littlest Tokyo!' },
    completeDialog: { speaker: 'Yuki Tanaka', text: 'Ainda bem que você veio! A Corporação ECHO colocou olheiros no distrito. Pegue o Kuroda GT-99 na avenida e siga para a Oficina Cyber-Garage!' },
  },
  {
    id: 2, code: '02', title: 'Primeira Marcha',
    subtitle: 'Entre em um carro esportivo (F) e chegue à Oficina Cyber-Garage.',
    rewardMoney: 1900, rewardXp: 150, type: 'reach_vehicle',
    target: { x: -13, z: -18 }, radius: 14,
    introDialog: { speaker: 'Kenji (Mecânico)', text: 'Fala, Ren! Seu Kuroda GT-99 está brilhando no asfalto molhado de Shibuya. Entra nele com [F] e encosta aqui na Cyber-Garage!' },
    completeDialog: { speaker: 'Kenji (Mecânico)', text: 'Esse motor ronca bonito! Agora prepare-se: a corrida clandestina de Shibuya Nexus vai começar!' },
  },
  {
    id: 3, code: '03', title: 'Ruas de Neon',
    subtitle: 'Complete o circuito de alta velocidade pelas avenidas molhadas de Shibuya Nexus.',
    rewardMoney: 3400, rewardXp: 210, type: 'race', timeLimit: 85,
    checkpoints: [
      { x: 0, z: -64 }, { x: 64, z: -64 }, { x: 64, z: 0 },
      { x: 64, z: 64 }, { x: 0, z: 64 }, { x: 0, z: 0 },
    ],
    introDialog: { speaker: 'Yuki Tanaka', text: 'Mostre seu domínio no volante! Cruze todos os 6 portais neon pelas avenidas antes do cronômetro zerar. Use Shift para Turbo e Espaço para Drift!' },
    completeDialog: { speaker: 'Organizador Zero', text: 'Tempo recorde em Shibuya! Prêmio transferido em NeoYen!' },
  },
  {
    id: 4, code: '04', title: 'Entrega Especial',
    subtitle: 'Pegue a cápsula na Clínica de Implantes e leve até o setor sul Skyline.',
    rewardMoney: 3800, rewardXp: 230, type: 'delivery', timeLimit: 95,
    pickup: { x: 76, z: -15 }, dropoff: { x: 76, z: 76 },
    introDialog: { speaker: 'Fixer Sato', text: 'Preciso de entrega limpa: colete a cápsula neural na Clínica de Akiba e entregue na base da Torre Skyline.' },
    completeDialog: { speaker: 'Fixer Sato', text: 'Trabalho impecável! Os dados revelam um esquadrão hostil escondido em Kabuki Alley.' },
  },
  {
    id: 5, code: '05', title: 'Distrito Vermelho',
    subtitle: 'Elimine os agentes hostis no Mercado Subterrâneo de Kabuki Alley.',
    rewardMoney: 4600, rewardXp: 280, type: 'combat_zone',
    target: { x: -76, z: 15 }, enemyCount: 4, faction: 'gang',
    introDialog: { speaker: 'Yuki Tanaka', text: 'O esquadrão rival cercou Kabuki Alley! Equipe sua arma (Tab), use cobertura (Q) e neutralize os alvos!' },
    completeDialog: { speaker: 'Ren Kurosaki', text: 'Chave neural recuperada! Cuidado — a polícia foi acionada!' },
  },
  {
    id: 6, code: '06', title: 'Perseguição NPD',
    subtitle: 'Sobreviva ao cerco policial (3 Estrelas) e despiste todas as unidades.',
    rewardMoney: 5500, rewardXp: 320, type: 'evade_police', startWanted: 3,
    introDialog: { speaker: 'Yuki Tanaka', text: 'A ECHO acionou 3 Estrelas na NPD! Acelere pelas avenidas ou ative sua Camuflagem para sair da linha de visão!' },
    completeDialog: { speaker: 'Yuki Tanaka', text: 'Você despistou toda a força tática! Agora vamos ao confronto final na Torre Corporativa ECHO!' },
  },
  {
    id: 7, code: '07', title: 'Último Amanhecer',
    subtitle: 'Derrote o Comandante Cibernético ECHO-PRIME na Torre Skyline.',
    rewardMoney: 14000, rewardXp: 700, type: 'boss',
    target: { x: 76, z: 76 },
    introDialog: { speaker: 'Yuki Tanaka', text: 'É agora, Ren! ECHO-PRIME e sua guarda estão no pátio da Torre Skyline. Derrube-o para libertar Shibuya Nexus!' },
    completeDialog: { speaker: 'Yuki Tanaka', text: 'VITÓRIA ABSOLUTA! Neo Tokyo 2099 está livre! Continue explorando Shibuya Nexus, personalizando carros e completando contratos extras.' },
  },
];

export class MissionManager {
  constructor(scene, sound) {
    this.scene = scene;
    this.sound = sound;
    this.currentCampaignIdx = 0;
    this.activeMission = null;
    this.sideJobActive = null;
    this.factionChoice = null;
    this.completedIds = new Set();
    this.stage = 0;
    this.timer = 0;
    this.enemiesSpawned = false;
    this.missionEnemiesRemaining = 0;

    this.beaconGroup = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.6, 28),
      new THREE.MeshBasicMaterial({ color: '#ffe600', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.28;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 1.8, 42, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffe600', transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 21;
    this.beaconGroup.add(ring, beam);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);
    this.beaconRing = ring;

    this.newsFeed = [
      'NEO TOKYO NEWS: Reflexos neon intensos no asfalto molhado de Shibuya Nexus esta noite.',
      'ECONOMIA: Demanda por supercarros híbridos Kuroda GT-99 dispara no setor central.',
      'ALERTA: Monotrilho elevado e dirigível holográfico operam em ritmo total sobre Shibuya.',
    ];
  }

  getActiveTargetPos() {
    const m = this.sideJobActive || this.activeMission;
    if (!m) return null;
    if (m.type === 'race') return m.checkpoints[this.stage] || null;
    if (m.type === 'delivery') return this.stage === 0 ? m.pickup : m.dropoff;
    return m.target || null;
  }

  startCampaignMission(idx, callbacks) {
    if (idx < 0 || idx >= CAMPAIGN_MISSIONS.length) return;
    this.currentCampaignIdx = idx;
    this.sideJobActive = null;
    const m = CAMPAIGN_MISSIONS[idx];
    this.activeMission = m;
    this.stage = 0;
    this.timer = m.timeLimit || 0;
    this.enemiesSpawned = false;
    this.missionEnemiesRemaining = 0;

    if (callbacks.combat) callbacks.combat.clearMissionEnemies('campaign');
    if (m.type === 'evade_police' && callbacks.police) callbacks.police.setWanted(m.startWanted || 3, callbacks.notify);
    if (callbacks.showDialog && m.introDialog) callbacks.showDialog(m.introDialog.speaker, m.introDialog.text);
    const tp = this.getActiveTargetPos();
    if (tp && callbacks.onRouteUpdate) callbacks.onRouteUpdate(tp.x, tp.z);
  }

  restartActiveMission(callbacks) {
    if (this.sideJobActive) this.startSideJob(this.sideJobActive.sideKind, callbacks);
    else if (this.activeMission) this.startCampaignMission(this.currentCampaignIdx, callbacks);
  }

  startSideJob(kind, callbacks) {
    if (callbacks.combat) callbacks.combat.clearMissionEnemies('side');
    this.stage = 0;
    this.enemiesSpawned = false;
    if (kind === 'race') {
      this.sideJobActive = {
        sideKind: 'race', code: 'EXTRA', title: 'Corrida Shibuya Express',
        subtitle: 'Cruze os 4 portais neon nas avenidas principais!',
        rewardMoney: 2200, rewardXp: 140, type: 'race', timeLimit: 65,
        checkpoints: [{ x: 0, z: -64 }, { x: 64, z: 0 }, { x: 0, z: 64 }, { x: -64, z: 0 }],
      };
    } else if (kind === 'delivery') {
      this.sideJobActive = {
        sideKind: 'delivery', code: 'EXTRA', title: 'Entrega Cyber-Ramen',
        subtitle: 'Pegue no Kurosaki Ramen e entregue na Galeria Littlest Tokyo.',
        rewardMoney: 1600, rewardXp: 110, type: 'delivery', timeLimit: 75,
        pickup: { x: -13, z: -76 }, dropoff: { x: 13.5, z: -13.5 },
      };
    } else {
      this.sideJobActive = {
        sideKind: 'bounty', code: 'EXTRA', title: 'Contrato de Caça: Kabuki',
        subtitle: 'Elimine o esquadrão invasor em Kabuki Alley.',
        rewardMoney: 2600, rewardXp: 170, type: 'combat_zone',
        target: { x: -76, z: 15 }, enemyCount: 4, faction: 'gang',
      };
    }
    this.timer = this.sideJobActive.timeLimit || 0;
    if (callbacks.notify) callbacks.notify(`Trabalho iniciado: ${this.sideJobActive.title}`, 'cyan');
    const tp = this.getActiveTargetPos();
    if (tp && callbacks.onRouteUpdate) callbacks.onRouteUpdate(tp.x, tp.z);
  }

  _completeCurrentMission(player, callbacks) {
    const m = this.sideJobActive || this.activeMission;
    if (!m) return;
    player.addMoney(m.rewardMoney, `Missão: ${m.title}`);
    player.addXP(m.rewardXp, (lvl) => callbacks.notify && callbacks.notify(`SUBIU DE NÍVEL! Nível ${lvl} (+1 Ponto)`, 'cyan'));
    if (this.sound) this.sound.playUI('mission');
    if (this.sideJobActive) {
      if (callbacks.notify) callbacks.notify(`CONTRATO CONCLUÍDO: ${m.title} (+N¥ ${m.rewardMoney})`, 'cyan');
      this.sideJobActive = null;
      return;
    }
    this.completedIds.add(m.id);
    this.newsFeed.unshift(`ULTIMA HORA: ${m.title} concluída em Shibuya Nexus!`);
    if (callbacks.showDialog && m.completeDialog) callbacks.showDialog(m.completeDialog.speaker, m.completeDialog.text);
    if (callbacks.notify) callbacks.notify(`MISSÃO ${m.code} CONCLUÍDA! +N¥ ${m.rewardMoney}`, 'cyan');
    this.activeMission = null;
    this.currentCampaignIdx = Math.min(CAMPAIGN_MISSIONS.length, this.currentCampaignIdx + 1);
    if (callbacks.onAutoSave) callbacks.onAutoSave();
    if (this.currentCampaignIdx < CAMPAIGN_MISSIONS.length) {
      setTimeout(() => {
        if (!this.activeMission && !this.sideJobActive) this.startCampaignMission(this.currentCampaignIdx, callbacks);
      }, 4000);
    }
  }

  failCurrentMission(reason, callbacks) {
    const m = this.sideJobActive || this.activeMission;
    if (!m) return;
    if (this.sound) this.sound.playUI('alert');
    if (callbacks.notify) callbacks.notify(`MISSÃO FRACASSADA: ${reason}. Reinicie pelo Celular [P].`, 'danger');
    if (this.sideJobActive) this.sideJobActive = null;
    else { this.stage = 0; this.timer = m.timeLimit || 0; this.enemiesSpawned = false; }
  }

  getObjectiveText() {
    const m = this.sideJobActive || this.activeMission;
    if (!m) return 'Exploração Livre em Shibuya Nexus (Celular [P] para contratos)';
    let extra = '';
    if (m.type === 'race') extra = ` (${this.stage}/${m.checkpoints.length} | ${Math.ceil(this.timer)}s)`;
    else if (m.type === 'delivery') extra = this.stage === 0 ? ` — Coletar (${Math.ceil(this.timer)}s)` : ` — Entregar (${Math.ceil(this.timer)}s)`;
    else if ((m.type === 'combat_zone' || m.type === 'boss') && this.enemiesSpawned) extra = ` — Restantes: ${this.missionEnemiesRemaining}`;
    else if (m.type === 'evade_police') extra = ' — Despiste todas as estrelas!';
    return `[${m.code}] ${m.title}: ${m.subtitle}${extra}`;
  }

  update(dt, player, combat, police, callbacks, timeSec) {
    const m = this.sideJobActive || this.activeMission;
    if (!m) { this.beaconGroup.visible = false; return; }
    const target = this.getActiveTargetPos();
    if (target) {
      this.beaconGroup.visible = true;
      this.beaconGroup.position.set(target.x, 0, target.z);
      this.beaconRing.scale.setScalar(1 + Math.sin(timeSec * 4) * 0.12);
    } else this.beaconGroup.visible = false;

    if (m.timeLimit && this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) { this.failCurrentMission('Tempo esgotado', callbacks); return; }
    }

    const px = player.position.x, pz = player.position.z;
    if (m.type === 'reach' && dist2D(px, pz, m.target.x, m.target.z) < (m.radius || 5)) {
      this._completeCurrentMission(player, callbacks);
    } else if (m.type === 'reach_vehicle' && player.currentVehicle && dist2D(px, pz, m.target.x, m.target.z) < (m.radius || 16)) {
      this._completeCurrentMission(player, callbacks);
    } else if (m.type === 'race') {
      const cp = m.checkpoints[this.stage];
      if (cp && dist2D(px, pz, cp.x, cp.z) < 9.5) {
        this.stage++;
        if (this.sound) this.sound.playUI('cash');
        if (this.stage >= m.checkpoints.length) this._completeCurrentMission(player, callbacks);
        else if (callbacks.onRouteUpdate) callbacks.onRouteUpdate(m.checkpoints[this.stage].x, m.checkpoints[this.stage].z);
      }
    } else if (m.type === 'delivery') {
      if (this.stage === 0 && dist2D(px, pz, m.pickup.x, m.pickup.z) < 8) {
        this.stage = 1;
        if (this.sound) this.sound.playUI('cash');
        if (callbacks.notify) callbacks.notify('Cápsula coletada! Entregue agora!', 'cyan');
        if (callbacks.onRouteUpdate) callbacks.onRouteUpdate(m.dropoff.x, m.dropoff.z);
      } else if (this.stage === 1 && dist2D(px, pz, m.dropoff.x, m.dropoff.z) < 9.5) {
        this._completeCurrentMission(player, callbacks);
      }
    } else if (m.type === 'combat_zone' || m.type === 'boss') {
      const tag = this.sideJobActive ? 'side' : 'campaign';
      if (!this.enemiesSpawned && dist2D(px, pz, m.target.x, m.target.z) < 42) {
        this.enemiesSpawned = true;
        if (m.type === 'boss') {
          combat.spawnEnemy({ x: m.target.x, z: m.target.z, name: 'ECHO-PRIME (CHEFE)', faction: 'echo', hp: 380, damage: 13, reward: 1800, xp: 240, isBoss: true, missionTag: tag });
          for (let i = 0; i < 3; i++) {
            const ang = (i / 3) * Math.PI * 2;
            combat.spawnEnemy({ x: m.target.x + Math.cos(ang) * 7, z: m.target.z + Math.sin(ang) * 7, name: 'Guarda ECHO', faction: 'echo', hp: 100, damage: 8, missionTag: tag });
          }
        } else {
          for (let i = 0; i < m.enemyCount; i++) {
            const ang = (i / m.enemyCount) * Math.PI * 2;
            combat.spawnEnemy({ x: m.target.x + Math.cos(ang) * 7.5, z: m.target.z + Math.sin(ang) * 7.5, name: 'Agente Hostil', faction: m.faction, hp: 90, damage: 7, missionTag: tag });
          }
        }
        if (callbacks.notify) callbacks.notify('Inimigos avistados! Neutralize todos os alvos!', 'danger');
      }
      if (this.enemiesSpawned) {
        const alive = combat.enemies.filter((e) => e.alive && e.missionTag === tag);
        this.missionEnemiesRemaining = alive.length;
        if (alive.length === 0) this._completeCurrentMission(player, callbacks);
      }
    } else if (m.type === 'evade_police' && police.wantedLevel === 0) {
      this._completeCurrentMission(player, callbacks);
    }
  }
}
