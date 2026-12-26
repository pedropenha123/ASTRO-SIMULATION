/* ===== O simulador: estado do robô, passo de física e montagem dos métodos. ===== */
import { normalizarFisica } from '../dominio/configuracao/fisica.js';
import { normalizarRegras } from '../dominio/configuracao/regras.js';
import { poligonoTocaRet, relevoEm, retangulosDe } from '../dominio/pista/consulta.js';
import { LADRILHOS } from '../dominio/pista/ladrilhos.js';
import { DIRS, tracarRota } from '../dominio/pista/rota.js';
import { noRobo } from '../dominio/robo/formas.js';
import { analisar } from '../dominio/robo/geometria.js';
import { LADRILHO } from '../nucleo/constantes.js';
import { clonar, gauss, limitar } from '../nucleo/matematica.js';
import { FIM } from './auxiliares.js';
import { metodosGarra } from './garra.js';
import { metodosGravacao } from './gravacao.js';
import { metodosInterprete } from './interprete.js';
import { metodosPontuacao } from './pontuacao.js';
import { executarPython } from './python/index.js';
import { metodosSensores } from './sensores.js';

const br2 = n => n.toFixed(0);

export class Sim {
  constructor(robo, pista, prog, opc = {}) {
    this.robo = robo; this.pista = pista; this.prog = clonar(prog);
    this.g = analisar(robo);
    this.rota = tracarRota(pista);
    this.fis = normalizarFisica(opc.fisica); this.regras = normalizarRegras(opc.regras);
    this.rand = opc.rand || Math.random;
    this.obstaculos = retangulosDe(pista, 'obstaculo');
    this.lombadas = retangulosDe(pista, 'lombadas');
    this.chegadas = retangulosDe(pista, 'marcas');
    this.cenario = pista.cenario || null;
    if (this.cenario) this.obstaculos = this.obstaculos.concat(this.cenario.obstaculos.map(o => [o.x, o.y, o.w, o.h]));
    this.ruido = !!opc.ruido; this.livre = !!opc.livre;        // livre: sem juiz, para bancada de sensores
    const rg = this.regras, vitimas = this.cenario ? this.cenario.vitimas : [];
    const vit = rg.multResgate ? 0 : vitimas.reduce((s, v) => s + (v.tipo === 'morta' ? rg.vitimaMorta : rg.vitimaViva), 0);
    const nPassos = this.rota.passos.length, cp = rg.checkpoints && !this.rota.ciclo ? 5 * Math.max(0, this.rota.fim === 'chegada' ? nPassos - 1 : nPassos) : 0;
    const baseMax = this.rota.passos.reduce((s, p) => s + (LADRILHOS[p.t].pontos || 0), 0) + (this.rota.fim === 'chegada' ? rg.bonusChegada : 0) + vit + cp;
    this.pontosMax = rg.multResgate ? Math.ceil(baseMax * vitimas.reduce((m, v) => m * (v.tipo === 'morta' ? rg.multMorta : rg.multViva), 1) - 1e-9) : baseMax;
    const pg = robo.pecas.find(p => p.tipo === 'garra');
    this.garraPt = pg ? (q => [q[0], q[1] - this.g.yEixo])(noRobo(pg, 0, pg.l / 2)) : null;
    this.gravando = false;
    this.reiniciar();
    if (opc.gravar) this.iniciarGravacao(opc.passoGravacao);
  }

  reiniciar() {
    this.t = 0; this.pontos = 0; this.base = 0; this.mult = 1; this.tentativa = 1; this.falhas = 0; this.voltas = 0; this.tempoVolta = 0;
    this.idx = 0; this.pontuados = new Set(); this.logs = []; this.rastro = [];
    this.fim = null; this.falha = null;
    this.colisoes = 0; this.penalidades = 0; this.bonus = 0; this.reposicoes = 0; this.ultColisao = -9;
    this.eventos = []; this.estat = { saturado: 0, derrapando: 0, movendo: 0 };
    this.enc = [0, 0]; this.yawErro = 0; this.segurando = null; this.resgatadas = 0;
    this.vitimas = this.cenario ? this.cenario.vitimas.map(v => ({ x: v.x, y: v.y, tipo: v.tipo === 'morta' ? 'morta' : 'viva', st: 'livre' })) : [];
    if (this.gravando) this.limparGravacao();
    const p = this.rota.passos[0];
    if (p) this.posicionar(p);
    else if (this.cenario) { this.x = this.cenario.partida.x; this.y = this.cenario.partida.y; this.th = this.cenario.partida.graus * Math.PI / 180; }
    else { this.x = 45; this.y = 45; this.th = 0; }
    this.reiniciarPrograma();
  }

  posicionar(passo) {
    const dir = passo.saida === null ? (passo.entrada + 2) % 4 : passo.entrada === passo.saida ? passo.saida : (passo.entrada + 2) % 4;
    const [dx, dy] = DIRS[dir];
    const recuo = limitar(this.g.frenteLinha - 2, 0, 12);
    this.x = (passo.c + 0.5) * LADRILHO - dx * recuo;
    this.y = (passo.r + 0.5) * LADRILHO - dy * recuo;
    if (passo.t !== 'partida' && passo.t !== 'reta') {   // volta para o começo do ladrilho
      this.x = (passo.c + 0.5) * LADRILHO - dx * (15 + this.g.frenteLinha - 1);
      this.y = (passo.r + 0.5) * LADRILHO - dy * (15 + this.g.frenteLinha - 1);
    }
    this.th = dir * Math.PI / 2;
  }

  reiniciarPrograma() {
    this.vl = this.vr = this.al = this.ar = 0;
    this.odom = 0; this.giro = 0; this.parado = 0; this.semLinha = 0; this.naChegada = 0;
    this.led = false; this.bip = false; this.garraAberta = true; this.ultima = 0;
    this.atual = null; this.folha = null; this.programaFim = false; this.falha = null;
    this.rampaOk = false; this.falhaRampa = false; this.z = 0; this.incl = 0;
    this.vars = {};
    for (const nome of this.prog.vars || []) this.vars[nome] = 0;
    this.erroPrograma = null; this.guarda = 0;
    this.gen = this.prog.py ? executarPython(this) : this.prog.js ? this.executarJS() : this.executar(this.prog.main, 0);
  }

  voltarAoLadrilho() {
    const p = this.rota.passos[this.idx];
    if (p) this.posicionar(p);
    else if (this.cenario) { this.x = this.cenario.partida.x; this.y = this.cenario.partida.y; this.th = this.cenario.partida.graus * Math.PI / 180; }
    this.rastro = [];
    this.reposicoes++; this.tentativa++;
    if (this.segurando) { this.segurando.st = 'livre'; this.segurando = null; }
    this.evento('reposicao', 'Reposicionado no ladrilho ' + (this.idx + 1) + ' (reposição ' + this.reposicoes + ')');
    this.reiniciarPrograma();
  }

  registrar(txt) { this.logs.push(txt); if (this.logs.length > 40) this.logs.shift(); }

  falhar(motivo) {
    if (this.falha || this.fim) return;
    this.falha = motivo; this.falhas++;
    this.registrar('Falha de progresso: ' + motivo);
    this.evento('falha', motivo);
    if (this.gravando) this.amostrar(0, true);
  }

  step(dt) {
    if (this.fim || this.falha) return;
    this.t += dt;
    if (!this.programaFim) {
      try {
        if (this.gen.next().done) { this.programaFim = true; this.motores(0, 0); }
      } catch (e) {
        if (e === FIM) { this.programaFim = true; this.motores(0, 0); this.atual = null; }
        else if (this.prog.js || this.prog.py) {       // erro no código do aluno: vai para o monitor, não derruba a tela
          this.erroPrograma = String(e && e.message || e);
          this.registrar('Erro no programa: ' + this.erroPrograma); this.evento('erro-programa', this.erroPrograma);
          this.programaFim = true; this.motores(0, 0); this.atual = null;
        } else throw e;
      }
    }
    this.guarda = 0;
    const g = this.g, fis = this.fis, real = fis.modo === 'realista';
    const alvo = p => Math.abs(p) < 8 ? 0 : p / 100 * g.vmax;   // motor fraco não sai do lugar
    const [mx, my] = this.mundo(0, g.frenteLinha / 2);
    const naLombada = this.lombadas.some(r => mx >= r[0] - 1 && mx <= r[0] + r[2] + 1 && my >= r[1] - 1 && my <= r[1] + r[3] + 1);
    const hx = Math.sin(this.th), hy = -Math.cos(this.th);
    const rv = relevoEm(this.pista, mx, my, hx, hy);
    const sen = rv.tan / Math.hypot(1, rv.tan);                  // seno da inclinação para a frente
    const vtE = alvo(this.al), vtD = alvo(this.ar) * (1 - fis.difMotores / 100);
    if (!real) {
      const k = Math.min(1, dt / fis.tau);
      this.vl += (vtE - this.vl) * k;
      this.vr += (vtD - this.vr) * k;
    } else {
      const mw = fis.massa / 2, tracao = fis.atritoPiso * mw * 9.81, aMax = Math.min(fis.forcaMotor, tracao) / mw * 100, kp = 1 / fis.tau;
      for (const lado of ['vl', 'vr']) {
        const pedido = kp * ((lado === 'vl' ? vtE : vtD) - this[lado]);
        if (Math.abs(pedido) > aMax) { this.estat.saturado += dt / 2; if (tracao < fis.forcaMotor) this.estat.derrapando += dt / 2; }
        let a = Math.max(-aMax, Math.min(aMax, pedido)) - 981 * sen;           // motor limitado pela tração; gravidade na rampa
        if (Math.abs(this[lado]) > 0.05) a -= Math.sign(this[lado]) * fis.atritoRolamento * 981;
        this[lado] += a * dt;
      }
    }
    const bruta = (this.vl + this.vr) / 2, sentido = bruta >= 0 ? 1 : -1;
    const subir = sen * sentido;                                  // seno da inclinação no sentido em que anda
    const fatorRampa = real ? 1 : subir >= 0 ? Math.max(0.3, 1 - 1.2 * subir) : 1 + 0.8 * -subir;   // sobe devagar, desce rápido
    this.z = rv.z; this.incl = Math.atan(rv.tan) * 180 / Math.PI;
    const atrito = naLombada ? 0.6 : 1;
    const vel = bruta * atrito * fatorRampa, w = (this.vl - this.vr) / g.bitola * atrito;
    const horiz = vel / Math.hypot(1, rv.tan);                                  // avanço no mapa visto de cima
    const antes = [this.x, this.y, this.th];
    this.th += w * dt;
    this.x += Math.sin(this.th) * horiz * dt;
    this.y -= Math.cos(this.th) * horiz * dt;
    if (this.obstaculos.length || this.cenario) {
      const poli = g.casco.map(([a, b]) => this.mundo(a, b));
      const bateu = this.obstaculos.some(o => poligonoTocaRet(poli, o));
      const parede = !bateu && this.cenario && this.cenario.paredes && this.pista.cols && poli.some(([a, b]) => a < 0 || b < 0 || a > this.pista.cols * LADRILHO || b > this.pista.rows * LADRILHO);
      if (bateu || parede) {
        [this.x, this.y, this.th] = antes;
        if (this.t - this.ultColisao > 0.4) {
          this.colisoes++;
          this.evento('colisao', (bateu ? 'Bateu em um obstáculo' : 'Encostou na parede') + ' a ' + br2(Math.abs(vel)) + ' cm/s', { v: Math.abs(vel) });
          if (bateu && this.regras.penalColisao) { this.penalidades += this.regras.penalColisao; this.somar(-this.regras.penalColisao); }
        }
        this.ultColisao = this.t;
        if (bateu && this.regras.colisao === 'falha') { this.falhar('bateu no obstáculo'); return; }
        this.vl *= -fis.restituicao; this.vr *= -fis.restituicao;
        this.motores(this.al, this.ar);
      }
    }
    if (Math.abs(vel) > 0.3) {          // a ponta que vai na frente encosta na rampa?
      const pt = this.mundo(0, sentido > 0 ? g.frenteY : g.trasY);
      const rp = relevoEm(this.pista, pt[0], pt[1], Math.sin(this.th), -Math.cos(this.th));
      if (rp.tan * sentido > 1e-6) {
        if (!this.rampaOk) {
          this.rampaOk = true;
          const lim = sentido > 0 ? g.rampaFrente : g.rampaTras, ang = this.pista.angulo || 20;
          if (lim.angulo < ang) {
            this.falhaRampa = true;
            return this.falhar('ficou preso na rampa de ' + ang + '°: ' + lim.peca + ' bate antes de a roda subir (este robô aguenta até ' + lim.angulo + '°)');
          }
        }
      } else this.rampaOk = false;
    }
    this.odom += Math.abs(vel) * dt;
    this.giro += Math.abs(w) * dt * 180 / Math.PI;
    const grau = 360 / (Math.PI * g.diam);
    this.enc[0] += this.vl * dt * grau; this.enc[1] += this.vr * dt * grau;
    this.yawErro += (fis.derivaGiro / 60) * dt + (this.ruido ? gauss(this.rand) * fis.ruidoGiro * Math.sqrt(dt) : 0);
    if (Math.abs(vel) > 1) this.estat.movendo += dt;
    if (this.segurando) { const q = this.mundo(this.garraPt[0], this.garraPt[1]); this.segurando.x = q[0]; this.segurando.y = q[1]; }
    const ult = this.rastro[this.rastro.length - 1];
    if (!ult || Math.hypot(ult[0] - mx, ult[1] - my) > 1) { this.rastro.push([mx, my]); if (this.rastro.length > 900) this.rastro.shift(); }
    if (!this.livre) this.julgar(dt, Math.abs(vel), Math.abs(w), mx, my);
    if (this.t >= this.regras.tempoMax && !this.fim) this.fim = 'tempo';
    if (this.gravando) this.amostrar(dt, !!this.fim);          // a última amostra é o estado final: o replay termina onde a execução terminou
  }

  avancar() {
    const R = this.rota.passos, atual = R[this.idx], pts = LADRILHOS[atual.t].pontos;
    this.checkpoint();
    if (pts && !this.pontuados.has(this.idx)) {
      this.somar(pts); this.pontuados.add(this.idx);
      this.registrar('+' + pts + ' ' + LADRILHOS[atual.t].nome);
      this.evento('ponto', '+' + pts + ' ' + LADRILHOS[atual.t].nome, { pts });
    } else if (!this.pontuados.has(this.idx)) this.pontuados.add(this.idx);
    this.evento('ladrilho', 'Saiu de ' + LADRILHOS[atual.t].nome + ' (' + atual.c + ',' + atual.r + ')');
    this.idx = this.rota.ciclo ? (this.idx + 1) % R.length : this.idx + 1;
    if (this.rota.ciclo && this.idx === 0) {
      this.voltas++;
      this.registrar('Volta ' + this.voltas + ' em ' + (this.t - this.tempoVolta).toFixed(1).replace('.', ',') + ' s');
      this.tempoVolta = this.t;
    }
  }
}

Object.assign(Sim.prototype, metodosSensores, metodosInterprete, metodosPontuacao, metodosGravacao, metodosGarra);
