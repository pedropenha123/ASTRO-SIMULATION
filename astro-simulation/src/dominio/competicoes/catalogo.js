/* ===== Competições de referência: o que cada manual pede e o que o simulador faz com isso. =====
   Os números foram lidos dos documentos oficiais em 24/12/2026 por extração automática de texto. Confira no manual da sua etapa:
   as regras nacionais e regionais podem ser diferentes das internacionais. Só entra aqui o que foi lido; o que não foi lido está marcado. */
import { REGRAS_PRESETS } from '../configuracao/regras.js';

export const ESTADO = { sim: 'simulado', parcial: 'em parte', nao: 'não simulado' };

const LEITURA = '24/12/2026';

export const COMPETICOES = [
  {
    id: 'obr', nome: 'OBR 2026, Robótica de Resgate', curto: 'OBR',
    fonte: { documento: 'Manual de Regras e Instruções da OBR, julho de 2026 (etapas Regional e Estadual)', url: 'https://obr.robocup.org.br/documentos-e-manuais/', versao: 'v1.2', consultado: '19/12/2026' },
    tempoRodadaS: REGRAS_PRESETS.obr2026.tempoMax, tempoNota: '5 minutos por rodada.',
    robo: [{ tema: 'Largura', maxCm: 25, dim: 'largura', nota: 'A porta da sala de resgate tem 25 cm.' }],
    campo: null, arena: null,
    resumo: 'É a prova que o simulador já segue por inteiro. A conferência detalhada de pontos e regras está na aba Competição.',
    itens: [
      { tema: 'Seguir a linha preta, gaps, cruzamentos com marcador verde, obstáculo, lombada e rampa', estado: 'sim' },
      { tema: 'Pontuação por ladrilho, chegada e falhas de progresso', estado: 'sim', nota: 'Veja a conferência na aba Competição.' },
      { tema: 'Sala de resgate com vítimas e zona de evacuação', estado: 'parcial', nota: 'Há uma sala de exemplo; a sala oficial tem mais variações.' },
    ],
  },
  {
    id: 'wro', nome: 'WRO RoboMission 2026', curto: 'WRO',
    fonte: { documento: 'WRO RoboMission, General Rules 2026', url: 'https://wro-association.org/wp-content/uploads/WRO-2026-RoboMission-General-Rules.pdf', versao: '15/01/2026', consultado: LEITURA },
    tempoRodadaS: 120, tempoNota: '2 minutos por tentativa (regra 10.1).',
    robo: [
      { tema: 'Largura antes da largada', maxCm: 25, dim: 'largura', nota: 'Regra 5.1: 250 × 250 × 250 mm, cabos incluídos. Depois da largada o tamanho não é limitado.' },
      { tema: 'Comprimento antes da largada', maxCm: 25, dim: 'comprimento', nota: 'Regra 5.1.' },
      { tema: 'Altura antes da largada', maxCm: 25, dim: 'altura', nota: 'Regra 5.1.' },
    ],
    pesoMaxKg: 1.5, pesoNota: 'Regra 5.2.1: peso total até 1,5 kg. O simulador não tem o peso das peças: informe os pesos em Montar ou o peso medido na balança.',
    campo: { larguraCm: 236.2, alturaCm: 114.3, nota: 'Mesa de 2362 × 1143 mm, borda de 50 mm (regra 7.2).' },
    arena: { cols: 8, rows: 4, nome: 'Tapete WRO 2026 (vazio, 240 × 120 cm)', nota: 'O simulador trabalha em ladrilhos de 30 cm, por isso a arena fica um pouco maior que o tapete de 236,2 × 114,3 cm.' },
    resumo: 'O robô é autônomo e resolve as missões do ano sobre um tapete. A pontuação vem de um documento de missão por faixa etária, que não foi lido aqui.',
    itens: [
      { tema: 'Robô autônomo, programa começa na largada', estado: 'sim' },
      { tema: 'Duração de 2 minutos por tentativa', estado: 'sim', nota: 'Dá para aplicar o tempo na aba Competição.' },
      { tema: 'Conferir o tamanho do robô antes da largada', estado: 'sim', nota: 'Pelas medidas da montagem e do corpo importado.' },
      { tema: 'Arena do tamanho do tapete, com paredes', estado: 'parcial', nota: 'Vazia, sem as figuras impressas no tapete nem as peças de missão.' },
      { tema: 'Tapete do ano com imagem e linhas', estado: 'parcial', nota: 'Se você tem o tapete escaneado em 3D com cor, importe em "Importar do scanner".' },
      { tema: 'Pontos por missão (peças que se movem, empurram ou levantam)', estado: 'nao', nota: 'O simulador não tem as peças de missão nem as regras de pontos de cada missão.' },
      { tema: 'Objetos sorteados em posições diferentes a cada rodada', estado: 'nao' },
    ],
  },
  {
    id: 'fll', nome: 'FIRST LEGO League Challenge 2026-27 (BIOGLOW)', curto: 'FLL',
    fonte: { documento: 'FIRST LEGO League Challenge, BIOGLOW, Robot Game Rulebook', url: 'https://firstinspires.blob.core.windows.net/fll/challenge/2026-27/fll-challenge-bioglow-rgr.pdf', versao: '30082603 V1', consultado: LEITURA },
    tempoRodadaS: 150, tempoNota: '2,5 minutos por partida (páginas 4, 13 e 18).',
    robo: [{ tema: 'Altura na inspeção', maxCm: 30.5, dim: 'altura', nota: 'Robô e equipamento cabem em uma área de lançamento e abaixo de 12 pol. (305 mm). Vale 20 pontos na inspeção. O tamanho da área de lançamento não foi lido.' }],
    campo: null,
    arena: { cols: 8, rows: 4, nome: 'Mesa de treino 240 × 120 cm (vazia)', nota: 'O tamanho do tapete não consta no livro lido. Esta arena é só um espaço de treino, parecido com mesas de competição.' },
    resumo: 'O robô sai de uma área de lançamento, tenta missões em modelos de LEGO e volta para casa. Quase toda a pontuação vem dos modelos, que o simulador não tem.',
    itens: [
      { tema: 'Robô autônomo e partida de 2,5 minutos', estado: 'sim', nota: 'Dá para aplicar o tempo na aba Competição.' },
      { tema: 'Altura de até 305 mm na inspeção', estado: 'sim' },
      { tema: 'Caber em uma área de lançamento', estado: 'nao', nota: 'As medidas da área não foram lidas.' },
      { tema: 'Mesa de treino com paredes', estado: 'parcial', nota: 'Arena vazia, sem tapete impresso nem modelos.' },
      { tema: 'Pontos de missão, modelos de LEGO e fichas de precisão', estado: 'nao' },
      { tema: 'Trocar acessórios do robô em casa durante a partida', estado: 'nao' },
    ],
  },
  {
    id: 'rcj', nome: 'RoboCupJunior Rescue Line 2027', curto: 'RCJ Line',
    fonte: { documento: 'RoboCupJunior Rescue Line Rules 2027 (final)', url: 'https://junior.robocup.org/wp-content/uploads/2026/11/RCJRescueLine2027-final.pdf', versao: 'atualizado em 12/11/2026', consultado: LEITURA },
    tempoRodadaS: 480, tempoNota: '8 minutos por jogo, incluindo a calibração (regra 5.3.1).',
    robo: [
      { tema: 'Largura (porta de 25 cm)', maxCm: 25, dim: 'largura', nota: 'Entradas e saídas dos ladrilhos têm 25 cm (regra 3.2.3).' },
      { tema: 'Altura (vão de 25 cm sob pontes)', maxCm: 25, dim: 'altura', nota: 'Regra 3.2.3: o vão mínimo entre o chão e o teto é 25 cm. O limite de tamanho do robô está nas Regras Gerais da RoboCupJunior, que não foram lidas.' },
    ],
    campo: null, arena: null,
    resumo: 'A OBR segue a Rescue Line da RoboCupJunior. Esta é a edição internacional de 2027, com algumas mudanças de pontuação em relação à de 2026.',
    itens: [
      { tema: 'Linha preta, ladrilhos de 30 cm e gaps', estado: 'sim' },
      { tema: 'Marcadores verdes, cruzamentos e becos', estado: 'sim' },
      { tema: 'Obstáculos, lombadas e rampas (até 25° no simulador)', estado: 'sim' },
      { tema: 'Pontos por ladrilho, checkpoints, falhas de progresso', estado: 'parcial', nota: 'O simulador segue o manual da OBR 2026. Os valores da edição internacional de 2027 foram lidos só em parte e não foram comparados item a item.' },
      { tema: 'Zona de evacuação de 120 × 90 cm com vítimas', estado: 'parcial', nota: 'Há uma sala de exemplo com vítimas e garra. Os multiplicadores de 2027 e o bônus de 30 pontos para sair da zona não estão no simulador.' },
      { tema: 'Gangorra com inclinação menor que 20°', estado: 'nao' },
      { tema: 'Pontes e ladrilhos em dois níveis', estado: 'nao' },
    ],
  },
];

export const competicao = id => COMPETICOES.find(c => c.id === id) || COMPETICOES[0];

/* arena vazia com paredes e partida à esquerda, no formato que o projeto salva */
export function arenaVazia(nome, cols, rows) {
  return { nome, cols, rows, angulo: 20, celulas: {}, cenario: { partida: { x: 15, y: rows * 15, graus: 90 }, paredes: true, obstaculos: [], vitimas: [], zona: null } };
}
