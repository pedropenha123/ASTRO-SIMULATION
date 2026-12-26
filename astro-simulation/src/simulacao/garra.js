/* ===== Garra e vítimas da sala de resgate. ===== */

export const metodosGarra = {
  /* ---- garra e vítimas (cenário de resgate) ---- */
  moverGarra() {
    if (!this.garraPt || !this.cenario) return;
    const q = this.mundo(this.garraPt[0], this.garraPt[1]);
    if (!this.garraAberta && !this.segurando) {
      let melhor = null, d0 = 5;
      for (const v of this.vitimas) if (v.st === 'livre') { const d = Math.hypot(v.x - q[0], v.y - q[1]); if (d < d0) { d0 = d; melhor = v; } }
      if (melhor) { melhor.st = 'presa'; this.segurando = melhor; this.evento('vitima', 'Pegou a vítima ' + melhor.tipo, { acao: 'pegou', v: this.vitimas.indexOf(melhor) }); }
      else this.evento('garra', 'Fechou a garra sem vítima ao alcance');
    } else if (this.garraAberta && this.segurando) {
      const v = this.segurando; v.x = q[0]; v.y = q[1]; this.segurando = null;
      const z = this.cenario.zona;
      if (z && v.x >= z.x && v.x <= z.x + z.w && v.y >= z.y && v.y <= z.y + z.h) {
        v.st = 'resgatada'; this.resgatadas++;
        const rg = this.regras, extra = { acao: 'soltou', v: this.vitimas.indexOf(v), vx: +v.x.toFixed(1), vy: +v.y.toFixed(1) };
        if (rg.multResgate) {                  // manual OBR 2026: a vítima não dá pontos diretos, ela multiplica a nota final
          const m = v.tipo === 'morta' ? rg.multMorta : rg.multViva, txt = String(m).replace('.', ',');
          this.mult *= m; this.somar(0);
          this.registrar('x' + txt + ' vítima ' + v.tipo + ' resgatada');
          this.evento('resgate', 'Vítima ' + v.tipo + ' resgatada: multiplicador x' + txt, Object.assign({ pts: 0, mult: m }, extra));
        } else {
          const pts = v.tipo === 'morta' ? rg.vitimaMorta : rg.vitimaViva;
          this.somar(pts); this.registrar('+' + pts + ' vítima ' + v.tipo + ' resgatada');
          this.evento('resgate', 'Vítima ' + v.tipo + ' resgatada: +' + pts, Object.assign({ pts }, extra));
        }
        if (this.vitimas.every(w => w.st === 'resgatada')) { this.fim = 'resgate'; this.evento('resgate', 'Todas as vítimas foram resgatadas'); }
      } else { v.st = 'livre'; this.evento('vitima', 'Soltou a vítima fora da área de resgate', { acao: 'soltou', v: this.vitimas.indexOf(v), vx: +v.x.toFixed(1), vy: +v.y.toFixed(1) }); }
    }
  },
};
