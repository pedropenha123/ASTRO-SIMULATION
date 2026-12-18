/* ===== Sensores simulados: luz, cor, posição da linha, distância e giroscópio. ===== */
import { corEm, raioRet } from '../dominio/pista/consulta.js';
import { gauss, limitar } from '../nucleo/matematica.js';
import { RAIO_VITIMA, raioCirculo } from './auxiliares.js';

export const metodosSensores = {
  mundo(lx, ly) {
    const c = Math.cos(this.th), s = Math.sin(this.th);
    return [this.x + c * lx + s * ly, this.y + s * lx - c * ly];
  },

  corSensor(s) {
    const [x, y] = this.mundo(s.x, s.y);
    return corEm(this.pista, x, y);
  },

  luz(k) {
    const s = this.g.linha[k];
    if (!s) return 100;
    let soma = 0, n = 0;
    for (const [px, py] of s.pts)
      for (const [dx, dy] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
        const c = this.corSensor({ x: px + dx, y: py + dy });
        soma += c === 'preto' ? 5 : c === 'branco' ? 95 : 72; n++;
      }
    return limitar(soma / n + (this.ruido ? (this.rand() - 0.5) * this.fis.ruidoLinha : 0), 0, 100);
  },

  cor(k) { const s = this.g.cor[k]; return s ? this.corSensor(s) : 'branco'; },

  posLinha() {
    let soma = 0, peso = 0;
    for (const k in this.g.linha) {
      const d = Math.max(0, 60 - this.luz(k));
      soma += this.g.linha[k].pos * d; peso += d;
    }
    if (peso > 8) this.ultima = soma / peso;
    else this.ultima = (this.g.nLinha >= 3 && Math.abs(this.ultima) >= 50) ? Math.sign(this.ultima) * 100 : 0;
    return this.ultima;
  },

  dist(lado) {
    const s = this.g.ultra[lado];
    if (!s) return 400;
    const [ox, oy] = this.mundo(s.x, s.y);
    let m = 400;
    for (const d of [-0.14, 0, 0.14]) {
      const a = this.th + s.ang + d;
      for (const o of this.obstaculos) m = Math.min(m, raioRet(ox, oy, Math.sin(a), -Math.cos(a), o));
      for (const v of this.vitimas) if (v.st === 'livre') m = Math.min(m, raioCirculo(ox, oy, Math.sin(a), -Math.cos(a), v.x, v.y, RAIO_VITIMA));
    }
    if (this.ruido && m < 400) m = Math.max(0, Math.round((m + gauss(this.rand) * this.fis.ruidoUltra) * 10) / 10);
    return m;
  },

  gyro() { return { yaw: this.th * 180 / Math.PI + this.yawErro, pitch: this.incl, roll: 0 }; },
};
