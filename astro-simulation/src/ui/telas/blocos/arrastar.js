/* ===== Programação em blocos: arrastar e soltar (mouse e toque). ===== */
import { BLOCOS, novoBloco } from '../../../dominio/programa/blocos.js';
import { el } from '../../base/dom.js';

/* ctx compartilha o estado da tela: { paleta, area, infoBloco, infoLista, infoSlot, engolirClique, P, guardar, remover, fimPrincipal, mudou } */
export function ligarArrastar(ctx) {
  const { paleta, area, infoBloco, infoLista, infoSlot, P, guardar, remover, fimPrincipal, mudou } = ctx;
  let drag = null;

  document.addEventListener('pointerdown', e => {
    ctx.engolirClique = false;
    if (e.button > 0 || e.target.closest('input,select,button')) return;
    const b = e.target.closest('.blk, .rep');
    if (!b || !(paleta.contains(b) || area.contains(b))) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.pega')) return;   // no toque, arrasta pela alça ⠿
    drag = { el: b, x0: e.clientX, y0: e.clientY, daPaleta: paleta.contains(b), ativo: false, id: e.pointerId };
    if (e.pointerType === 'mouse') e.preventDefault();
  });

  const marcador = el('div', { class: 'marcador' });
  function limparAlvo() {
    marcador.remove();
    area.querySelectorAll('.slot.alvo').forEach(n => n.classList.remove('alvo'));
  }
  function acharAlvo(x, y) {
    const e = document.elementFromPoint(x, y);
    if (!e) return null;
    if (paleta.contains(e)) return drag.daPaleta ? null : { apagar: true };
    if (!area.contains(e)) return null;
    const def = BLOCOS[drag.t];
    if (def.k) {
      let s = e.closest('.slot');
      while (s && s.dataset.tipo !== def.k) s = s.parentElement.closest('.slot');
      return s && area.contains(s) && !drag.el.contains(s) ? { slot: s } : null;
    }
    let lista = e.closest('.lista');
    if (!lista) { const r = e.closest('.roteiro'); if (r) lista = r.querySelector(':scope > .lista'); }
    if (!lista) return drag.daPaleta ? { fim: true } : null;
    if (drag.el.contains(lista)) return null;
    const filhos = [...lista.children].filter(c => c.classList.contains('blk') && c !== drag.el);
    const antes = filhos.find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;
    return { lista, antes };
  }

  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ativo) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.ativo = true;
      drag.t = drag.daPaleta ? drag.el.dataset.t || infoBloco.get(drag.el).no.t : infoBloco.get(drag.el).no.t;
      drag.fantasma = el('div', { class: 'fantasma' }, drag.el.cloneNode(true));
      // cloneNode não copia a opção escolhida nos menus
      const orig = drag.el.querySelectorAll('select');
      drag.fantasma.querySelectorAll('select').forEach((s, i) => { s.value = orig[i].value; });
      document.body.append(drag.fantasma);
      if (!drag.daPaleta) drag.el.classList.add('arrastando');
    }
    drag.fantasma.style.left = (e.clientX - 14) + 'px';
    drag.fantasma.style.top = (e.clientY - 12) + 'px';
    const r = area.getBoundingClientRect();
    if (e.clientX > r.left && e.clientX < r.right) {
      if (e.clientY > r.bottom - 36) area.scrollTop += 10;
      else if (e.clientY < r.top + 36) area.scrollTop -= 10;
    }
    limparAlvo();
    const a = acharAlvo(e.clientX, e.clientY);
    if (a && a.slot) a.slot.classList.add('alvo');
    else if (a && a.lista) a.lista.insertBefore(marcador, a.antes);
  });

  function encerrar(e, cancelado) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    if (d.ativo) {
      limparAlvo();
      const a = cancelado ? null : acharAlvo(e.clientX, e.clientY);
      d.fantasma.remove();
      d.el.classList.remove('arrastando');
      ctx.engolirClique = true;
      if (a) {
        guardar();
        const info = d.daPaleta ? null : infoBloco.get(d.el);
        const no = info ? info.no : novoBloco(d.t, P());
        if (a.apagar) remover(info);
        else if (a.slot) {
          const alvo = infoSlot.get(a.slot);
          if (info) remover(info);
          alvo.no.v[alvo.p.v] = no;
        } else if (a.fim) fimPrincipal().push(no);
        else {
          const arr = infoLista.get(a.lista);
          const noAntes = a.antes && infoBloco.get(a.antes).no;
          if (info) remover(info);
          arr.splice(noAntes ? arr.indexOf(noAntes) : arr.length, 0, no);
        }
        mudou();
      }
    }
    drag = null;
  }
  document.addEventListener('pointerup', e => encerrar(e, false));
  document.addEventListener('pointercancel', e => encerrar(e, true));
}
