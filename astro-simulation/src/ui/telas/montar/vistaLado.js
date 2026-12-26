/* ===== Montar: robô visto de lado chegando numa rampa, com os pontos do bico arrastáveis. ===== */
import { aplicarPerfil, perfilBico } from '../../../dominio/robo/bico.js';
import { noRobo } from '../../../dominio/robo/formas.js';
import { analisar, apoios, cantosPeca, pontosBaixos } from '../../../dominio/robo/geometria.js';
import { zBase } from '../../../dominio/robo/pecas.js';
import { limitar } from '../../../nucleo/matematica.js';
import { $ } from '../../base/dom.js';

/* ctx: { R, selecionada, angulo, redesenhar, registrar, mudou } — o estado continua na tela Montar */
export function criarVistaLado(ctx) {
  /* Robô visto de lado chegando numa rampa: mostra onde ele encosta. */
  function renderLado() {
    const sv = $('#lado');
    if (!sv) return;
    const r = ctx.R(), a = analisar(r), t = ctx.angulo() * Math.PI / 180, tg = Math.tan(t);
    const apoio = a.rampaFrente.apoio;
    const ys = r.chassi.pontos.map(q => q[1]).concat(...r.pecas.map(p => cantosPeca(p).map(q => q[1])));
    const x0 = Math.min(...ys, ...apoios(r).map(q => q.y - q.r)) - 1.2, x1 = Math.max(...ys) + 1;
    const pe = apoio ? apoio.y + apoio.r * Math.tan(t / 2) : x1;
    const xf = x1 + 6, topo = Math.max(a.altura, (xf - pe) * tg, 5) + 0.8;
    sv.setAttribute('viewBox', `${x0} ${-topo} ${xf - x0} ${topo + 1}`);
    let s = `<polygon class="ramp" points="${pe},0 ${xf},0 ${xf},${-(xf - pe) * tg}"/><line class="ch" x1="${x0}" y1="0" x2="${xf}" y2="0"/>`;
    const caixa = (ya, yb, za, zb, cl, rx = 0.15) => `<rect class="${cl}" x="${ya}" y="${-zb}" width="${Math.max(0.1, yb - ya)}" height="${Math.max(0.1, zb - za)}" rx="${rx}"/>`;
    const cy = r.chassi.pontos.map(q => q[1]);
    s += caixa(Math.min(...cy), Math.max(...cy), r.chassi.z, r.chassi.z + r.chassi.esp, 'pc', 0.1);
    for (const p of r.pecas) {
      const ey = cantosPeca(p).map(q => q[1]), ya = Math.min(...ey), yb = Math.max(...ey), z = zBase(r, p);
      if (p.tipo === 'roda') s += `<circle class="rd" cx="${p.y}" cy="${-p.l / 2}" r="${p.l / 2}"/>`;
      else if (p.tipo === 'boba') s += `<circle class="rd" cx="${p.y}" cy="${-Math.min(p.w, p.h) / 2}" r="${Math.min(p.w, p.h) / 2}"/>`;
      else if (p.tipo === 'esteira') s += caixa(ya, yb, 0, p.h, 'rd', p.h / 2);
      else if (p.tipo === 'bico') {
        const per = perfilBico(p);
        s += `<polygon class="bico" points="${per.map(([u, v]) => noRobo(p, 0, u)[1] + ',' + -(z + v)).join(' ')}"/>`;
        if (p.id === ctx.selecionada()) per.forEach(([u, v], i) => { s += `<circle class="alca" data-pt="${i}" cx="${noRobo(p, 0, u)[1]}" cy="${-(z + v)}" r="0.45"/>`; });
      } else s += caixa(ya, yb, z, z + p.h, ['linha', 'cor', 'ultra', 'tracer'].includes(p.tipo) ? 'sensor' : 'pc');
    }
    if (apoio) for (const q of pontosBaixos(r)) if (q.z < (q.y - pe) * tg - 1e-9) s += `<circle class="bate" cx="${q.y}" cy="${-q.z}" r="0.45"/>`;
    sv.innerHTML = s;
    const lim = a.rampaFrente, tx = $('#lado-texto'), ok = lim.angulo >= ctx.angulo();
    tx.className = 'nota ' + (ok ? 'ok' : 'ruim');
    tx.textContent = ok ? `Passa na rampa de ${ctx.angulo()}°. Aguenta até ${Math.min(lim.angulo, 44)}° na frente.`
      : `Bate na rampa de ${ctx.angulo()}°: ${lim.peca}. Aguenta até ${lim.angulo}°. Aproxime a roda, suba a peça ou use um bico chanfrado.`;
    const bico = r.pecas.find(q => q.id === ctx.selecionada() && q.tipo === 'bico');
    if (bico) tx.textContent += ' Arraste os pontos laranja para dar a forma ao bico.';
  }

  /* arrastar os pontos do bico na vista de lado */
  let arrastoLado = null;
  function iniciarLado() {
    const sv = $('#lado');
    const ponto = e => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(sv.getScreenCTM().inverse()); return [q.x, -q.y]; };
    sv.addEventListener('pointerdown', e => {
      const p = ctx.R().pecas.find(q => q.id === ctx.selecionada());
      if (!p || p.tipo !== 'bico') return;
      let melhor = null, dist = 28;                       // o ponto mais perto do dedo (até 28 px)
      sv.querySelectorAll('[data-pt]').forEach(h => {
        const r = h.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.x + r.width / 2), e.clientY - (r.y + r.height / 2));
        if (d < dist) { dist = d; melhor = h; }
      });
      if (!melhor) return;
      arrastoLado = { p, i: +melhor.dataset.pt, antes: JSON.stringify(ctx.R()), mexeu: false };
      if (!p.perfil) p.perfil = perfilBico(p).map(q => q.slice());
      sv.setPointerCapture(e.pointerId);
    });
    sv.addEventListener('pointermove', e => {
      if (!arrastoLado) return;
      const { p, i } = arrastoLado, [x, z] = ponto(e), c = Math.cos(p.rot * Math.PI / 180);
      if (Math.abs(c) < 0.5) return;
      const u = limitar(Math.round((x - p.y) / c * 10) / 10, -15, 15), v = limitar(Math.round((z - zBase(ctx.R(), p)) * 10) / 10, 0, 10);
      const per = p.perfil.map(q => q.slice());
      if (per[i][0] === u && per[i][1] === v) return;
      per[i] = [u, v];
      aplicarPerfil(p, per);
      arrastoLado.mexeu = true;
      ctx.redesenhar();
    });
    const soltar = () => {
      if (!arrastoLado) return;
      const a = arrastoLado; arrastoLado = null;
      if (a.mexeu) { ctx.registrar(a.antes); ctx.mudou(); }
    };
    sv.addEventListener('pointerup', soltar);
    sv.addEventListener('pointercancel', soltar);
  }

  return { render: renderLado, iniciar: iniciarLado };
}
