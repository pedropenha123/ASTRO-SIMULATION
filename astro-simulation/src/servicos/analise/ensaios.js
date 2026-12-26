/* ===== Ensaios de diagnóstico (reta, curva, aceleração, sensores) rodados no simulador. ===== */
import { N, comIds } from '../../dominio/programa/exemplos.js';
import { LARGURA_LINHA } from '../../nucleo/constantes.js';
import { Est, angDif, mulberry32 } from '../../nucleo/matematica.js';
import { criarRegistro } from './registro.js';
import { Sim } from '../../simulacao/sim.js';

export const ARENA_ENSAIO = { nome: 'Arena de ensaio', cols: 8, rows: 4, angulo: 20, celulas: {},
  cenario: { partida: { x: 20, y: 60, graus: 90 }, paredes: false, obstaculos: [], vitimas: [], zona: null } };

export const progDe = (...main) => comIds({ vars: [], funcs: [], main });

const rodarSim = (sim, maxT) => { while (!sim.fim && !sim.falha && sim.t < maxT) sim.step(0.005); return sim; };

export const semente = n => mulberry32(1000 + n);

export const Diag = {
  /* resposta do motor: força 100 por 3 s */
  motores(robo, fisica) {
    const sim = new Sim(robo, ARENA_ENSAIO, progDe(N('mover', { dir: 'frente' }, { forca: 100 }), N('esperar', {}, { s: 4 })), { fisica });
    const curva = []; let t90 = null, aPico = 0, vAnt = 0;
    while (sim.t < 3) {
      sim.step(0.005);
      const v = (sim.vl + sim.vr) / 2;
      aPico = Math.max(aPico, (v - vAnt) / 0.005); vAnt = v;
      if (t90 === null && v >= 0.9 * sim.g.vmax) t90 = sim.t;
      if (Math.round(sim.t * 200) % 10 === 0) curva.push([+sim.t.toFixed(2), +v.toFixed(1)]);
    }
    const v = (sim.vl + sim.vr) / 2, x = sim.x - ARENA_ENSAIO.cenario.partida.x;
    return { vmaxTeorica: sim.g.vmax, vmaxMedida: v, pct: sim.g.vmax ? v / sim.g.vmax * 100 : 0, t90, aPico, curva, derrapando: sim.estat.derrapando, saturado: sim.estat.saturado,
      distancia3s: x, desvioLateral: sim.y - ARENA_ENSAIO.cenario.partida.y };
  },
  /* reta de 100 cm: quanto andou de verdade e quanto desviou para o lado */
  reta(robo, fisica, cm = 100) {
    const sim = new Sim(robo, ARENA_ENSAIO, progDe(N('andarCm', { dir: 'frente' }, { cm })), { fisica });
    const p0 = ARENA_ENSAIO.cenario.partida;
    rodarSim(sim, 20);
    const dx = sim.x - p0.x, dy = sim.y - p0.y;
    return { alvo: cm, odometro: sim.odom, real: Math.hypot(dx, dy), erro: Math.hypot(dx, dy) - cm, desvioLateral: dy, curvaGraus: angDif(sim.th * 180 / Math.PI, 90), tempo: sim.t };
  },
  /* curvas por giroscópio/odometria: quanto girou de verdade para cada ângulo pedido */
  curvas(robo, fisica, angulos = [45, 90, 180, 360]) {
    return angulos.map(alvo => {
      const sim = new Sim(robo, ARENA_ENSAIO, progDe(N('virar', { lado: 'dir' }, { graus: alvo })), { fisica });
      const t0 = sim.th * 180 / Math.PI; let acum = 0, ant = t0;
      while (!sim.fim && !sim.falha && sim.t < 30 && !(sim.programaFim && sim.t > 0.3 && Math.abs(sim.vl) + Math.abs(sim.vr) < 0.1)) {
        sim.step(0.005);
        const a = sim.th * 180 / Math.PI; acum += angDif(a, ant); ant = a;
      }
      return { alvo, medido: acum, erro: acum - alvo, tempo: sim.t };
    });
  },
  /* sensores de linha: o que cada um lê quando a linha passa a cada deslocamento lateral */
  sensoresLinha(robo, fisica) {
    const arena = { nome: 'linha', cols: 3, rows: 3, angulo: 20, celulas: { '1,1': { t: 'reta', rot: 0 } } };
    const sim = new Sim(robo, arena, progDe(), { fisica });
    const ks = ['ee', 'e', 'm', 'd', 'dd'].filter(k => sim.g.linha[k]);
    const passo = 0.2, lim = 12, perfil = [];
    for (let off = -lim; off <= lim + 1e-9; off += passo) {
      sim.x = 45 + off; sim.y = 45 - sim.g.frenteLinha / 2; sim.th = 0;
      const luz = {}; for (const k of ks) luz[k] = sim.luz(k);
      perfil.push({ off: +off.toFixed(1), luz, pos: sim.posLinha(), algum: ks.some(k => luz[k] < 50) });
    }
    // trechos em que a linha existe mas nenhum sensor a vê
    const cego = []; let ini = null;
    for (const p of perfil) {
      if (!p.algum && Math.abs(p.off) <= Math.max(...ks.map(k => Math.abs(sim.g.linha[k].x))) + 1) { if (ini === null) ini = p.off; }
      else if (ini !== null) { cego.push([ini, p.off - passo]); ini = null; }
    }
    if (ini !== null) cego.push([ini, perfil[perfil.length - 1].off]);
    const xs = ks.map(k => sim.g.linha[k].x).sort((a, b) => a - b), folgas = xs.slice(1).map((x, i) => +(x - xs[i]).toFixed(2));
    return { sensores: ks, xs: ks.map(k => +sim.g.linha[k].x.toFixed(2)), perfil, cego, folgaMax: folgas.length ? Math.max(...folgas) : 0, folgas, larguraLinha: LARGURA_LINHA, alcance: xs.length ? xs[xs.length - 1] - xs[0] : 0 };
  },
  /* ultrassom: erro de leitura a distâncias conhecidas (com ruído ligado) */
  ultrassom(robo, fisica, n = 40) {
    const base = robo.pecas.find(p => p.tipo === 'ultra');
    if (!base) return null;
    const linhas = [];
    for (const d of [5, 10, 20, 40, 80, 150]) {
      const sim = new Sim(robo, ARENA_ENSAIO, progDe(), { fisica, ruido: true, rand: semente(d) });
      sim.x = 20; sim.y = 60; sim.th = Math.PI / 2;
      const s = sim.g.ultra.frente, ox = sim.x + s.y;           // posição do sensor, olhando para +x
      sim.obstaculos = [[ox + d, 40, 3, 40]];
      const lidas = Array.from({ length: n }, () => sim.dist('frente'));
      linhas.push({ real: d, media: Est.media(lidas), desvio: Est.desvio(lidas), erro: Est.media(lidas) - d });
    }
    return linhas;
  },
  /* cor: a que distância da linha o sensor ainda vê o marcador verde */
  sensoresCor(robo, fisica) {
    const arena = { nome: 'verde', cols: 3, rows: 3, angulo: 20, celulas: { '1,1': { t: 'verdeD', rot: 0 } } };
    const sim = new Sim(robo, arena, progDe(), { fisica }), res = {};
    for (const k of ['ce', 'cd']) {
      const s = sim.g.cor[k]; if (!s) continue;
      const vistos = [];
      for (let off = -8; off <= 8; off += 0.1) {
        sim.th = 0; sim.x = 45 + off; sim.y = 47 + s.y;                      // sensor sobre a faixa do verde, 2 cm antes do cruzamento
        if (sim.cor(k) === 'verde') vistos.push(+off.toFixed(1));
      }
      const j = vistos.length ? [Math.min(...vistos), Math.max(...vistos)] : null;
      res[k] = { x: s.x, janela: j, centrado: !!j && j[0] <= 0 && j[1] >= 0 };
    }
    return res;
  },
  /* uma execução completa (sem tela) com ruído e semente próprios */
  um(robo, pista, prog, i, opc = {}) {
    const sim = new Sim(robo, pista, prog, { fisica: opc.fisica, regras: opc.regras, ruido: opc.ruido !== false, rand: semente(i), gravar: true, passoGravacao: 0.1 });
    if (sim.erroPrograma) throw new Error(sim.erroPrograma);
    // com reposição automática, como numa prova: o lote mede o programa, não a sorte de uma única tentativa
    const max = opc.maxT || sim.regras.tempoMax;
    while (!sim.fim && !sim.falha && sim.t < max) {
      sim.step(0.005);
      if (sim.erroPrograma && !sim.falha) sim.falhar('erro no programa: ' + sim.erroPrograma);
    }
    return criarRegistro(sim, { contexto: 'diagnostico', rotulo: opc.rotulo || 'lote ' + (i + 1) });
  },
  /* várias execuções do mesmo programa, com ruído e sementes diferentes */
  lote(robo, pista, prog, n, opc = {}, aoTerminar) {
    const saidas = [];
    for (let i = 0; i < n; i++) {
      const rec = Diag.um(robo, pista, prog, i, Object.assign({}, opc, { rotulo: 'lote ' + (i + 1) + '/' + n }));
      saidas.push(rec);
      if (aoTerminar) aoTerminar(i + 1, rec);
    }
    return saidas;
  },
  resumoLote(regs) {
    const ok = regs.filter(r => !r.resultado.falha && r.resultado.fim !== 'tempo' && r.resultado.fim !== 'programa');
    const tempos = regs.map(r => r.resultado.tempo), pts = regs.map(r => r.resultado.pontos);
    const falhas = {}; regs.forEach(r => { if (r.resultado.falha) { const k = r.resultado.falha.replace(/\d+°/, 'N°').slice(0, 60); falhas[k] = (falhas[k] || 0) + 1; } });
    const met = k => regs.map(r => r.metricas[k]).filter(x => typeof x === 'number');
    return { n: regs.length, sucesso: ok.length, taxa: regs.length ? ok.length / regs.length * 100 : 0, tempoMedio: Est.media(tempos), tempoDesvio: Est.desvio(tempos), tempoMin: Est.min(tempos),
      pontosMedio: Est.media(pts), pontosMin: Est.min(pts), pontosMax: Est.max(pts), falhas, erroRMS: Est.media(met('erroRMS')), pctForaLinha: Est.media(met('pctForaLinha')), oscilacoes: Est.media(met('oscilacoes')), velMedia: Est.media(met('velMedia')) };
  },
};
