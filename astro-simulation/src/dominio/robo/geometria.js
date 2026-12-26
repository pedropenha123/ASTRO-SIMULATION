/* ===== Geometria do robô montado: casco, apoios, alcance dos sensores e ângulo de rampa. ===== */
import { perfilBico } from './bico.js';
import { noRobo } from './formas.js';
import { zBase } from './pecas.js';

const NOMES_LINHA = { 1: ['m'], 2: ['e', 'd'], 3: ['e', 'm', 'd'], 4: ['ee', 'e', 'd', 'dd'], 5: ['ee', 'e', 'm', 'd', 'dd'] };

/* cantos vistos de cima: atrás esq., frente esq., frente dir., atrás dir. */
export function cantosPeca(p) {
  const meiaFrente = (p.tipo === 'bico' ? p.ponta : p.w) / 2;
  return [[-p.w / 2, -p.l / 2], [-meiaFrente, p.l / 2], [meiaFrente, p.l / 2], [p.w / 2, -p.l / 2]].map(([x, y]) => noRobo(p, x, y));
}

function cascoConvexo(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const meio = arr => {
    const h = [];
    for (const q of arr) {
      while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return meio(p).concat(meio(p.reverse()));
}

/* onde o robô encosta no chão (vista de lado): posição e raio */
export function apoios(robo) {
  const a = [];
  for (const p of robo.pecas) {
    if (p.tipo === 'roda') a.push({ y: p.y, r: p.l / 2 });
    else if (p.tipo === 'boba') a.push({ y: p.y, r: Math.min(p.w, p.h) / 2 });
    else if (p.tipo === 'esteira') { const r = p.h / 2; a.push({ y: p.y + p.l / 2 - r, r }, { y: p.y - p.l / 2 + r, r }); }
  }
  return a;
}

const SEM_APOIO = ['roda', 'boba', 'esteira'];

export function pontosBaixos(robo) {
  const out = robo.chassi.pontos.map(q => ({ y: q[1], z: robo.chassi.z, nome: 'o chassi' }));
  const NOMES = { linha: 'o sensor de linha', tracer: 'o Line Tracer', cor: 'o sensor de cor', ultra: 'o sensor de distância', garra: 'a garra', bico: 'o bico', hub: 'o hub', alca: 'a alça', bloco: 'o bloco', cil: 'o cilindro' };
  for (const p of robo.pecas) {
    if (SEM_APOIO.includes(p.tipo)) continue;
    const z = zBase(robo, p);
    if (p.tipo === 'bico') { for (const [u, v] of perfilBico(p)) out.push({ y: noRobo(p, 0, u)[1], z: z + v, nome: NOMES.bico }); continue; }
    for (const q of cantosPeca(p)) out.push({ y: q[1], z, nome: NOMES[p.tipo] });
  }
  return out;
}

/* maior rampa (em graus) que a ponta da frente (sentido 1) ou de trás (-1) aguenta sem bater */
function anguloLivre(robo, sentido) {
  const A = apoios(robo);
  if (!A.length) return { angulo: 0, peca: 'o chassi', apoio: null };
  const apoio = A.reduce((m, a) => sentido * a.y > sentido * m.y ? a : m);
  const pts = pontosBaixos(robo);
  for (let g = 1; g <= 45; g++) {
    const t = g * Math.PI / 180;
    const pe = sentido * apoio.y + apoio.r * Math.tan(t / 2);   // onde a rampa começa quando a roda encosta
    const bate = pts.find(q => q.z < (sentido * q.y - pe) * Math.tan(t) - 1e-9);
    if (bate) return { angulo: g - 1, peca: bate.nome, apoio };
  }
  return { angulo: 45, peca: null, apoio };
}

export function analisar(robo) {
  const motoras = robo.pecas.filter(p => p.tipo === 'roda' || p.tipo === 'esteira');
  const esq = motoras.filter(p => p.x < -0.5), dir = motoras.filter(p => p.x > 0.5);
  const media = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  const anda = esq.length > 0 && dir.length > 0;
  const yEixo = motoras.length ? media(motoras.map(p => p.y)) : 0;
  let bitola = anda ? media(esq.map(p => -p.x)) + media(dir.map(p => p.x)) : 15;
  if (motoras.some(p => p.tipo === 'esteira')) bitola *= 1.25;
  else if (motoras.length >= 4) bitola *= 1.35;           // 4 rodas derrapam para girar
  const diam = motoras.length ? media(motoras.map(p => p.tipo === 'esteira' ? p.h : p.l)) : 5.6;
  const vmax = anda ? Math.PI * diam * robo.rpm / 60 : 0;  // cm/s com força 100

  const linha = {};
  const tracer = robo.pecas.find(p => p.tipo === 'tracer');
  if (tracer) {                       // 10 canais juntados 2 a 2
    ['ee', 'e', 'm', 'd', 'dd'].forEach((k, i) => {
      const pts = [2 * i, 2 * i + 1].map(c => noRobo(tracer, (c / 9 - 0.5) * tracer.w * 0.9, 0)).map(([x, y]) => [x, y - yEixo]);
      linha[k] = { x: media(pts.map(q => q[0])), y: media(pts.map(q => q[1])), pts, id: tracer.id, pos: -100 + 50 * i, modelo: 'matrix' };
    });
  } else {
    const linhas = robo.pecas.filter(p => p.tipo === 'linha').sort((a, b) => a.x - b.x).slice(0, 5);
    const nomes = NOMES_LINHA[linhas.length] || [];
    linhas.forEach((p, i) => {
      linha[nomes[i]] = { x: p.x, y: p.y - yEixo, pts: [[p.x, p.y - yEixo]], id: p.id, pos: linhas.length > 1 ? -100 + 200 * i / (linhas.length - 1) : 0, modelo: p.modelo };
    });
  }
  const nLinha = Object.keys(linha).length;
  const cor = {};
  for (const p of robo.pecas.filter(p => p.tipo === 'cor')) {
    const k = p.x < 0 ? 'ce' : 'cd';
    if (!cor[k]) cor[k] = { x: p.x, y: p.y - yEixo, id: p.id, modelo: p.modelo };
  }
  const ultra = {};
  for (const p of robo.pecas.filter(p => p.tipo === 'ultra')) {
    const r = ((p.rot % 360) + 360) % 360;
    const k = r === 90 ? 'dir' : r === 270 ? 'esq' : r === 180 ? 'tras' : 'frente';
    if (!ultra[k]) ultra[k] = { x: p.x, y: p.y - yEixo, z: zBase(robo, p) + p.h / 2, ang: r * Math.PI / 180, id: p.id, modelo: p.modelo };
  }
  const todos = robo.chassi.pontos.slice();
  for (const p of robo.pecas) todos.push(...cantosPeca(p));
  const casco = cascoConvexo(todos).map(([x, y]) => [x, y - yEixo]);
  const xs = todos.map(q => q[0]), ys = todos.map(q => q[1]);
  const altura = Math.max(robo.chassi.z + robo.chassi.esp, ...robo.pecas.map(p => zBase(robo, p) + p.h), robo.corpo ? robo.corpo.altura : 0);   // o corpo importado também conta
  const frenteLinha = nLinha ? media(Object.values(linha).map(s => s.y)) : 4;
  const rampaFrente = anguloLivre(robo, 1), rampaTras = anguloLivre(robo, -1);
  return {
    anda, yEixo, bitola, diam, vmax, linha, nLinha, cor, ultra, casco, frenteLinha, rampaFrente, rampaTras,
    frenteY: Math.max(...ys) - yEixo, trasY: Math.min(...ys) - yEixo,
    largura: Math.max(...xs) - Math.min(...xs), comprimento: Math.max(...ys) - Math.min(...ys), altura,
  };
}
