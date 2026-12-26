/* ===== Python no simulador: o que roda, o que não roda e um modelo para começar. ===== */
import { mapaPortas } from '../../dominio/robo/portas.js';
import { VEL_MAX } from '../../nucleo/constantes.js';

/* [chamada, o que faz no simulador] */
export const REFERENCIA_PY = [
  ['motor.run(port.A, vel)', 'Liga o motor na velocidade vel (graus por segundo, ' + VEL_MAX + ' = força 100). O motor esquerdo anda para a frente com vel positiva e o direito com vel negativa, como no código gerado.'],
  ['motor.stop(port.A)', 'Para o motor.'],
  ['await motor.run_for_degrees(port.A, graus, vel)', 'Gira o motor um número de graus e para. Na garra, positivo abre e negativo fecha.'],
  ['await motor.run_for_time(port.A, ms, vel)', 'Gira o motor por um tempo e para.'],
  ['motor.relative_position(port.A) · motor.reset_relative_position(port.A, 0)', 'Lê e zera a posição do motor, em graus.'],
  ['motor.velocity(port.A)', 'Velocidade atual do motor, em graus por segundo.'],
  ['color_sensor.reflection(port.C) · color_sensor.color(port.C)', 'Sensor LEGO: reflexão (' + 8 + ' no preto, 90 no branco) e cor (0 preto, 6 verde, 9 vermelho, 10 branco).'],
  ['distance_sensor.distance(port.D)', 'Sensor LEGO de distância, em milímetros (-1 se não há nada à frente).'],
  ['device.data(port.E)', 'Lista com as leituras dos sensores MATRIX, na ordem do comentário do código gerado.'],
  ['motion_sensor.tilt_angles() · motion_sensor.reset_yaw(0)', 'Giroscópio e inclinação do hub, em décimos de grau: (giro, inclinação, 0). O giro dá a volta em 180°.'],
  ['await runloop.sleep_ms(ms) · await runloop.until(função)', 'Espera. Todo laço precisa de um "await" para devolver o controle ao robô.'],
  ['runloop.run(principal())', 'Começa o programa assíncrono.'],
  ['light_matrix.set_pixel(x, y, 100) · light_matrix.clear()', 'Liga e apaga a luz do hub.'],
  ['await sound.beep(freq, ms, volume)', 'Apita.'],
  ['print(...)', 'Escreve no monitor do simulador.'],
];

/* o que a linguagem aceita e o que não */
export const LIMITES_PY = {
  roda: 'variáveis, números, textos (inclusive f"...", .format e %), listas, tuplas, dicionários, if/elif/else, while, for, range, break/continue, def e async def (com valores padrão e *args), lambda, global/nonlocal, compreensões de lista, try/except/finally/raise, classes simples com herança e super(), import de math, time e random.',
  naoRoda: 'with, yield, decoradores (@), conjuntos (set), **kwargs, "from x import *", fatias com atribuição, await dentro de and/or/if-else e módulos fora do SPIKE (numpy, os, asyncio...).',
  diferencas: 'O simulador não distingue 4 de 4.0: print(4 / 2) escreve 2, e o Python escreve 2.0. A cor, a distância e a luz vêm do robô simulado; no hub real os números mudam com a luz do ambiente e precisam de calibração.',
};

/* modelo mínimo com as portas que o robô atual realmente usa */
export function modeloPython(robo) {
  const M = mapaPortas(robo);
  const porta = ch => { const q = M.uso.find(x => x.chave === ch); return q && q.porta ? 'port.' + q.porta : null; };
  const e = porta('MOTOR_E'), d = porta('MOTOR_D');
  if (!e || !d) return '# Este robô precisa de um motor de cada lado (aba Montar) para o modelo ser gerado.\n';
  return [
    '# Anda 30 cm, vira 90 graus para a direita e para.',
    '# Portas conferidas com o robô montado: motor esquerdo em ' + e + ', direito em ' + d + '.',
    'from hub import port',
    'import motor, runloop',
    '',
    'ESQ = ' + e,
    'DIR = ' + d,
    'VEL = 400   # graus por segundo (o motor direito é espelhado: o sinal é invertido)',
    '',
    'def andar(velocidade):',
    '    motor.run(ESQ, velocidade)',
    '    motor.run(DIR, -velocidade)',
    '',
    'def girar(velocidade):',
    '    motor.run(ESQ, velocidade)',
    '    motor.run(DIR, velocidade)',
    '',
    'def parar():',
    '    motor.stop(ESQ)',
    '    motor.stop(DIR)',
    '',
    'async def principal():',
    '    motor.reset_relative_position(ESQ, 0)',
    '    andar(VEL)',
    '    await runloop.until(lambda: abs(motor.relative_position(ESQ)) > 600)',
    '    parar()',
    '    await runloop.sleep_ms(300)',
    '    girar(VEL)',
    '    await runloop.sleep_ms(520)',
    '    parar()',
    '    print("terminou")',
    '',
    'runloop.run(principal())',
    '',
  ].join('\n');
}
