/* ===== Comparação de duas execuções gravadas: o que mudou, onde elas se separam e quem foi melhor em cada medida. ===== */
import { criarInterpolador, temTraco } from './reproducao.js';
import { concluiu } from './estatisticas.js';
import { metricasDe } from './registro.js';

/* chave, rótulo, casas decimais e o que é "melhor": 'max'/'min' (vale sempre que pista e regras são as mesmas), 'qmax'/'qmin' e 'tempo' (só valem se as duas
   terminaram do mesmo jeito, senão um robô parado na linha pareceria "melhor" no erro de linha) ou null (só informa) */
export const METRICAS_COMPARACAO = [
  ['pontos', 'Pontos', 0, 'max'], ['tempo', 'Tempo (s)', 1, 'tempo'], ['falhas', 'Falhas', 0, 'min'], ['colisoes', 'Colisões', 0, 'min'], ['reposicoes', 'Reposições', 0, 'min'],
  ['pontosPorMin', 'Pontos por minuto', 1, 'qmax'], ['distancia', 'Distância percorrida (cm)', 0, null], ['velMedia', 'Velocidade média em movimento (cm/s)', 1, null],
  ['velMax', 'Velocidade máxima (cm/s)', 1, null], ['tempoParado', 'Tempo parado (s)', 1, 'qmin'], ['pctForaLinha', 'Tempo fora da linha (%)', 1, 'qmin'],
  ['erroRMS', 'Erro de linha RMS (cm)', 2, 'qmin'], ['erroMax', 'Erro de linha máximo (cm)', 1, 'qmin'], ['oscilacoes', 'Correções por segundo', 2, 'qmin'],
];

const FISICA_ROT = {
  modo: 'Modo da física', massa: 'Massa (kg)', atritoPiso: 'Atrito do piso', atritoRolamento: 'Atrito de rolamento', forcaMotor: 'Força do motor', tau: 'Atraso do motor (s)',
  restituicao: 'Restituição nas batidas', difMotores: 'Diferença entre motores (%)', ruidoLinha: 'Ruído do sensor de linha', ruidoUltra: 'Ruído do ultrassônico (cm)',
  derivaGiro: 'Deriva do giroscópio', ruidoGiro: 'Ruído do giroscópio',
};
/* no modo básico o robô não tem massa nem atrito: esses ajustes não mudam a execução */
const SO_REALISTA = ['massa', 'atritoPiso', 'atritoRolamento', 'forcaMotor', 'restituicao'];
const REGRAS_ROT = {
  nome: 'Regras da prova', tempoMax: 'Tempo máximo (s)', rodadas: 'Rodadas', bonusChegada: 'Bônus de chegada', penalFalha: 'Desconto por falha', penalReposicao: 'Desconto por reposição',
  penalColisao: 'Desconto por colisão', bonusTempo: 'Bônus por segundo restante', colisao: 'Colisão', reposicoes: 'Reposições permitidas', vitimaViva: 'Pontos da vítima viva',
  vitimaMorta: 'Pontos da vítima morta', checkpoints: 'Checkpoints 5/3/1', multResgate: 'Multiplicador do resgate', multViva: 'Multiplicador da vítima viva',
  multMorta: 'Multiplicador da vítima morta', descartarMenor: 'Descartar a menor rodada',
};
const ROBO_ROT = [['largura', 'Largura do robô (cm)'], ['bitola', 'Bitola (cm)'], ['diam', 'Diâmetro das rodas (cm)'], ['rpm', 'Rotação dos motores (rpm)'], ['vmax', 'Velocidade máxima (cm/s)']];

const txt = v => v === undefined || v === null || v === '' ? '—' : typeof v === 'boolean' ? (v ? 'sim' : 'não') : String(v).replace('.', ',');
/* ids de peças são sorteados a cada montagem: duas montagens iguais têm ids diferentes, então não contam */
const semId = (k, v) => k === 'id' ? undefined : v;
const igual = (x, y) => JSON.stringify(x, semId) === JSON.stringify(y, semId);

function mesmaPista(a, b) {
  const x = a.pista.snap, y = b.pista.snap;
  return a.pista.nome === b.pista.nome && !!x && !!y && x.cols === y.cols && x.rows === y.rows;
}

function diferencas(a, b) {
  const L = [], add = (rotulo, va, vb, nota) => L.push({ rotulo, a: txt(va), b: txt(vb), nota: nota || '' });
  if (a.robo.nome !== b.robo.nome) add('Robô', a.robo.nome, b.robo.nome);
  let geom = false;
  for (const [k, rot] of ROBO_ROT) if (a.robo[k] !== undefined && b.robo[k] !== undefined && Math.abs(a.robo[k] - b.robo[k]) > 1e-9) { add(rot, a.robo[k], b.robo[k]); geom = true; }
  if (!geom && a.robo.nome === b.robo.nome && !igual(a.robo.snap, b.robo.snap)) add('Montagem do robô', 'uma', 'outra', 'Peças, sensores ou ajustes do robô mudaram.');
  if (a.pista.nome !== b.pista.nome) add('Pista', a.pista.nome, b.pista.nome);
  else if (!igual(a.pista.snap, b.pista.snap)) add('Pista', 'uma versão', 'outra versão', 'A pista foi editada entre as duas execuções.');
  const pa = a.programa || {}, pb = b.programa || {};
  if (pa.tipo !== pb.tipo) add('Tipo do programa', pa.tipo, pb.tipo);
  if (pa.nome !== pb.nome) add('Programa', pa.nome, pb.nome);
  if (pa.blocos !== undefined && pb.blocos !== undefined && pa.blocos !== pb.blocos) add('Blocos do programa', pa.blocos, pb.blocos);
  if (pa.assinatura && pb.assinatura && pa.assinatura !== pb.assinatura) add('Conteúdo do programa', 'uma versão', 'outra versão', 'O programa foi alterado entre as duas execuções.');
  const fa = a.fisica || {}, fb = b.fisica || {};
  const basicas = fa.modo === 'basica' && fb.modo === 'basica';
  for (const k in FISICA_ROT) {
    if (basicas && SO_REALISTA.includes(k)) continue;
    if (fa[k] !== undefined && fb[k] !== undefined && fa[k] !== fb[k]) add(FISICA_ROT[k], fa[k], fb[k]);
  }
  if (!!a.ruido !== !!b.ruido) add('Ruído nos sensores', !!a.ruido, !!b.ruido);
  const ra = a.regras || {}, rb = b.regras || {};
  for (const k in REGRAS_ROT) if (ra[k] !== undefined && rb[k] !== undefined && ra[k] !== rb[k]) add(REGRAS_ROT[k], ra[k], rb[k]);
  return L;
}

function eventosPorTipo(a, b) {
  const tipos = [...new Set([...a.eventos, ...b.eventos].map(e => e.tipo))].sort();
  const info = (rec, tipo) => { const l = rec.eventos.filter(e => e.tipo === tipo); return { n: l.length, primeiro: l.length ? l[0].t : null }; };
  return tipos.map(tipo => { const x = info(a, tipo), y = info(b, tipo); return { tipo, nA: x.n, nB: y.n, primeiroA: x.primeiro, primeiroB: y.primeiro }; });
}

const nomeBloco = (rec, I, p) => {
  if (!rec.programa || rec.programa.tipo !== 'blocos' || I.C.bl === undefined) return null;
  const bl = p.a[I.C.bl];
  return bl >= 0 && rec.blocos[bl] ? rec.blocos[bl] : null;
};

/* limiar: distância (cm) entre os dois robôs, no mesmo instante, a partir da qual as trajetórias contam como separadas */
export function compararExecucoes(a, b, limiar = 5) {
  const R = {
    comTraco: temTraco(a) && temTraco(b), mesmaPista: mesmaPista(a, b), limiar,
    diferencas: diferencas(a, b), eventos: eventosPorTipo(a, b),
    duracaoA: a.resultado.tempo, duracaoB: b.resultado.tempo,
  };
  const ra = a.regras || {}, rb = b.regras || {};
  R.mesmasRegras = Object.keys(REGRAS_ROT).every(k => ra[k] === rb[k]);
  R.comparavel = R.mesmaPista && R.mesmasRegras;
  R.mesmoDesfecho = a.resultado.fim === b.resultado.fim && !!a.resultado.falha === !!b.resultado.falha;
  const mA = a.metricas || metricasDe(a), mB = b.metricas || metricasDe(b);
  const valor = (rec, m, k) => k === 'pontos' ? rec.resultado.pontos : k === 'tempo' ? rec.resultado.tempo : m[k] !== undefined ? m[k] : null;
  R.metricas = METRICAS_COMPARACAO.map(([k, rotulo, casas, regra]) => {
    const va = valor(a, mA, k), vb = valor(b, mB, k);
    const linha = { chave: k, rotulo, casas, a: va, b: vb, delta: va !== null && vb !== null ? vb - va : null, melhor: null };
    if (linha.delta !== null && Math.abs(linha.delta) > 1e-9 && R.comparavel && regra) {
      const menor = regra === 'min' || regra === 'qmin' || regra === 'tempo';
      const vale = regra === 'max' || regra === 'min' || (R.mesmoDesfecho && (regra !== 'tempo' || (concluiu(a) && concluiu(b))));
      if (vale) linha.melhor = (menor ? vb < va : vb > va) ? 'b' : 'a';
    }
    return linha;
  });
  if (!R.comTraco) return R;

  /* distância entre os dois robôs no mesmo relógio, até o fim da execução mais curta */
  const IA = criarInterpolador(a), IB = criarInterpolador(b), fim = Math.min(IA.tmax, IB.tmax), passo = Math.min(IA.passo, IB.passo);
  R.duracaoGravada = Math.max(IA.tmax, IB.tmax); R.tmaxA = IA.tmax; R.tmaxB = IB.tmax;
  if (R.mesmaPista) {
    const dist = [];
    let soma = 0, max = { valor: 0, t: 0 };
    for (let t = 0; t <= fim + 1e-9; t += passo) {
      const T = Math.min(t, fim), pa = IA.posicao(T), pb = IB.posicao(T);
      const d = Math.hypot(IA.lerp(pa, 'x') - IB.lerp(pb, 'x'), IA.lerp(pa, 'y') - IB.lerp(pb, 'y'));
      dist.push([+T.toFixed(3), +d.toFixed(2)]); soma += d;
      if (d > max.valor) max = { valor: d, t: T };
      if (R.divergencia === undefined && d > limiar) {
        R.divergencia = { t: +T.toFixed(2), distancia: +d.toFixed(1), blocoA: nomeBloco(a, IA, pa), blocoB: nomeBloco(b, IB, pb) };
      }
    }
    R.distancia = dist; R.distMedia = dist.length ? soma / dist.length : 0; R.distMax = max;
    if (R.divergencia === undefined) R.divergencia = null;
  }
  return R;
}

/* tabela das medidas em CSV (separador vírgula, decimal com ponto), para abrir numa planilha */
export function comparacaoParaCSV(R) {
  const cel = x => { const s = String(x === undefined || x === null ? '' : x); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const n = (v, c) => v === null || v === undefined ? '' : +v.toFixed(c);
  const linhas = [['medida', 'A', 'B', 'B_menos_A', 'melhor']];
  for (const m of R.metricas) linhas.push([m.rotulo, n(m.a, m.casas), n(m.b, m.casas), n(m.delta, m.casas), m.melhor ? m.melhor.toUpperCase() : '']);
  if (R.divergencia !== undefined) linhas.push(['separam_se_em_s', R.divergencia ? R.divergencia.t : '', '', '', '']);
  if (R.distMax) linhas.push(['distancia_maxima_entre_robos_cm', n(R.distMax.valor, 1), '', '', '']);
  return linhas.map(l => l.map(cel).join(',')).join('\n');
}
