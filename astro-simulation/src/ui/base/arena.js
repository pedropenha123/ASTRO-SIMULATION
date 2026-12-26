/* ===== Desenho da arena (ladrilhos, cenário e robô) em canvas. ===== */
import { LADRILHOS } from '../../dominio/pista/ladrilhos.js';
import { LADRILHO, LARGURA_LINHA } from '../../nucleo/constantes.js';
import { RAIO_VITIMA } from '../../simulacao/auxiliares.js';
import { hidratarPista } from '../../servicos/analise/anexos.js';
import { desenharMalha } from './arena-malha.js';

/* rampa vista de cima: mais clara quanto mais alta; setinhas apontam para cima */
function desenharRampa(c, def) {
  if (def.alto) c.fillStyle = '#a9bbc6';
  else {
    const g = c.createLinearGradient(0, 15, 0, -15);
    g.addColorStop(0, def.rampa > 0 ? '#e8eef2' : '#a9bbc6'); g.addColorStop(1, def.rampa > 0 ? '#a9bbc6' : '#e8eef2');
    c.fillStyle = g;
  }
  c.fillRect(-15, -15, 30, 30);
  if (def.rampa) {
    c.strokeStyle = 'rgba(70,88,100,.55)'; c.lineWidth = 0.5; c.lineJoin = 'miter';
    for (const y of [-9, 0, 9]) {
      const s = def.rampa > 0 ? 1 : -1;
      c.beginPath(); c.moveTo(-5.5, y + 2.2 * s); c.lineTo(-8, y); c.lineTo(-10.5, y + 2.2 * s); c.stroke();
      c.beginPath(); c.moveTo(5.5, y + 2.2 * s); c.lineTo(8, y); c.lineTo(10.5, y + 2.2 * s); c.stroke();
    }
  }
  c.fillStyle = '#56626c';
  c.fillRect(-15, -15, 1.1, 30); c.fillRect(13.9, -15, 1.1, 30);     // guardas laterais
}

export function desenharLadrilho(c, cel, ang = 20) {
  const def = LADRILHOS[cel.t];
  c.save();
  c.rotate(cel.rot * Math.PI / 2);
  if (def.rampa !== undefined) desenharRampa(c, def);
  c.strokeStyle = '#111'; c.lineWidth = LARGURA_LINHA; c.lineJoin = 'round';
  c.lineCap = 'butt';
  for (const l of def.linhas) {
    c.beginPath();
    l.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    c.stroke();
  }
  if (cel.t === 'curvaS') { c.fillStyle = '#111'; c.beginPath(); c.arc(5, 0, 1, 0, 7); c.fill(); }
  for (const m of def.marcas || []) { c.fillStyle = m.c === 'verde' ? '#0f9d4f' : '#d62a1e'; c.fillRect(...m.r); }
  for (const b of def.lombadas || []) {
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(b[0] + 0.5, b[1] + 0.5, b[2], b[3]);
    c.fillStyle = 'rgba(235,238,240,.82)'; c.fillRect(...b);
    c.strokeStyle = '#98a1a9'; c.lineWidth = 0.25; c.strokeRect(...b);
  }
  if (def.obstaculo) {
    const o = def.obstaculo;
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(o[0] + 1.2, o[1] + 1.2, o[2], o[3]);
    c.fillStyle = '#a4553a'; c.fillRect(...o);
    c.fillStyle = '#bd6b4c'; c.fillRect(o[0] + 1.2, o[1] + 1.2, o[2] - 2.4, o[3] - 2.4);
  }
  c.restore();
}

function desenharCenario(c, pista, s) {
  const cen = pista.cenario;
  if (!cen) return;
  const W = pista.cols * LADRILHO, H = pista.rows * LADRILHO;
  if (cen.zona) {
    const z = cen.zona;
    c.fillStyle = 'rgba(15,157,88,.2)'; c.fillRect(z.x, z.y, z.w, z.h);
    c.strokeStyle = '#0f9d58'; c.lineWidth = 0.6; c.setLineDash([2, 1.4]); c.strokeRect(z.x, z.y, z.w, z.h); c.setLineDash([]);
    c.fillStyle = '#0a6b3b'; c.font = '600 3px sans-serif'; c.textAlign = 'left'; c.fillText('ÁREA DE RESGATE', z.x + 1.5, z.y + 4);
  }
  for (const o of cen.obstaculos) { c.fillStyle = '#7b858d'; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = '#1d2328'; c.lineWidth = 0.5; c.strokeRect(o.x, o.y, o.w, o.h); }
  if (cen.paredes) { c.strokeStyle = '#15191d'; c.lineWidth = 1.6; c.strokeRect(0.8, 0.8, W - 1.6, H - 1.6); }
  const vit = s && s.vitimas ? s.vitimas : cen.vitimas.map(v => ({ x: v.x, y: v.y, tipo: v.tipo, st: 'livre' }));
  for (const v of vit) {
    c.globalAlpha = v.st === 'resgatada' ? 0.45 : 1;
    c.beginPath(); c.arc(v.x, v.y, RAIO_VITIMA, 0, 7);
    c.fillStyle = v.tipo === 'morta' ? '#15191d' : '#e4e9ed'; c.fill(); c.lineWidth = 0.45; c.strokeStyle = v.tipo === 'morta' ? '#e4e9ed' : '#15191d'; c.stroke();
    c.globalAlpha = 1;
  }
  if ((!s || s.t === 0) && !Object.values(pista.celulas).some(q => q.t === 'partida')) {   // seta da partida (só na sala sem ladrilho de partida)
    c.save(); c.translate(cen.partida.x, cen.partida.y); c.rotate(cen.partida.graus * Math.PI / 180);
    c.fillStyle = 'rgba(184,74,0,.75)'; c.beginPath(); c.moveTo(0, -5); c.lineTo(3, 1); c.lineTo(-3, 1); c.closePath(); c.fill(); c.restore();
  }
}

/* desenha a arena (ladrilhos, cenário e rastro) num contexto qualquer: usado aqui, no replay e nas comparações */
export function pintarArena(c, pistaOrig, s, opc = {}) {
  const pista = hidratarPista(pistaOrig);
  c.fillStyle = '#fbfbf9';
  c.fillRect(0, 0, pista.cols * LADRILHO, pista.rows * LADRILHO);
  if (pista.malha) desenharMalha(c, pista.malha);
  else {
    c.strokeStyle = '#d5d9d6'; c.lineWidth = 0.35;
    for (let col = 0; col < pista.cols; col++) for (let r = 0; r < pista.rows; r++) c.strokeRect(col * LADRILHO, r * LADRILHO, LADRILHO, LADRILHO);
    if (pista.malhaRef) { c.fillStyle = '#6b747c'; c.font = '600 4px sans-serif'; c.textAlign = 'left'; c.fillText('Mapa importado não está mais guardado neste navegador.', 4, 8); }
  }
  for (const [key, cel] of Object.entries(pista.celulas)) {
    const [col, r] = key.split(',').map(Number);
    if (col >= pista.cols || r >= pista.rows) continue;
    c.save();
    c.translate((col + 0.5) * LADRILHO, (r + 0.5) * LADRILHO);
    desenharLadrilho(c, cel, pista.angulo);
    c.restore();
    if (cel.t === 'partida') {
      c.fillStyle = '#6b747c'; c.font = '600 3.4px sans-serif'; c.textAlign = 'left';
      c.fillText('PARTIDA', col * LADRILHO + 2, (r + 1) * LADRILHO - 2.5);
    }
    const dd = LADRILHOS[cel.t];
    if (dd.rampa !== undefined) {
      const txt = dd.rampa ? (dd.rampa > 0 ? 'sobe ' : 'desce ') + pista.angulo + '°' : 'topo';
      c.font = '600 3.4px sans-serif'; c.textAlign = 'left';
      c.fillStyle = 'rgba(251,251,249,.88)'; c.fillRect(col * LADRILHO + 1.6, r * LADRILHO + 1.6, c.measureText(txt).width + 1.6, 4.6);
      c.fillStyle = '#34424c'; c.fillText(txt, col * LADRILHO + 2.4, r * LADRILHO + 5.2);
    }
  }
  desenharCenario(c, pista, s);
  const rastros = opc.rastros || (s && s.rastro && s.rastro.length > 1 ? [{ pts: s.rastro, cor: 'rgba(232,100,12,.55)' }] : []);
  for (const r of rastros) {
    c.strokeStyle = r.cor; c.lineWidth = r.largura || 0.7; c.lineJoin = 'round';
    c.beginPath();
    r.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]));
    c.stroke();
  }
}

export function desenharRobo(ctx, sim) {
  const r = sim.robo, g = sim.g;
  ctx.save();
  ctx.translate(sim.x, sim.y);
  ctx.rotate(sim.th);
  const y = v => -(v - g.yEixo);
  const ret = (p, cor, dx = 0, dy = 0, w = p.w, l = p.l) => {
    ctx.save(); ctx.translate(p.x, y(p.y)); ctx.rotate(p.rot * Math.PI / 180);
    ctx.fillStyle = cor; ctx.fillRect(dx - w / 2, dy - l / 2, w, l); ctx.restore();
  };
  for (const p of r.pecas) if (p.tipo === 'roda' || p.tipo === 'esteira') ret(p, p.cor);
  ctx.beginPath();
  r.chassi.pontos.forEach((p, i) => i ? ctx.lineTo(p[0], y(p[1])) : ctx.moveTo(p[0], y(p[1])));
  ctx.closePath();
  ctx.globalAlpha = 0.72; ctx.fillStyle = r.chassi.cor; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#1d2328'; ctx.lineWidth = 0.45; ctx.stroke();
  for (const p of r.pecas) {
    if (['roda', 'esteira', 'boba', 'linha', 'cor'].includes(p.tipo)) continue;
    if (p.tipo === 'bico') {
      ctx.save(); ctx.translate(p.x, y(p.y)); ctx.rotate(p.rot * Math.PI / 180);
      ctx.beginPath();
      [[-p.w / 2, -p.l / 2], [-p.ponta / 2, p.l / 2], [p.ponta / 2, p.l / 2], [p.w / 2, -p.l / 2]].forEach(([dx, dy], i) => i ? ctx.lineTo(dx, -dy) : ctx.moveTo(dx, -dy));
      ctx.closePath(); ctx.fillStyle = p.cor; ctx.fill(); ctx.restore();
    } else if (p.tipo === 'garra') {
      const abre = sim.garraAberta ? 0 : 1.6;
      ret(p, p.cor, -p.w / 2 + 0.5 + abre, -0.6, 0.9, p.l - 1.2);
      ret(p, p.cor, p.w / 2 - 0.5 - abre, -0.6, 0.9, p.l - 1.2);
      ret(p, '#3a4147', 0, p.l / 2 - 0.8, p.w * 0.6, 1.6);
    } else ret(p, p.cor);
  }
  const ponto = (s, cor, raio) => { ctx.beginPath(); ctx.arc(s.x, -s.y, raio, 0, 7); ctx.fillStyle = cor; ctx.fill(); ctx.lineWidth = 0.25; ctx.strokeStyle = '#1d2328'; ctx.stroke(); };
  for (const k in g.linha) for (const q of g.linha[k].pts) ponto({ x: q[0], y: q[1] }, sim.corSensor({ x: q[0], y: q[1] }) === 'preto' ? '#111' : '#fff', g.linha[k].pts.length > 1 ? 0.5 : 0.75);
  const CORES = { preto: '#111', branco: '#fff', verde: '#17c964', vermelho: '#ff3b2f' };
  for (const k in g.cor) ponto(g.cor[k], CORES[sim.cor(k)], 0.95);
  for (const k in g.ultra) {
    const d = sim.dist(k);
    if (d >= 60) continue;
    const s = g.ultra[k];
    ctx.beginPath(); ctx.moveTo(s.x, -s.y); ctx.lineTo(s.x + Math.sin(s.ang) * d, -s.y - Math.cos(s.ang) * d);
    ctx.strokeStyle = 'rgba(28,120,184,.7)'; ctx.lineWidth = 0.5; ctx.setLineDash([1.4, 1]); ctx.stroke(); ctx.setLineDash([]);
  }
  if (sim.led) { ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, 7); ctx.fillStyle = '#ffd21f'; ctx.fill(); }
  ctx.restore();
}
