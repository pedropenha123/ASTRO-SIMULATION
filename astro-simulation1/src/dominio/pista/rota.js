/* ===== Rota ideal sobre a pista e avisos sobre o traçado. ===== */
import { elevacaoPasso } from './consulta.js';
import { QUAD } from './formas.js';
import { LADRILHOS } from './ladrilhos.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function saidaDo(cel, entrada) {
  const def = LADRILHOS[cel.t];
  const a = (entrada - cel.rot + 4) % 4;        // porta de entrada no desenho
  if (def.cruz) {
    const h = (a + 2) % 4, esq = (h + 3) % 4, dir = (h + 1) % 4;
    const tem = lado => def.verdes.some(q => QUAD[q].includes(a) && QUAD[q].includes(lado));
    const E = tem(esq), D = tem(dir);
    const s = E && D ? a : E ? esq : D ? dir : h;
    return (s + cel.rot) % 4;
  }
  const outra = def.portas.find(p => p !== a);
  return outra === undefined ? null : (outra + cel.rot) % 4;
}

/* Calcula o caminho correto da partida até a chegada, seguindo as regras do verde. */
export function tracarRota(pista) {
  const ini = Object.entries(pista.celulas).find(([, v]) => v.t === 'partida');
  if (!ini) return { passos: [], fim: 'sem-partida', ciclo: false };
  let [c, r] = ini[0].split(',').map(Number);
  let cel = ini[1], entrada = (2 + cel.rot) % 4;
  const passos = [], vistos = new Set();
  for (let i = 0; i < 200; i++) {
    const chave = c + ',' + r + ',' + entrada;
    if (vistos.has(chave)) return { passos, fim: 'ciclo', ciclo: true };
    vistos.add(chave);
    const saida = cel.t === 'chegada' ? null : saidaDo(cel, entrada);
    passos.push({ c, r, t: cel.t, rot: cel.rot, entrada, saida });
    if (cel.t === 'chegada') return { passos, fim: 'chegada', ciclo: false };
    c += DIRS[saida][0]; r += DIRS[saida][1];
    cel = pista.celulas[c + ',' + r];
    entrada = (saida + 2) % 4;
    const local = cel ? (entrada - cel.rot + 4) % 4 : 0;
    if (!cel || !LADRILHOS[cel.t].portas.includes(local)) return { passos, fim: 'aberta', ciclo: false };
  }
  return { passos, fim: 'aberta', ciclo: false };
}

export function avisosPista(rota) {
  const av = [], R = rota.passos;
  for (let i = 1; i < R.length; i++) {
    const a = R[i - 1], b = R[i];
    const za = elevacaoPasso(a)[1], zb = elevacaoPasso(b)[0];
    if (LADRILHOS[a.t].rampa && LADRILHOS[b.t].rampa && za === 1 && zb === 1 && LADRILHOS[a.t].rampa !== LADRILHOS[b.t].rampa)
      av.push('Pico: ponha um trecho plano entre a subida e a descida. O manual não aceita descida logo depois da subida.');
    else if (za !== zb) av.push('Degrau entre "' + LADRILHOS[a.t].nome + '" e "' + LADRILHOS[b.t].nome + '": a rampa tem que terminar no chão ou no topo.');
  }
  return av.slice(0, 2);
}
