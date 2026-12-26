/* ===== Python: os módulos do SPIKE 3 (hub, motor, sensores, runloop...) ligados ao robô simulado. ===== */
import { mapaPortas } from '../../dominio/robo/portas.js';
import { VEL_MAX } from '../../nucleo/constantes.js';
import { Corotina, Corrida, Modulo, lancar, tupla, verdade } from './valores.js';

const CODIGO_COR = { preto: 0, verde: 6, vermelho: 9, branco: 10 };
const REFLEXAO_PRETO = 8, REFLEXAO_BRANCO = 90;      // os mesmos números do código gerado (CAL_PRETO e CAL_BRANCO)
const LETRAS = 'ABCDEF';

/* funções do SPIKE que existem no hub mas ainda não no simulador */
const FALTAM = {
  motor: ['run_to_absolute_position', 'run_to_relative_position', 'status', 'set_duty_cycle'],
  color_sensor: ['rgbi'], distance_sensor: ['clear'],
  motion_sensor: ['angular_velocity', 'acceleration', 'stable', 'gesture', 'up_face', 'quaternion', 'set_yaw_face', 'tap_count'],
  light_matrix: ['show', 'show_image', 'get_pixel', 'set_orientation', 'get_orientation'],
};

export function modulosSpike(sim, E) {
  const M = mapaPortas(sim.robo), g = sim.g;
  const motores = new Map(), luz = new Map(), cor = new Map(), dist = new Map();
  let matrixPorta = -1;
  for (const q of M.uso) {
    if (q.porta === null) continue;
    const i = LETRAS.indexOf(q.porta);
    if (/^MOTOR_E/.test(q.chave)) motores.set(i, 'e'); else if (/^MOTOR_D/.test(q.chave)) motores.set(i, 'd'); else if (q.chave === 'GARRA') motores.set(i, 'g');
    else if (q.chave.startsWith('LINHA_')) luz.set(i, q.chave.slice(6).toLowerCase());
    else if (q.chave.startsWith('COR_')) cor.set(i, q.chave.slice(4).toLowerCase());
    else if (q.chave.startsWith('DIST_')) dist.set(i, q.chave.slice(5).toLowerCase());
    else if (q.chave === 'MATRIX') matrixPorta = i;
  }
  const vel = [0, 0, 0, 0, 0, 0], ref = [0, 0, 0, 0, 0, 0];
  let garraGraus = 0, yawRef = 0;
  const pixels = new Set();

  const porta = (p, quem) => {
    if (typeof p !== 'number' || !Number.isInteger(p) || p < 0 || p > 5) throw lancar('TypeError', quem + '(): a porta precisa ser port.A até port.F (veio ' + (p === null ? 'None, ou seja, não há porta livre no hub' : String(p)) + ')');
    return p;
  };
  const doTipo = (mapa, tipo, quem) => (p => { const i = porta(p, quem), v = mapa.get(i); if (v === undefined) throw lancar('OSError', 'nenhum ' + tipo + ' ligado na porta ' + LETRAS[i] + ' (confira as ligações na aba Eletrônica)'); return v; });
  const motorDa = (p, quem) => { const i = porta(p, quem); if (!motores.has(i)) throw lancar('OSError', 'nenhum motor ligado na porta ' + LETRAS[i] + ' (confira as ligações na aba Eletrônica)'); return i; };

  const forca = lado => {
    const v = [...motores].filter(([, l]) => l === lado).map(([i]) => vel[i]);
    if (!v.length) return 0;
    return (lado === 'e' ? 1 : -1) * (v.reduce((a, b) => a + b, 0) / v.length) / VEL_MAX * 100;      // o motor direito é espelhado: positivo = para trás
  };
  const aplicar = () => sim.motores(forca('e'), forca('d'));
  const bruto = i => { const l = motores.get(i); return l === 'e' ? sim.enc[0] : l === 'd' ? -sim.enc[1] : garraGraus; };
  const grau = 360 / (Math.PI * g.diam);
  const velAtual = i => { const l = motores.get(i); return l === 'e' ? sim.vl * grau : l === 'd' ? -sim.vr * grau : 0; };
  const argVel = (a, kw, k) => { const v = a[k] !== undefined ? a[k] : kw && kw.velocity !== undefined ? kw.velocity : undefined; if (typeof v !== 'number' && typeof v !== 'boolean') throw lancar('TypeError', 'motor: falta a velocidade (número, em graus por segundo)'); return +v; };
  const assinc = gen => new Corotina(gen);

  const motor = {
    run: (a, kw) => { const i = motorDa(a[0], 'motor.run'); vel[i] = argVel(a, kw, 1); aplicar(); return null; },
    stop: a => { const i = motorDa(a[0], 'motor.stop'); vel[i] = 0; aplicar(); return null; },
    velocity: a => Math.round(velAtual(motorDa(a[0], 'motor.velocity'))),
    relative_position: a => { const i = motorDa(a[0], 'motor.relative_position'); return Math.round(bruto(i) - ref[i]); },
    absolute_position: a => { const i = motorDa(a[0], 'motor.absolute_position'); const x = ((bruto(i) % 360) + 360) % 360; return Math.round(x > 180 ? x - 360 : x); },
    reset_relative_position: a => { const i = motorDa(a[0], 'motor.reset_relative_position'); ref[i] = bruto(i) - (typeof a[1] === 'number' ? a[1] : 0); return null; },
    run_for_time: (a, kw) => {
      const i = motorDa(a[0], 'motor.run_for_time'), ms = a[1], v = argVel(a, kw, 2);
      return assinc((function* () { vel[i] = v; aplicar(); yield* sim.esperarTempo(ms / 1000); vel[i] = 0; aplicar(); })());
    },
    run_for_degrees: (a, kw) => {
      const i = motorDa(a[0], 'motor.run_for_degrees'), graus = a[1], v = argVel(a, kw, 2), dir = (graus < 0 ? -1 : 1) * (v < 0 ? -1 : 1);
      return assinc((function* () {
        if (motores.get(i) === 'g') { sim.garraAberta = dir > 0; garraGraus += graus * (v < 0 ? -1 : 1); yield* sim.esperarTempo(0.3); sim.moverGarra(); return; }
        const ini = bruto(i), limite = sim.t + 30;
        vel[i] = dir * Math.abs(v); aplicar();
        while (Math.abs(bruto(i) - ini) < Math.abs(graus) && sim.t < limite) yield;
        vel[i] = 0; aplicar();
      })());
    },
  };

  const lerLuz = i => { const k = luz.get(i); if (k !== undefined) return sim.luz(k); const c = cor.get(i); return c === undefined ? undefined : { preto: 5, branco: 95 }[sim.cor(c)] || 72; };
  const sensorCor = doTipo(cor, 'sensor de cor', 'color_sensor.color');
  const color_sensor = {
    color: a => CODIGO_COR[sim.cor(sensorCor(a[0]))],
    reflection: a => {
      const i = porta(a[0], 'color_sensor.reflection'), v = lerLuz(i);
      if (v === undefined) throw lancar('OSError', 'nenhum sensor de luz ou de cor ligado na porta ' + LETRAS[i] + ' (confira as ligações na aba Eletrônica)');
      return Math.round(REFLEXAO_PRETO + v * (REFLEXAO_BRANCO - REFLEXAO_PRETO) / 100);
    },
  };
  const sensorDist = doTipo(dist, 'sensor de distância', 'distance_sensor.distance');
  const mm = d => (d >= 400 ? -1 : Math.round(d * 10));
  const distance_sensor = { distance: a => mm(sim.dist(sensorDist(a[0]))) };

  const dadosMatrix = () => M.matrix.map(q => {
    if (q.chave.startsWith('LINHA_')) return Math.round(sim.luz(q.chave.slice(6).toLowerCase()));
    if (q.chave.startsWith('COR_')) return CODIGO_COR[sim.cor(q.chave.slice(4).toLowerCase())];
    const d = sim.dist(q.chave.slice(5).toLowerCase());
    return d >= 400 ? 8190 : Math.round(d * 10);
  });
  const device = {
    data: a => { const i = porta(a[0], 'device.data'); if (i !== matrixPorta) throw lancar('OSError', 'a porta ' + LETRAS[i] + ' não tem o adaptador dos sensores MATRIX (confira as ligações na aba Eletrônica)'); return dadosMatrix(); },
    ready: a => porta(a[0], 'device.ready') === matrixPorta,
    id: a => (porta(a[0], 'device.id') === matrixPorta ? 61 : 0),
  };

  const giro = () => { const y = (((sim.gyro().yaw - yawRef) % 360) + 540) % 360 - 180; return Math.round(y * 10); };     // dá a volta em ±180°, como o hub
  const motion_sensor = {
    tilt_angles: () => tupla([giro(), Math.round(sim.incl * 10), 0]),
    reset_yaw: a => { yawRef = sim.gyro().yaw - (typeof a[0] === 'number' ? a[0] / 10 : 0); return null; },
  };
  const light_matrix = {
    set_pixel: a => { const k = a[0] + ',' + a[1]; if ((a[2] === undefined ? 100 : a[2]) > 0) pixels.add(k); else pixels.delete(k); sim.led = pixels.size > 0; return null; },
    clear: () => { pixels.clear(); sim.led = false; return null; },
    write: a => assinc((function* () { sim.led = true; sim.registrar('Tela do hub: ' + E.texto(a[0])); yield* sim.esperarTempo(Math.min(2, 0.15 * String(E.texto(a[0])).length + 0.3)); sim.led = pixels.size > 0; })()),
  };
  const sound = {
    beep: a => assinc((function* () { sim.bip = true; yield* sim.esperarTempo((a[1] === undefined ? 500 : a[1]) / 1000); sim.bip = false; })()),
    stop: () => { sim.bip = false; return null; }, volume: () => null,
  };
  const runloop = {
    sleep_ms: a => assinc(sim.esperarTempo((typeof a[0] === 'number' ? a[0] : 0) / 1000)),
    run: a => new Corrida(a[0]),
    until: (a, kw) => assinc((function* () {
      const limite = (a[1] !== undefined ? a[1] : kw && kw.timeout) > 0 ? sim.t + (a[1] !== undefined ? a[1] : kw.timeout) / 1000 : Infinity;
      while (!verdade(E.chamar(a[0], [])) && sim.t < limite) yield;
    })()),
  };

  const port = new Modulo('port', Object.fromEntries([...LETRAS].map((l, i) => [l, i])));
  const modulo = (nome, attrs) => {
    for (const f of FALTAM[nome] || []) if (!attrs[f]) attrs[f] = () => { throw lancar('NotImplementedError', nome + '.' + f + '() existe no SPIKE, mas o simulador ainda não tem'); };
    return new Modulo(nome, attrs);
  };
  const m = {
    motor: modulo('motor', motor), color_sensor: modulo('color_sensor', color_sensor), distance_sensor: modulo('distance_sensor', distance_sensor), device: modulo('device', device),
    runloop: modulo('runloop', runloop),
    color: new Modulo('color', { BLACK: 0, MAGENTA: 1, PURPLE: 2, BLUE: 3, AZURE: 4, TURQUOISE: 5, GREEN: 6, YELLOW: 7, ORANGE: 8, RED: 9, WHITE: 10, UNKNOWN: -1 }),
  };
  const msn = modulo('motion_sensor', motion_sensor), lm = modulo('light_matrix', light_matrix), so = modulo('sound', sound);
  m.hub = new Modulo('hub', { port, motion_sensor: msn, light_matrix: lm, sound: so });
  m.motion_sensor = msn; m.light_matrix = lm; m.sound = so;
  return m;
}
