/* ===== Referência da API de JavaScript e tabela de algoritmos de navegação. ===== */

export const REFERENCIA_API = [
  ['robo.motores(esq, dir)', 'Força de 0 a 100 em cada motor (negativo anda para trás).'],
  ['robo.mover(forca)', 'Os dois motores com a mesma força.'],
  ['robo.girar("esq" | "dir", forca)', 'Gira no lugar até outro comando.'],
  ['robo.parar()', 'Desliga os motores.'],
  ['await robo.esperar(segundos)', 'Espera. Todo laço precisa de uma espera para o robô andar.'],
  ['await robo.esperarAte(() => condição)', 'Espera até a condição ser verdadeira.'],
  ['await robo.andarCm(cm, "frente" | "tras")', 'Anda uma distância contando graus nas rodas.'],
  ['await robo.virar(graus, "esq" | "dir")', 'Gira o robô no lugar.'],
  ['robo.posLinha()', 'Posição da linha de -100 (esquerda) a +100 (direita).'],
  ['robo.veLinha("ee" | "e" | "m" | "d" | "dd")', 'Verdadeiro se o sensor está sobre a linha.'],
  ['robo.luz("m")', 'Reflexão de 0 (preto) a 100 (branco).'],
  ['robo.cor("ce" | "cd")', '"preto", "branco", "verde" ou "vermelho".'],
  ['robo.dist("frente")', 'Distância do ultrassônico, em cm.'],
  ['robo.inclinacao()', 'Inclinação do robô em graus (positivo: subindo).'],
  ['robo.yaw()', 'Ângulo do giroscópio, em graus.'],
  ['robo.encoderE() / robo.encoderD()', 'Graus girados por cada roda.'],
  ['robo.tempo()', 'Segundos desde o início da prova.'],
  ['await robo.garra("abrir" | "fechar")', 'Abre ou fecha a garra.'],
  ['await robo.apitar(segundos)', 'Liga o apito.'],
  ['robo.led(true | false)', 'Acende ou apaga o LED.'],
  ['robo.mostrar(valor)', 'Escreve no monitor do robô.'],
  ['robo.terminar()', 'Encerra o programa.'],
];

/* algoritmos de navegação: o que cada um usa e que desafio resolve com o robô padrão */
export const ALGORITMOS = [
  { id: 'simples', nome: 'Seguidor liga e desliga', blocos: 'simples', js: null, sensores: '2 sensores de linha', texto: 'Se um sensor vê a linha, gira para esse lado; senão anda reto. É o mais simples, balança e erra curvas fechadas.' },
  { id: 'prop', nome: 'Seguidor proporcional', blocos: 'prop', js: 'prop', sensores: '3 ou mais sensores de linha', texto: 'A correção cresce com a distância da linha ao centro. Anda mais suave e mais rápido que o liga e desliga.' },
  { id: 'pid', nome: 'Seguidor PID', blocos: null, js: 'pid', sensores: '3 ou mais sensores de linha', texto: 'Soma ao proporcional o erro acumulado e a taxa de variação do erro. Exige ajuste de três ganhos e um tempo de laço estável.' },
  { id: 'verde', nome: 'Cruzamento com verde', blocos: 'verde', js: null, sensores: 'linha e cor', texto: 'Segue a linha e reage ao marcador verde (nível básico da OBR).' },
  { id: 'obr', nome: 'Percurso OBR completo', blocos: 'obr', js: 'obr', sensores: '5 de linha, 2 de cor e ultrassônico', texto: 'Verde, retorno, gap, obstáculo, rampa e chegada. Resolve os desafios "Curvas e gaps", "Percurso estilo OBR", "Rampas" e "Desvio de obstáculo".' },
  { id: 'resgate', nome: 'Resgate por odometria', blocos: null, js: 'resgate', sensores: 'ultrassônico e garra', texto: 'Sem linha: anda até a vítima pelo sensor de distância, pega com a garra e leva para a área de resgate.' },
  { id: 'quadrado', nome: 'Quadrado por odometria', blocos: null, js: 'quadrado', sensores: 'giroscópio e encoders', texto: 'Anda e vira contando graus das rodas. Serve para medir o erro acumulado da odometria.' },
];
