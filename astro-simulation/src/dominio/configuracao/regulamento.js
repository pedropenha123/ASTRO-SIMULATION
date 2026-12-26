/* ===== Regulamento de referência (OBR) e conferência das regras do simulador com ele. ===== */
import { LADRILHOS } from '../pista/ladrilhos.js';

/* Fonte consultada em 19/12/2026. Os valores foram lidos do PDF por extração automática de texto; os itens com `confirmar: true`
   tiveram leitura ambígua e devem ser conferidos no manual. Só o manual Regional/Estadual foi lido; o Nacional pode ter diferenças. */
export const REGULAMENTO = {
  edicao: 'OBR 2026',
  modalidade: 'Robótica de Resgate (presencial)',
  fase: 'Regional e Estadual',
  documento: 'Manual de Regras e Instruções, julho de 2026 (arquivo v1.2; o texto indica versão 1.1)',
  url: 'https://obr.robocup.org.br/documentos-e-manuais/',
  consultado: '19/12/2026',
};

export const SITUACAO = { igual: 'igual ao manual', diferente: 'diferente do manual', nao: 'não simulado', confirmar: 'a confirmar no manual' };

const pts = k => LADRILHOS[k] && LADRILHOS[k].pontos;
const num = v => String(v).replace('.', ',');

/* Cada item compara o que o manual diz com o que o simulador faz com as regras `r` (já normalizadas). */
export function conferir(r) {
  const L = [];
  const add = (tema, manual, simulador, situacao, nota) => L.push({ tema, manual, simulador, situacao, nota: nota || '' });
  const iguais = (a, b) => a === b;

  add('Duração da rodada', '5 minutos (300 s)', r.tempoMax + ' s', iguais(r.tempoMax, 300) ? 'igual' : 'diferente');
  add('Fim antecipado', 'Parar 5 s sobre a faixa vermelha do ladrilho de chegada', 'Parar 5 s sobre a faixa vermelha (fixo)', 'igual');
  add('Ladrilho de chegada', '60 − 5 × falhas de progresso (mínimo 0)', r.bonusChegada + ' − ' + r.penalFalha + ' × falhas', iguais(r.bonusChegada, 60) && iguais(r.penalFalha, 5) ? 'igual' : 'diferente');
  add('Falha por ficar parado', '10 segundos', '10 segundos (fixo)', 'igual', 'O simulador também dá falha por perder a linha por 4 s; o manual não fixa esse tempo.');
  add('Obstáculo desviado', '20 pontos', num(pts('obstaculo')) + ' pontos', iguais(pts('obstaculo'), 20) ? 'igual' : 'diferente');
  add('Lombada', '10 pontos por ladrilho', num(pts('lombada')) + ' pontos', iguais(pts('lombada'), 10) ? 'igual' : 'diferente');
  add('Gap', '10 pontos por ladrilho, qualquer número de gaps', num(pts('gap')) + ' pontos', iguais(pts('gap'), 10) ? 'igual' : 'diferente');
  add('Rampa', '10 pontos por ladrilho de rampa, inclinação de até 25° (± 1°)', num(pts('rampaSobe')) + ' pontos por ladrilho', iguais(pts('rampaSobe'), 10) ? 'igual' : 'diferente');
  add('Interseção e beco sem saída', '10 pontos cada, com ou sem marcação (o resumo da pág. 18 parece dizer 20)', num(pts('cruz')) + ' pontos',
    iguais(pts('cruz'), 10) && iguais(pts('beco'), 10) ? 'confirmar' : 'diferente', 'Os textos de cada seção dizem 10; o quadro-resumo foi lido de forma ambígua.');
  add('Gangorra', '20 pontos', 'sem ladrilho de gangorra', 'nao');
  add('Passagem', '0 ponto, mas é obrigatório superar', 'sem ladrilho de passagem', 'nao');
  add('Checkpoints', 'Início: 5 pontos. Demais: 5, 3, 1 ou 0 conforme a tentativa (1ª, 2ª, 3ª, 4ª ou mais)', r.checkpoints ? 'ligado (5, 3, 1, 0)' : 'desligado', r.checkpoints ? 'igual' : 'diferente',
    r.checkpoints ? '' : 'Escolha as regras "OBR 2026" para ligar.');
  add('Avanço após a 3ª tentativa', 'A equipe pode avançar para o próximo checkpoint', 'o robô repete o mesmo ladrilho até acabar as reposições', 'nao');
  add('Limite de reposições', 'Sem limite fixo (vale o tempo da rodada)', r.reposicoes + ' (máximo 20 no simulador)', r.reposicoes >= 20 ? 'igual' : 'diferente');
  add('Pontos por vítima', 'Nenhum ponto direto', r.vitimaViva + ' (viva) e ' + r.vitimaMorta + ' (morta)', r.multResgate || (r.vitimaViva === 0 && r.vitimaMorta === 0) ? 'igual' : 'diferente',
    r.multResgate ? 'Com multiplicadores ligados, estes pontos diretos não são usados.' : '');
  add('Multiplicadores de resgate', 'Vítima viva na área verde ×1,3; morta na vermelha ×1,3; qualquer vítima na área invertida ×1,1',
    r.multResgate ? '×' + num(r.multViva) + ' (viva) e ×' + num(r.multMorta) + ' (morta)' : 'desligado',
    r.multResgate ? (r.multViva === 1.3 && r.multMorta === 1.3 ? 'confirmar' : 'diferente') : 'diferente', 'Os dois ×1,3 foram lidos de forma ambígua. O simulador tem uma só área de resgate e não tem a invertida.');
  add('Nota final', '(trajeto + chegada) × multiplicadores, arredondada para cima', r.multResgate ? '(trajeto + chegada) × multiplicadores, arredondada para cima' : 'soma simples dos pontos', r.multResgate ? 'igual' : 'diferente');
  add('Descontos e bônus extras', 'Não há desconto por reposição ou colisão, nem bônus por tempo', 'reposição ' + r.penalReposicao + ', colisão ' + r.penalColisao + ', bônus de tempo ' + num(r.bonusTempo),
    r.penalReposicao === 0 && r.penalColisao === 0 && r.bonusTempo === 0 ? 'igual' : 'diferente');
  add('Rodadas', '3 rodadas; vale a soma das duas melhores (a menor é descartada)', r.rodadas + (r.descartarMenor ? ', descartando a menor' : ', soma de todas'), r.rodadas === 3 && r.descartarMenor ? 'igual' : 'diferente');
  add('Desafio surpresa', '×1,5, só na fase estadual', 'não existe', 'nao');
  return L;
}

/* resumo: quantos itens em cada situação */
export function resumoConferencia(itens) {
  const o = { igual: 0, diferente: 0, nao: 0, confirmar: 0 };
  for (const i of itens) o[i.situacao]++;
  return o;
}

export const REFERENCIA_TEXTO = REGULAMENTO.edicao + ' · ' + REGULAMENTO.modalidade + ' · ' + REGULAMENTO.fase + ' · ' + REGULAMENTO.documento;
