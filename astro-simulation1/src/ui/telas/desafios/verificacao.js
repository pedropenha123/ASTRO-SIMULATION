/* ===== Editor de desafios: confere se o cenário e os critérios fazem sentido. ===== */
import { avisosPista, tracarRota } from '../../../dominio/pista/rota.js';
import { LADRILHO } from '../../../nucleo/constantes.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Sim } from '../../../simulacao/sim.js';
import { estado } from '../../app/estado.js';
import { criteriosAtivos, garantirCenario, ladrilhoPartida, pronto, temLadrilhos } from './modelo.js';

export function verificar(c) {
  const V = [], add = (nivel, texto, dica) => V.push({ nivel, texto, dica: dica || '' }), cen = garantirCenario(c), p = c.pista;
  const W = p.cols * LADRILHO, H = p.rows * LADRILHO;
  if (temLadrilhos(c)) {
    if (!ladrilhoPartida(c)) add('erro', 'A pista de ladrilhos não tem ladrilho de partida.', 'Abra a aba Pista, monte o percurso e use "Pista aberta" como base, ou escolha outra base.');
    else { try { avisosPista(tracarRota(p)).forEach(t => add('aviso', t)); } catch (e) { /* ignora */ } }
  } else {
    if (cen.partida.x < 0 || cen.partida.x > W || cen.partida.y < 0 || cen.partida.y > H) add('erro', 'A partida está fora da arena.');
    if (cen.obstaculos.some(o => cen.partida.x >= o.x && cen.partida.x <= o.x + o.w && cen.partida.y >= o.y && cen.partida.y <= o.y + o.h)) add('erro', 'A partida está dentro de um obstáculo.');
  }
  cen.vitimas.forEach((v, i) => {
    if (v.x < 0 || v.x > W || v.y < 0 || v.y > H) add('erro', 'A vítima ' + (i + 1) + ' está fora da arena.');
    else if (cen.obstaculos.some(o => v.x >= o.x - 2.5 && v.x <= o.x + o.w + 2.5 && v.y >= o.y - 2.5 && v.y <= o.y + o.h + 2.5)) add('aviso', 'A vítima ' + (i + 1) + ' está encostada em um obstáculo: o robô pode não alcançá-la.');
    if (cen.zona && v.x >= cen.zona.x && v.x <= cen.zona.x + cen.zona.w && v.y >= cen.zona.y && v.y <= cen.zona.y + cen.zona.h) add('aviso', 'A vítima ' + (i + 1) + ' já começa dentro da área de resgate.');
  });
  const k = c.criterios;
  if (k.chegou && !Object.values(p.celulas).some(q => q.t === 'chegada')) add('erro', 'O critério "chegar ao fim" precisa de um ladrilho de chegada na pista.');
  if (k.resgatadas > 0 && !cen.zona) add('erro', 'O critério de resgate precisa de uma área de resgate.');
  if (k.resgatadas > cen.vitimas.length) add('erro', 'O critério pede ' + k.resgatadas + ' vítima(s), mas o cenário tem ' + cen.vitimas.length + '.');
  if (cen.vitimas.length && !cen.zona) add('aviso', 'Há vítimas, mas não há área de resgate.');
  if (k.pontos && !pontosMax(c)) add('erro', 'O critério "todos os pontos" não faz sentido: este cenário não tem pontos possíveis.', 'Acrescente vítimas e área de resgate, ou ladrilhos de pontuação.');
  if (k.tempo > c.tempoMax) add('aviso', 'O critério de tempo (' + k.tempo + ' s) passa do tempo máximo da prova (' + c.tempoMax + ' s).');
  if (!criteriosAtivos(c)) add('info', 'Nenhum critério marcado: o desafio só exige que o programa rode sem erro.');
  if (cen.vitimas.length > 0 && !temGarra()) add('aviso', 'O robô atual não tem garra (aba Montar): ele não consegue pegar as vítimas.');
  return V;
}

const temGarra = () => estado.robo.pecas.some(p => p.tipo === 'garra');
export function pontosMax(c) {
  try { return new Sim(clonar(estado.robo), clonar(c.pista), { vars: [], funcs: [], main: [] }, { regras: pronto(c).regras }).pontosMax; } catch (e) { return 0; }
}
