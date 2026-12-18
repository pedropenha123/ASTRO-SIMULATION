/* ===== Modelos de programa em JavaScript para estudar e rodar no simulador. ===== */
import { ateCentro, ateLinha, sairVerde } from '../../dominio/programa/exemplos.js';

export function modeloOBRJS(robo) {
  const c = ateCentro(robo), s = sairVerde(robo), l = ateLinha(robo);
  return `// Percurso OBR em JavaScript: verde, obstáculo, rampa e chegada.
// É o mesmo programa do exemplo em blocos. Os três números abaixo dependem do seu robô:
// calibrados para "${robo ? robo.nome : 'o robô padrão'}", confira com o robô de verdade.
const ATE_CENTRO = ${c};   // cm do primeiro "vi o verde" até o eixo das rodas ficar sobre o cruzamento
const SAIR_VERDE = ${s};   // cm para sair do marcador depois da curva
const ATE_LINHA = ${l};    // cm entre o sensor do meio e o eixo das rodas

async function verde(robo) {
  await robo.andarCm(1);
  const e = robo.cor('ce') === 'verde', d = robo.cor('cd') === 'verde';
  if (e && d) await robo.virar(180, 'dir');              // dois verdes: volta
  else if (e) { await robo.andarCm(ATE_CENTRO); await robo.virar(90, 'esq'); }
  else { await robo.andarCm(ATE_CENTRO); await robo.virar(90, 'dir'); }
  await robo.andarCm(SAIR_VERDE);
}

async function desviar(robo) {
  await robo.virar(90, 'esq'); await robo.andarCm(19);
  await robo.virar(90, 'dir'); await robo.andarCm(38);
  await robo.virar(90, 'dir');
  robo.mover(30);
  await robo.esperarAte(() => robo.veLinha('m'));
  await robo.andarCm(ATE_LINHA);
  await robo.virar(90, 'esq');
}

async function principal(robo) {
  while (true) {
    const inclinacao = robo.inclinacao();
    const base = inclinacao > 7 ? 40 : inclinacao < -7 ? 22 : 28;     // mais força na subida, menos na descida
    if (robo.cor('ce') === 'vermelho' || robo.cor('cd') === 'vermelho') { robo.parar(); await robo.apitar(0.5); robo.terminar(); }
    if (robo.cor('ce') === 'verde' || robo.cor('cd') === 'verde') await verde(robo);
    if (robo.dist('frente') < 9) await desviar(robo);
    if (robo.veLinha('ee') && robo.veLinha('dd')) await robo.andarCm(7);   // gap: segue reto
    else { const erro = robo.posLinha(); robo.motores(base + erro * 0.55, base - erro * 0.55); }
    await robo.esperar(0.005);
  }
}
`;
}

export const MODELOS_JS = [
  { id: 'prop', nome: 'Seguidor proporcional', precisa: 'linha', pista: 'volta', codigo: `// Seguidor de linha proporcional em JavaScript.
// O robô só avança quando o programa espera: use "await robo.esperar(segundos)" dentro do laço.
async function principal(robo) {
  const base = 30;      // velocidade base (força de 0 a 100)
  const ganho = 0.55;   // quanto corrigir por unidade de erro
  while (true) {
    const erro = robo.posLinha();       // de -100 (linha à esquerda) a +100 (à direita)
    robo.motores(base + erro * ganho, base - erro * ganho);
    await robo.esperar(0.005);
  }
}
` },
  { id: 'pid', nome: 'Seguidor PID', precisa: 'linha', pista: 'volta', codigo: `// Seguidor de linha com controle PID.
// P corrige o erro de agora, I o erro acumulado e D a velocidade com que o erro muda.
async function principal(robo) {
  const base = 30, kp = 0.5, ki = 0.002, kd = 0.02;   // kd pequeno: a derivada é dividida por um dt de centésimos de segundo
  let integral = 0, anterior = 0, ultimo = robo.tempo();
  while (true) {
    const agora = robo.tempo(), dt = Math.max(agora - ultimo, 0.001);
    const erro = robo.posLinha();
    integral = Math.max(-200, Math.min(200, integral + erro * dt));   // limita o acumulado (anti-windup)
    const derivada = (erro - anterior) / dt;
    const saida = kp * erro + ki * integral + kd * derivada;
    robo.motores(base + saida, base - saida);
    anterior = erro; ultimo = agora;
    await robo.esperar(0.01);
  }
}
` },
  { id: 'parar-obst', nome: 'Seguir linha e parar diante do obstáculo', precisa: 'ultra', pista: 'desvio', codigo: `// Segue a linha e, se aparecer algo a menos de 10 cm, para e apita.
async function principal(robo) {
  while (true) {
    if (robo.dist('frente') < 10) {
      robo.parar();
      await robo.apitar(0.5);
      robo.terminar();
    }
    const erro = robo.posLinha();
    robo.motores(30 + erro * 0.55, 30 - erro * 0.55);
    await robo.esperar(0.005);
  }
}
` },
  { id: 'quadrado', nome: 'Andar em quadrado (odometria)', precisa: '', pista: 'resgate', codigo: `// Anda 4 lados de 30 cm, virando 90° em cada canto. Não usa sensores de linha: rode na sala de resgate.
async function principal(robo) {
  const inicio = robo.yaw();            // o giroscópio começa no ângulo em que o robô foi colocado
  for (let lado = 0; lado < 4; lado++) {
    await robo.andarCm(30);
    await robo.virar(90, 'dir');
  }
  robo.mostrar('Quadrado completo. Giro total medido pelo giroscópio: ' + Math.round(robo.yaw() - inicio) + ' graus');
}
` },
  { id: 'resgate', nome: 'Resgate: pegar e levar uma vítima', precisa: 'ultra, garra', pista: 'resgate', codigo: `// Sala de resgate: anda até a vítima à frente, pega com a garra e leva para a área verde.
// Não há linha na sala: o programa usa o sensor de distância e a odometria (andarCm).
const PARAR_A = 6;     // cm entre o sensor e a vítima na hora de parar
const LEVAR = 20;      // cm que o robô anda carregando a vítima, até entrar na área de resgate

async function principal(robo) {
  await robo.garra('abrir');
  robo.mover(25);
  await robo.esperarAte(() => robo.dist('frente') < PARAR_A);
  robo.parar();
  await robo.garra('fechar');           // só pega se a vítima estiver a até 5 cm da ponta da garra
  await robo.andarCm(LEVAR);
  await robo.garra('abrir');            // solta dentro da área de resgate
  await robo.andarCm(6, 'tras');
  robo.mostrar('Resgate concluído em ' + robo.tempo().toFixed(1) + ' s');
}
` },
  { id: 'obr', nome: 'Percurso OBR completo', precisa: 'linha, cor, ultra', pista: 'obr', gerar: modeloOBRJS },
];

export const codigoDoModelo = (m, robo) => m.gerar ? m.gerar(robo) : m.codigo;
