/* ===== Desafios prontos e sua avaliação no simulador. ===== */
import { PISTAS, mapa } from '../../dominio/pista/pistas.js';
import { clonar } from '../../nucleo/matematica.js';
import { semente } from '../analise/ensaios.js';
import { criarRegistro } from '../analise/registro.js';
import { Sim } from '../../simulacao/sim.js';

export const PISTA_DESVIO = { nome: 'Desvio de obstáculo', cols: 3, rows: 4, angulo: 20, celulas: mapa([[1, 3, 'partida', 0], [1, 2, 'reta', 0], [1, 1, 'obstaculo', 0], [1, 0, 'chegada', 0]]) };

export const DESAFIOS = [
  { id: 'curvas', titulo: 'Curvas e gaps', nivel: 'básico', pista: () => clonar(PISTAS.curvas), tempoMax: 120,
    objetivo: 'Chegar ao ladrilho vermelho passando por curvas, zigue-zague, cantos de 90° e gaps (linha interrompida).',
    criterios: [['chegou', 'Chegar ao fim da pista'], ['semFalha', 'Sem falhas de progresso'], ['tempo', 'Terminar em até 45 s', 45]],
    dica: 'Num gap os sensores perdem a linha por alguns centímetros: o robô precisa seguir reto em vez de procurar.' },
  { id: 'obr', titulo: 'Percurso estilo OBR', nivel: 'intermediário', pista: () => clonar(PISTAS.obr), tempoMax: 300,
    objetivo: 'Percurso completo: cruzamentos com verde, beco, obstáculo, lombadas, rampa de 20° e chegada.',
    criterios: [['chegou', 'Chegar ao fim da pista'], ['pontos', 'Fazer todos os pontos da pista', 'max'], ['tempo', 'Terminar em até 75 s', 75]],
    dica: 'O exemplo "Percurso OBR" em blocos e o modelo "Percurso OBR completo" em JavaScript resolvem este desafio.' },
  { id: 'rampas', titulo: 'Rampas', nivel: 'intermediário', pista: () => clonar(PISTAS.rampas), tempoMax: 120,
    objetivo: 'Subir a rampa, andar no topo, descer e chegar ao fim, sem deixar o robô encalhar.',
    criterios: [['chegou', 'Chegar ao fim da pista'], ['semFalha', 'Sem falhas de progresso'], ['tempo', 'Terminar em até 30 s', 30]],
    dica: 'Na subida o robô precisa de mais força; use a inclinação para mudar a velocidade base.' },
  { id: 'desvio', titulo: 'Desvio de obstáculo', nivel: 'intermediário', pista: () => clonar(PISTA_DESVIO), tempoMax: 120,
    objetivo: 'Contornar o bloco de 10 cm sobre a linha, voltar para ela e chegar ao fim sem encostar.',
    criterios: [['chegou', 'Chegar ao fim da pista'], ['semColisao', 'Sem colisões'], ['tempo', 'Terminar em até 40 s', 40]],
    dica: 'Leia o sensor de distância antes de bater e volte à linha andando reto até o sensor do meio vê-la.' },
  { id: 'resgate', titulo: 'Resgate de uma vítima', nivel: 'avançado', pista: () => clonar(PISTAS.resgate), tempoMax: 240, regras: { vitimaViva: 30, vitimaMorta: 20, tempoMax: 240, bonusChegada: 0, colisao: 'registrar' },
    objetivo: 'Pegar uma vítima com a garra e soltá-la dentro da área de resgate (retângulo verde).',
    criterios: [['resgatadas', 'Levar pelo menos 1 vítima à área de resgate', 1], ['semErro', 'Programa sem erro de execução'], ['tempo', 'Em até 120 s', 120]],
    dica: 'Não há linha nesta sala: use odometria (andar X cm, virar X°) e o sensor de distância. A garra pega o que estiver a até 5 cm da ponta dela. O modelo "Resgate: pegar e levar uma vítima" resolve este desafio com o robô padrão.' },
];

export const pistaPorId = id => clonar(id === 'desvio' ? PISTA_DESVIO : PISTAS[id]);

const ROTULO_CRITERIO = { chegou: 'chegou', semFalha: 'sem falhas', semColisao: 'sem colisões', tempo: 'tempo', pontos: 'pontos', resgatadas: 'vítimas', semErro: 'sem erro' };

/* roda o desafio sem tela e confere cada critério com o que o simulador mediu */
export function avaliarDesafio(d, robo, prog, opc = {}) {
  const pista = d.pista(), regras = Object.assign({}, d.regras || {}, { tempoMax: d.tempoMax }, opc.regras || {});
  const sim = new Sim(clonar(robo), pista, prog, { fisica: opc.fisica, regras, ruido: !!opc.ruido, rand: semente(7), gravar: true, passoGravacao: 0.1 });
  if (!sim.g.anda) return { erro: 'O robô não anda: coloque um motor de cada lado.' };
  const max = sim.regras.tempoMax;
  while (!sim.fim && !sim.falha && sim.t < max) {
    sim.step(0.005);
    if (sim.erroPrograma && !sim.falha) sim.falhar('erro no programa: ' + sim.erroPrograma);
  }
  const rec = criarRegistro(sim, { contexto: 'academia', rotulo: 'Desafio: ' + d.titulo });
  const r = rec.resultado, cr = [];
  for (const [k, texto, alvo] of d.criterios) {
    let ok = false, medido = '';
    if (k === 'chegou') { ok = r.fim === 'chegada'; medido = ok ? 'chegou' : (r.falha ? 'falhou: ' + r.falha : r.fim === 'tempo' ? 'tempo esgotado' : 'não chegou'); }
    else if (k === 'semFalha') { ok = !r.falha && r.falhas === 0; medido = r.falhas + ' falha(s)'; }
    else if (k === 'semColisao') { ok = (r.colisoes || 0) === 0 && !r.falha; medido = (r.colisoes || 0) + ' colisão(ões)'; }
    else if (k === 'tempo') {
      const exigeChegada = d.criterios.some(c => c[0] === 'chegou');   // desafios de pista: o tempo só vale chegando; no resgate vale até o fim do programa
      ok = !!r.fim && !r.falha && r.tempo <= alvo && (exigeChegada ? r.fim === 'chegada' : ['chegada', 'resgate', 'programa'].includes(r.fim));
      medido = r.tempo.toFixed(1).replace('.', ',') + ' s';
    }
    else if (k === 'pontos') { ok = r.pontos >= r.pontosMax && r.pontosMax > 0; medido = r.pontos + ' de ' + r.pontosMax; }
    else if (k === 'resgatadas') { ok = r.resgatadas >= alvo; medido = r.resgatadas + ' resgatada(s)'; }
    else if (k === 'semErro') { ok = !sim.erroPrograma; medido = sim.erroPrograma || 'sem erro'; }
    cr.push({ chave: k, texto, ok, medido });
  }
  const aprovado = cr.every(c => c.ok);
  rec.academia = { desafio: d.id, aprovado };
  return { criterios: cr, aprovado, rec, erroPrograma: sim.erroPrograma || null };
}
