// Circular Radar Minimap & Interactive Full Map for SHIBUYA NEXUS (NEO TOKYO 2099)
import { BLOCK_SIZE, POIS, computeStreetRoute } from '../world/districts.js';

export class MapRenderer {
  constructor() {
    this.miniCanvas = null;
    this.miniCtx = null;
    this.fullCanvas = null;
    this.fullCtx = null;
    this.gpsTarget = null;
    this.gpsRoute = [];
    this.fullMapScale = 1.4;
    this.fullMapCenter = null;
  }

  bindCanvases(miniCanvas, fullCanvas) {
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    this.fullCanvas = fullCanvas;
    this.fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;
  }

  setGpsTarget(x, z, label = 'Destino GPS', playerPos = null) {
    this.gpsTarget = { x, z, label };
    if (playerPos) this.gpsRoute = computeStreetRoute(playerPos.x, playerPos.z, x, z);
  }

  clearGps() {
    this.gpsTarget = null;
    this.gpsRoute = [];
  }

  updateRoute(playerPos) {
    if (!this.gpsTarget) { this.gpsRoute = []; return; }
    if (Math.hypot(playerPos.x - this.gpsTarget.x, playerPos.z - this.gpsTarget.z) < 8) {
      this.gpsTarget = null;
      this.gpsRoute = [];
      return;
    }
    this.gpsRoute = computeStreetRoute(playerPos.x, playerPos.z, this.gpsTarget.x, this.gpsTarget.z);
  }

  renderMinimap(game) {
    const ctx = this.miniCtx;
    if (!ctx) return;
    const w = this.miniCanvas.width, h = this.miniCanvas.height;
    const cx = w * 0.5, cy = h * 0.5;
    const scale = 0.95;
    const px = game.player.position.x, pz = game.player.position.z;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#070d1d';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(game.player.camYaw);

    ctx.strokeStyle = 'rgba(120, 160, 210, 0.36)';
    ctx.lineWidth = 7;
    for (const v of [-64, 0, 64]) {
      const rx = (v - px) * scale;
      ctx.beginPath(); ctx.moveTo(rx, -h); ctx.lineTo(rx, h); ctx.stroke();
      const rz = (v - pz) * scale;
      ctx.beginPath(); ctx.moveTo(-w, rz); ctx.lineTo(w, rz); ctx.stroke();
    }

    if (this.gpsRoute.length > 1) {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      this.gpsRoute.forEach((pt, idx) => {
        const rx = (pt.x - px) * scale, ry = (pt.z - pz) * scale;
        if (idx === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      });
      ctx.stroke();
    }

    for (const poi of POIS) {
      const rx = (poi.doorX - px) * scale, ry = (poi.doorZ - pz) * scale;
      if (Math.hypot(rx, ry) > w * 0.55) continue;
      ctx.fillStyle = poi.color;
      ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    for (const v of game.trafficNpcs.vehicles) {
      if (v.driver === 'player') continue;
      const rx = (v.position.x - px) * scale, ry = (v.position.z - pz) * scale;
      if (Math.hypot(rx, ry) > w * 0.52) continue;
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }

    ctx.fillStyle = '#ef4444';
    for (const e of game.combat.enemies) {
      if (!e.alive) continue;
      ctx.beginPath(); ctx.arc((e.position.x - px) * scale, (e.position.z - pz) * scale, 4, 0, Math.PI * 2); ctx.fill();
    }

    const polCol = Math.floor(performance.now() / 220) % 2 === 0 ? '#ef4444' : '#38bdf8';
    ctx.fillStyle = polCol;
    for (const u of game.police.units) {
      if (!u.alive) continue;
      ctx.beginPath(); ctx.arc((u.position.x - px) * scale, (u.position.z - pz) * scale, 4.2, 0, Math.PI * 2); ctx.fill();
    }

    const mt = game.missions.getActiveTargetPos();
    if (mt) {
      let rx = (mt.x - px) * scale, ry = (mt.z - pz) * scale;
      const d = Math.hypot(rx, ry), maxR = cx - 10;
      if (d > maxR) { rx = (rx / d) * maxR; ry = (ry / d) * maxR; }
      ctx.fillStyle = '#ffe600';
      ctx.beginPath(); ctx.arc(rx, ry, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();

    const nAng = game.player.camYaw - Math.PI / 2;
    ctx.fillStyle = '#ff2a85';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx + Math.cos(nAng) * (cx - 12), cy + Math.sin(nAng) * (cy - 12) + 4);
  }

  renderFullMap(game) {
    const ctx = this.fullCtx;
    if (!ctx) return;
    const w = this.fullCanvas.width, h = this.fullCanvas.height;
    const cx = w * 0.5, cy = h * 0.5;
    const scale = Math.min(w, h) / 310;
    this.fullMapScale = scale;
    this.fullMapCenter = { cx, cy };

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#080e1f';
    ctx.fillRect(0, 0, w, h);

    // City architectural blocks
    ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    for (const bx of [-96, -32, 32, 96]) {
      for (const bz of [-96, -32, 32, 96]) {
        const s = 44 * scale;
        ctx.fillRect(cx + bx * scale - s / 2, cy + bz * scale - s / 2, s, s);
        ctx.strokeRect(cx + bx * scale - s / 2, cy + bz * scale - s / 2, s, s);
      }
    }

    // Main Shibuya Avenues
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 10;
    for (const v of [-64, 0, 64]) {
      ctx.beginPath(); ctx.moveTo(cx + v * scale, cy - 140 * scale); ctx.lineTo(cx + v * scale, cy + 140 * scale); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 140 * scale, cy + v * scale); ctx.lineTo(cx + 140 * scale, cy + v * scale); ctx.stroke();
    }

    // GPS Route
    if (this.gpsRoute.length > 1) {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      this.gpsRoute.forEach((pt, idx) => {
        const rx = cx + pt.x * scale, ry = cy + pt.z * scale;
        if (idx === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
      });
      ctx.stroke();
    }

    // POIs
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    for (const poi of POIS) {
      const rx = cx + poi.doorX * scale, ry = cy + poi.doorZ * scale;
      ctx.fillStyle = poi.color;
      ctx.beginPath(); ctx.arc(rx, ry, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(poi.name, rx, ry - 10);
    }

    const mt = game.missions.getActiveTargetPos();
    if (mt) {
      const rx = cx + mt.x * scale, ry = cy + mt.z * scale;
      ctx.fillStyle = '#ffe600';
      ctx.beginPath(); ctx.arc(rx, ry, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillText('★ MISSÃO', rx, ry + 19);
    }

    const prx = cx + game.player.position.x * scale, pry = cy + game.player.position.z * scale;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(prx, pry, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  screenToWorldOnFullMap(canvasX, canvasY) {
    if (!this.fullMapCenter) return { x: 0, z: 0 };
    return {
      x: (canvasX - this.fullMapCenter.cx) / this.fullMapScale,
      z: (canvasY - this.fullMapCenter.cy) / this.fullMapScale,
    };
  }
}
