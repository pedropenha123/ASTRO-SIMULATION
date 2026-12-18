/* ===== Eventos e gravação de amostras da execução. ===== */
import { distLinha } from '../dominio/pista/consulta.js';
import { mulberry32 } from '../nucleo/matematica.js';
import { COD_COR } from './programa-js.js';

export const metodosGravacao = {
  evento(tipo, texto, extra) {
    if (!this.eventos || this.eventos.length >= 600) return;
    const e = { t: +this.t.toFixed(2), tipo, texto, x: +this.x.toFixed(1), y: +this.y.toFixed(1) };
    if (extra) Object.assign(e, extra);
    this.eventos.push(e);
  },

  /* ---- gravação: uma linha de números a cada "passo" segundos ---- */
  iniciarGravacao(passo = 0.1) {
    const g = this.g;
    this.gravando = true; this.passoGrav = passo; this.randGrav = mulberry32(12345);
    this.chLinha = ['ee', 'e', 'm', 'd', 'dd'].filter(k => g.linha[k]);
    this.chCor = ['ce', 'cd'].filter(k => g.cor[k]);
    this.chDist = Object.keys(g.ultra);
    this.canais = ['t', 'x', 'y', 'th', 'vl', 'vr', 'al', 'ar', 'bl', 'z', 'incl', 'erro', 'encE', 'encD', 'yaw',
      ...this.chLinha.map(k => 'luz_' + k), ...this.chCor.map(k => 'cor_' + k), ...this.chDist.map(k => 'dist_' + k)];
    this.limparGravacao();
  },

  limparGravacao() { this.amostras = []; this.proxGrav = 0; this.blocosVistos = []; },

  amostrar(dt, forcar) {
    if (!forcar && this.t + 1e-9 < this.proxGrav) return;
    this.proxGrav = this.t + this.passoGrav;
    const r = (v, c = 1) => { const f = 10 ** c; return Math.round(v * f) / f; };
    let bl = -1;
    const idb = this.folha || this.atual;
    if (idb) {
      bl = this.blocosVistos.indexOf(idb);
      if (bl < 0) { bl = this.blocosVistos.length; this.blocosVistos.push(idb); }
    }
    const [sx, sy] = this.mundo(0, this.g.frenteLinha);
    const erro = this.rota.passos.length ? Math.min(30, distLinha(this.pista, sx, sy)) : 0;
    const gy = this.gyro();
    const rand0 = this.rand; this.rand = this.randGrav;          // não mexe na sequência de ruído da simulação
    const linha = this.chLinha.map(k => r(this.luz(k), 0)), cor = this.chCor.map(k => COD_COR[this.cor(k)]), dist = this.chDist.map(k => r(Math.min(400, this.dist(k)), 1));
    this.rand = rand0;
    this.amostras.push([r(this.t, 2), r(this.x), r(this.y), r(this.th, 3), r(this.vl), r(this.vr), r(this.al, 0), r(this.ar, 0), bl, r(this.z), r(this.incl),
      r(erro, 2), r(this.enc[0], 0), r(this.enc[1], 0), r(gy.yaw), ...linha, ...cor, ...dist]);
  },
};
