/* ===== Pontuação, chegada e falhas da prova. ===== */
import { distLinha, poligonoTocaRet } from '../dominio/pista/consulta.js';
import { LADRILHO } from '../nucleo/constantes.js';

export const metodosPontuacao = {
  julgar(dt, vel, w, mx, my) {
    const R = this.rota.passos, n = R.length;
    const parado = vel < 0.4 && w < 0.05;
    if (!n) {                                  // cenário livre: sem trilho para seguir
      this.parado = parado ? this.parado + dt : 0;
      if (this.programaFim && this.parado >= 1.5) this.fim = 'programa';
      return;
    }
    if (this.rota.fim === 'chegada') {
      const poli = this.g.casco.map(([a, b]) => this.mundo(a, b));
      const sobre = this.chegadas.some(r => poligonoTocaRet(poli, r));
      if (sobre && parado && R[this.idx].t === 'chegada') {
        this.naChegada += dt;
        if (this.naChegada >= 5) {
          const rg = this.regras, base = Math.max(0, rg.bonusChegada - rg.penalFalha * this.falhas), tempo = Math.floor(Math.max(0, rg.tempoMax - this.t) * rg.bonusTempo);
          this.pontos += base + tempo; this.bonus += tempo;
          this.fim = 'chegada';
          this.registrar('Chegada!');
          this.evento('chegada', 'Chegada: +' + base + (tempo ? ' e +' + tempo + ' pelo tempo' : ''), { pts: base + tempo });
        }
        return;
      }
      this.naChegada = 0;
    }
    this.parado = parado ? this.parado + dt : 0;
    if (this.programaFim && this.parado >= 1.5) { this.fim = 'programa'; return; }
    if (this.parado >= 10) return this.falhar('ficou parado por 10 segundos');

    const c = Math.floor(mx / LADRILHO), r = Math.floor(my / LADRILHO);
    const em = i => { const j = this.rota.ciclo ? (i + n) % n : i; return R[j]; };
    const eh = p => p && p.c === c && p.r === r;
    const desviando = [em(this.idx - 1), em(this.idx), em(this.idx + 1)].some(p => p && p.t === 'obstaculo');
    // quantos ladrilhos avançou (no desvio o robô contorna o ladrilho do obstáculo)
    let avanco = 0;
    if (!eh(em(this.idx))) {
      if (eh(em(this.idx + 1))) avanco = 1;
      else if (desviando) for (let k = 2; k <= 3 && !avanco; k++)
        if (eh(em(this.idx + k)) && Array.from({ length: k }, (_, i) => em(this.idx + i)).some(p => p && p.t === 'obstaculo')) avanco = k;
    }
    if (avanco) {
      for (let a = 0; a < avanco; a++) this.avancar();
    } else if (!eh(em(this.idx)) && !eh(em(this.idx - 1)) && !desviando) {
      // margem: só conta quando o robô entrou de verdade no ladrilho errado
      const lx = mx - c * LADRILHO, ly = my - r * LADRILHO;
      if (lx > 3 && lx < 27 && ly > 3 && ly < 27) return this.falhar('saiu do caminho certo');
      if (c < 0 || r < 0 || c >= this.pista.cols || r >= this.pista.rows) return this.falhar('saiu da arena');
    }
    const [sx, sy] = this.mundo(0, this.g.frenteLinha);
    this.semLinha = (!desviando && distLinha(this.pista, sx, sy) > 7) ? this.semLinha + dt : 0;
    if (this.semLinha > 4) this.falhar('perdeu a linha');
  },
};
