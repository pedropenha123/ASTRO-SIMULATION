/* ===== Itens da vistoria: o que cada um confere, de onde vem a regra e como o aluno é avisado. ===== */

export const NIVEIS_ITEM = { obrigatorio: 'Obrigatório', recomendado: 'Recomendado', desligado: 'Desligado' };

const MANUAL = 'Manual OBR 2026, Caderno Azul';

/* grupo 'manual': regra do manual da OBR (leitura automática do PDF Regional/Estadual: conferir no manual).
   grupo 'simulador': conferência do próprio simulador, sugerida para ensino.
   tipo 'auto': o programa confere sozinho. tipo 'declaracao': o simulador não consegue ver, o aluno declara e o professor confere no robô. */
export const ITENS_VISTORIA = [
  { id: 'alca', grupo: 'manual', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Alça para pegar o robô', ref: MANUAL + ', p. 15',
    dica: 'Na aba Montar, adicione a peça Alça.' },
  { id: 'botao', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Um único interruptor ou botão físico de partida, visível', ref: MANUAL + ', p. 15',
    dica: 'No SPIKE Prime é o botão central do hub. Marque quando ele estiver visível e fácil de apertar.' },
  { id: 'autonomo', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Robô autônomo, sem controle remoto nem envio de informação por cabo ou sem fio', ref: MANUAL + ', p. 12',
    dica: 'Confirme que o robô anda só com o programa que está nele.' },
  { id: 'semfio', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Sem comunicação sem fio, exceto Bluetooth classe 2 ou 3 e ZigBee entre os controladores do robô', ref: MANUAL + ', p. 13',
    dica: 'Remova ou desative qualquer outro módulo sem fio.' },
  { id: 'protecao', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Circuitos protegidos contra contato com pessoas, outros robôs e a arena', ref: MANUAL + ', p. 15',
    dica: 'Prenda e cubra fios e placas expostos.' },
  { id: 'semkit', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Sem kit comercial de seguidor de linha ou de resgate e sem componente de resgate pré-programado', ref: MANUAL + ', p. 13 e 14',
    dica: 'Não vale kit pronto nem câmera inteligente que já resolve a tarefa.' },
  { id: 'tracer', grupo: 'manual', tipo: 'auto', padrao: 'recomendado', rotulo: 'MATRIX Line Tracer: confirmar com a Coordenação da OBR', ref: MANUAL + ' (a confirmar)',
    dica: 'O manual proíbe sensor feito para resolver uma tarefa principal. Pergunte à Coordenação antes de usar o Line Tracer.' },
  { id: 'laser', grupo: 'manual', tipo: 'declaracao', padrao: 'obrigatorio', rotulo: 'Sensor a laser de classe 1 ou 2, com folha de dados para mostrar ao juiz', ref: MANUAL + ', p. 14',
    dica: 'Vale só para o robô que usa o MATRIX Laser Sensor. Tenha a folha de dados à mão.' },
  { id: 'autoria', grupo: 'manual', tipo: 'declaracao', padrao: 'recomendado', rotulo: 'Robô e programa são trabalho dos alunos, sem adulto programando', ref: MANUAL + ', p. 14 e 56',
    dica: 'Os alunos precisam saber explicar como o robô funciona.' },
  { id: 'hub', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Hub SPIKE Prime no robô', ref: 'Conferência do simulador', dica: 'O hub é o cérebro, a bateria e o botão de ligar.' },
  { id: 'anda', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Motor nos dois lados', ref: 'Conferência do simulador', dica: 'Coloque uma roda ou esteira em cada lado.' },
  { id: 'portas', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'No máximo 6 portas do hub em uso', ref: 'Conferência do simulador', dica: 'O hub só tem 6 portas. Tire um motor ou sensor LEGO.' },
  { id: 'programa', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Programa entregue', ref: 'Conferência do simulador', dica: 'Monte o programa em blocos ou escreva o código na Academia.' },
  { id: 'combina', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Programa combina com os sensores do robô', ref: 'Conferência do simulador', dica: 'Confira os avisos na aba Programar e testar.' },
  { id: 'teste', grupo: 'simulador', tipo: 'auto', padrao: 'obrigatorio', rotulo: 'Teste na pista do desafio com o robô e o programa atuais', ref: 'Conferência do simulador', dica: 'Rode o programa na aba Pista depois da última mudança.' },
  { id: 'concluiu', grupo: 'simulador', tipo: 'auto', padrao: 'recomendado', rotulo: 'Pelo menos um teste concluído, sem travar', ref: 'Conferência do simulador', dica: 'Veja no Replay onde o robô travou.' },
  { id: 'largura', grupo: 'simulador', tipo: 'auto', padrao: 'recomendado', rotulo: 'Largura dentro do limite', ref: 'Conferência do simulador (25 cm é a porta da sala de resgate)', dica: 'Aproxime as rodas ou diminua o chassi.' },
  { id: 'pontos', grupo: 'simulador', tipo: 'auto', padrao: 'desligado', rotulo: 'Pontuação mínima no teste', ref: 'Definida pelo professor', dica: 'Melhore o programa e teste de novo.' },
];

export const nivelPadrao = () => Object.fromEntries(ITENS_VISTORIA.map(i => [i.id, i.padrao]));
