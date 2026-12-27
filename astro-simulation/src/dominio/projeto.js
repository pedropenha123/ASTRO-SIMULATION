/* ===== Validação de um projeto aberto de arquivo. ===== */
import { normalizarFisica } from './configuracao/fisica.js';
import { normalizarRegras } from './configuracao/regras.js';
import { LADRILHOS } from './pista/ladrilhos.js';
import { saneMalhaPista } from './pista/malha.js';
import { PISTAS } from './pista/pistas.js';
import { BLOCOS } from './programa/blocos.js';
import { exemplo } from './programa/exemplos.js';
import { JS_MODELO } from './programa/js-padrao.js';
import { CHASSIS } from './robo/chassis.js';
import { saneCorpo } from './robo/corpo.js';
import { sanePesos, saneMedido } from './robo/peso.js';
import { MODELOS, TIPOS, peca } from './robo/pecas.js';
import { PORTAS } from './robo/portas.js';
import { novoId } from '../nucleo/ids.js';
import { clonar, limitar } from '../nucleo/matematica.js';

/* projeto de quem abre o programa pela primeira vez */
export function projetoNovo() {
  return { robo: CHASSIS.resgate.fazer(), programa: exemplo('prop'), pista: clonar(PISTAS.volta), fisica: normalizarFisica(), regras: normalizarRegras(), fonteProg: 'blocos', academia: { js: JS_MODELO, py: '' }, desafios: [] };
}

export function sanear(proj) {
  const num = (x, d, a = -500, b = 500) => Number.isFinite(+x) ? limitar(+x, a, b) : d;
  const corOk = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d;
  const txt = (s, d) => typeof s === 'string' && s.trim() ? s.slice(0, 30) : d;
  const r = proj.robo;
  const robo = {
    nome: txt(r.nome, 'Meu robô'), rpm: num(r.rpm, 185, 30, 600),
    chassi: {
      pontos: r.chassi.pontos.slice(0, 60).map(p => [num(p[0], 0, -30, 30), num(p[1], 0, -30, 30)]),
      z: num(r.chassi.z, 2.8, 0.5, 12), esp: num(r.chassi.esp, 0.4, 0.1, 3), cor: corOk(r.chassi.cor, '#4f7fb8'),
    },
    pecas: r.pecas.filter(p => Object.hasOwn(TIPOS, p.tipo)).slice(0, 80).map(p => {
      const t = TIPOS[p.tipo];
      return peca(p.tipo, num(p.x, 0, -30, 30), num(p.y, 0, -30, 30), {
        ...(typeof p.id === 'string' && /^[\w-]{1,24}$/.test(p.id) ? { id: p.id } : {}),
        rot: num(p.rot, 0, -360, 360), w: num(p.w, t.w, 0.3, 30), l: num(p.l, t.l, 0.3, 30), h: num(p.h, t.h, 0.2, 25),
        z: p.z === null || p.z === undefined ? t.z : num(p.z, 0, 0, 25), cor: corOk(p.cor, t.cor),
        ...(MODELOS[p.tipo] ? { modelo: p.modelo === 'lego' ? 'lego' : 'matrix' } : {}),
        ...(p.tipo === 'bico' ? { ponta: num(p.ponta, 5, 0.4, 30), chanfro: num(p.chanfro, 2, 0, 8) } : {}),
        ...(p.tipo === 'bico' && Array.isArray(p.perfil) && p.perfil.length >= 3 && p.perfil.length <= 12
          ? { perfil: p.perfil.map(q => [num(q && q[0], 0, -15, 15), num(q && q[1], 0, 0, 12)]) } : {}),
      });
    }),
  };
  if (robo.chassi.pontos.length < 3) throw new Error('chassi');
  const corpo = saneCorpo(r.corpo);
  if (corpo) robo.corpo = corpo;
  const pesos = sanePesos(r.pesos), medido = saneMedido(r.pesoMedidoG);
  if (pesos) robo.pesos = pesos;
  if (medido !== null) robo.pesoMedidoG = medido;
  if (r.ligacoes && typeof r.ligacoes === 'object') {
    const lig = {};
    for (const [k, v] of Object.entries(r.ligacoes)) if (/^[A-Z0-9_]{1,20}$/.test(k) && PORTAS.includes(v)) lig[k] = v;
    if (Object.keys(lig).length) robo.ligacoes = lig;
  }
  const q = proj.programa;
  const vars = q.vars.slice(0, 30).map(s => txt(s, 'valor'));
  const no = (n, prof) => {
    if (!n || prof > 25 || !Object.hasOwn(BLOCOS, n.t)) return null;
    const def = BLOCOS[n.t], o = { id: novoId(), t: n.t, f: {}, v: {} };
    for (const p of def.p) {
      if (typeof p === 'string') continue;
      if (p.f) {
        const x = n.f && n.f[p.f];
        o.f[p.f] = p.lista ? txt(x, '') : (p.o.some(k => k[0] === x) ? x : p.o[0][0]);
      } else {
        const x = n.v && n.v[p.v];
        o.v[p.v] = x && typeof x === 'object' ? no(x, prof + 1) : p.bool ? null : num(x, p.d, -1e6, 1e6);
      }
    }
    if (def.corpo) o.b = (n.b || []).map(k => no(k, prof + 1)).filter(Boolean);
    if (def.alt) o.a = (n.a || []).map(k => no(k, prof + 1)).filter(Boolean);
    return o;
  };
  const programa = {
    vars: vars.length ? vars : ['valor'],
    main: q.main.map(n => no(n, 0)).filter(Boolean),
    funcs: q.funcs.slice(0, 20).map(fn => ({ id: novoId(), nome: txt(fn.nome, 'bloco'), b: fn.b.map(n => no(n, 0)).filter(Boolean) })),
  };
  const arena = s => {
    const mapa = s.malha ? saneMalhaPista(s.malha) : null, maxC = mapa ? 14 : 8, maxR = mapa ? 14 : 6, lim = mapa ? 450 : 300;
    const pista = { nome: txt(s.nome, 'Minha pista'), cols: Math.round(num(s.cols, 6, 2, maxC)), rows: Math.round(num(s.rows, 4, 2, maxR)), angulo: Math.round(num(s.angulo, 20, 5, 25)), celulas: {} };
    if (mapa && mapa.nx * mapa.res === pista.cols * 30 && mapa.ny * mapa.res === pista.rows * 30) pista.malha = mapa;
    for (const [k, c] of Object.entries(s.celulas))
      if (/^\d,\d$/.test(k) && Object.hasOwn(LADRILHOS, c.t)) pista.celulas[k] = { t: c.t, rot: Math.round(num(c.rot, 0, 0, 3)) };
    const cn = s.cenario;
    if (cn && typeof cn === 'object') {
      const ret = o => ({ x: num(o && o.x, 0, 0, lim), y: num(o && o.y, 0, 0, lim), w: num(o && o.w, 10, 1, lim), h: num(o && o.h, 10, 1, lim) });
      pista.cenario = {
        partida: { x: num(cn.partida && cn.partida.x, 20, 0, lim), y: num(cn.partida && cn.partida.y, 20, 0, lim), graus: num(cn.partida && cn.partida.graus, 0, -360, 360) },
        paredes: cn.paredes !== false,
        obstaculos: (Array.isArray(cn.obstaculos) ? cn.obstaculos : []).slice(0, mapa ? 400 : 40).map(ret),
        vitimas: (Array.isArray(cn.vitimas) ? cn.vitimas : []).slice(0, 30).map(v => ({ x: num(v && v.x, 0, 0, lim), y: num(v && v.y, 0, 0, lim), tipo: v && v.tipo === 'morta' ? 'morta' : 'viva' })),
        zona: cn.zona ? ret(cn.zona) : null,
      };
    }
    return pista;
  };
  const saida = { robo, programa, pista: arena(proj.pista), fisica: normalizarFisica(proj.fisica), regras: normalizarRegras(proj.regras), fonteProg: proj.fonteProg === 'js' || proj.fonteProg === 'py' ? proj.fonteProg : 'blocos' };
  const ac = proj.academia && typeof proj.academia === 'object' ? proj.academia : {};
  saida.academia = { js: typeof ac.js === 'string' ? ac.js.slice(0, 20000) : '', py: typeof ac.py === 'string' ? ac.py.slice(0, 20000) : '', exercicios: {} };
  if (ac.exercicios && typeof ac.exercicios === 'object')
    for (const [k, v] of Object.entries(ac.exercicios).slice(0, 30)) if (/^[\w-]{1,24}$/.test(k) && typeof v === 'string') saida.academia.exercicios[k] = v.slice(0, 5000);
  if (proj.minha) saida.minha = arena(proj.minha);
  const desafio = d => {
    if (!d || typeof d !== 'object') return null;
    try {
      const cr = d.criterios && typeof d.criterios === 'object' ? d.criterios : {};
      return {
        id: typeof d.id === 'string' && /^[\w-]{1,24}$/.test(d.id) ? d.id : novoId(), nome: txt(d.nome, 'Desafio'), objetivo: typeof d.objetivo === 'string' ? d.objetivo.slice(0, 400) : '',
        nivel: ['basico', 'intermediario', 'avancado'].includes(d.nivel) ? d.nivel : 'basico', pista: arena(d.pista),
        tempoMax: num(d.tempoMax, 120, 30, 1800), ruido: !!d.ruido, fisica: d.fisica === 'realista' ? 'realista' : 'basica', colisao: d.colisao === 'registrar' ? 'registrar' : 'falha',
        vitimaViva: num(d.vitimaViva, 30, 0, 200), vitimaMorta: num(d.vitimaMorta, 20, 0, 200),
        criterios: { chegou: !!cr.chegou, semFalha: !!cr.semFalha, semColisao: !!cr.semColisao, pontos: !!cr.pontos, resgatadas: Math.round(num(cr.resgatadas, 0, 0, 30)), tempo: num(cr.tempo, 0, 0, 1800) },
      };
    } catch (e) { return null; }
  };
  saida.desafios = (Array.isArray(proj.desafios) ? proj.desafios : []).slice(0, 40).map(desafio).filter(Boolean);
  return saida;
}

/* confere uma lista de desafios (importada de arquivo ou guardada) usando as mesmas regras do projeto */
export function saneDesafios(lista) {
  return sanear({ robo: CHASSIS.resgate.fazer(), programa: { vars: [], funcs: [], main: [] }, pista: PISTAS.volta, desafios: lista }).desafios;
}

/* confere a pista, as regras e a física de um desafio de sala com as mesmas regras de um projeto aberto de arquivo (lança erro se a pista for inválida) */
export function saneCenarioDeSala(d) {
  const p = sanear({ robo: CHASSIS.resgate.fazer(), programa: { vars: [], funcs: [], main: [] }, pista: d.pista, regras: d.regras, fisica: d.fisica });
  return { pista: p.pista, regras: p.regras, fisica: p.fisica };
}
