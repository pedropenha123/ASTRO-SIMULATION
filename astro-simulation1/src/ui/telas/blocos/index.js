/* ===== Tela Programar: editor de blocos e teste. ===== */
import { BLOCOS, CATEGORIAS, novoBloco } from '../../../dominio/programa/blocos.js';
import { EXEMPLOS, exemplo } from '../../../dominio/programa/exemplos.js';
import { avisosPrograma } from '../../../dominio/programa/verificacao.js';
import { novoId } from '../../../nucleo/ids.js';
import { avisar, estado } from '../../app/estado.js';
import { aoMudar } from '../../app/navegacao.js';
import { TELAS } from '../../app/telas.js';
import { $, el } from '../../base/dom.js';

const Blocos = (() => {
  const paleta = $('#paleta'), area = $('#area');
  const infoBloco = new WeakMap(), infoLista = new WeakMap(), infoSlot = new WeakMap();
  let escolhido = null, slotEscolhido = null, drag = null, engolirClique = false, ativoEl = null, ativoId = null;
  const historico = [];
  const P = () => estado.programa;

  function guardar() {
    historico.push(JSON.stringify(P()));
    if (historico.length > 80) historico.shift();
  }
  function mudou() { renderArea(); renderAvisos(); aoMudar('programa'); }
  function desfazer() {
    if (!historico.length) return avisar('Nada para desfazer.');
    estado.programa = JSON.parse(historico.pop());
    escolhido = slotEscolhido = null;
    renderPaleta(); mudou();
  }

  function opcoes(p) {
    if (p.lista === 'vars') return P().vars.map(v => [v, v]);
    if (p.lista === 'funcs') return P().funcs.map(f => [f.nome, f.nome]);
    return p.o;
  }

  function elBloco(no, naPaleta) {
    const def = BLOCOS[no.t];
    const rep = !!def.k;
    const caixa = el(rep ? 'span' : 'div', { class: (rep ? 'rep ' + def.k : 'blk') + ' c-' + def.c, 'data-id': no.id, tabindex: '0' });
    const cab = rep ? caixa : el('div', { class: 'cab' });
    cab.append(el('span', { class: 'pega', 'aria-hidden': 'true' }, '⠿'));
    for (const p of def.p) {
      if (typeof p === 'string') { cab.append(el('span', null, p)); continue; }
      if (p.f) {
        const lista = opcoes(p);
        const s = el('select', { 'aria-label': p.f, tabindex: naPaleta ? '-1' : '0' }, ...lista.map(([v, t]) => el('option', { value: v }, t)));
        if (!lista.some(o => o[0] === no.f[p.f])) s.append(el('option', { value: no.f[p.f] }, no.f[p.f] || '(nenhum)'));
        s.value = no.f[p.f];
        s.addEventListener('change', () => { guardar(); no.f[p.f] = s.value; mudou(); });
        cab.append(s);
      } else cab.append(elSlot(no, p, naPaleta));
    }
    if (rep) return caixa;
    if (!naPaleta) cab.append(el('button', { class: 'x', 'aria-label': 'Apagar bloco', title: 'Apagar bloco' }, '×'));
    caixa.append(cab);
    if (def.corpo && !naPaleta) {
      caixa.append(elLista(no.b, 'boca'));
      if (def.alt) caixa.append(el('div', { class: 'senao-rot' }, 'senão'), elLista(no.a, 'boca'));
      caixa.append(el('div', { class: 'pe' }));
    } else if (def.alt) caixa.append(el('div', { class: 'senao-rot' }, 'senão'));
    return caixa;
  }

  function elSlot(no, p, naPaleta) {
    const tipo = p.bool ? 'bool' : 'num';
    const slot = el('span', { class: 'slot ' + tipo, 'data-tipo': tipo });
    infoSlot.set(slot, { no, p });
    const val = no.v[p.v];
    if (val && typeof val === 'object') {
      const filho = elBloco(val, naPaleta);
      infoBloco.set(filho, { no: val, pai: no, p });
      slot.append(filho);
    } else if (p.bool) {
      slot.classList.add('vazio');
      if (!naPaleta) { slot.setAttribute('tabindex', '0'); slot.setAttribute('aria-label', 'condição vazia'); }
    } else {
      const i = el('input', { class: 'num', type: 'number', step: 'any', 'aria-label': p.v, tabindex: naPaleta ? '-1' : '0' });
      i.value = val;
      i.addEventListener('change', () => {
        const v = parseFloat(i.value);
        if (!Number.isFinite(v)) { i.value = no.v[p.v]; return; }
        guardar(); no.v[p.v] = v; aoMudar('programa');
      });
      slot.append(i);
    }
    return slot;
  }

  function elLista(arr, classe) {
    const lista = el('div', { class: 'lista ' + (classe || '') });
    infoLista.set(lista, arr);
    for (const no of arr) {
      const b = elBloco(no, false);
      infoBloco.set(b, { no, arr });
      lista.append(b);
    }
    return lista;
  }

  function renderArea() {
    const rolagem = [area.scrollLeft, area.scrollTop];
    area.textContent = '';
    area.append(el('div', { class: 'roteiro' }, el('div', { class: 'chapeu' }, 'quando ligar o robô'), elLista(P().main)));
    for (const fn of P().funcs) {
      const apagar = el('button', { onclick: () => { guardar(); P().funcs = P().funcs.filter(f => f !== fn); renderPaleta(); mudou(); } }, 'apagar');
      area.append(el('div', { class: 'roteiro' }, el('div', { class: 'chapeu' }, el('span', null, 'meu bloco: ' + fn.nome), apagar), elLista(fn.b)));
    }
    [area.scrollLeft, area.scrollTop] = rolagem;
    marcarEscolhido();
    ativoEl = null; ativoId = null;
  }

  function marcarEscolhido() {
    area.querySelectorAll('.escolhido').forEach(n => n.classList.remove('escolhido'));
    if (slotEscolhido) {
      const s = [...area.querySelectorAll('.slot')].find(n => { const i = infoSlot.get(n); return i.no === slotEscolhido.no && i.p === slotEscolhido.p; });
      if (s) s.classList.add('escolhido');
    } else if (escolhido) {
      const b = area.querySelector(`.blk[data-id="${CSS.escape(escolhido)}"]`);
      if (b) b.classList.add('escolhido');
    }
  }

  function renderPaleta() {
    const rolagem = paleta.scrollTop;
    paleta.textContent = '';
    for (const [cat, nome] of CATEGORIAS) {
      paleta.append(el('h2', null, nome));
      if (cat === 'var' || cat === 'fn') {
        const campo = el('input', { type: 'text', maxlength: '20', id: 'novo-' + cat, placeholder: cat === 'var' ? 'nova variável' : 'nome do bloco', 'aria-label': cat === 'var' ? 'Nome da nova variável' : 'Nome do novo bloco' });
        const criar = () => {
          const n = campo.value.trim();
          if (!n) return campo.focus();
          const jaTem = cat === 'var' ? P().vars.includes(n) : P().funcs.some(f => f.nome === n);
          if (jaTem) return avisar('Já existe com esse nome.');
          guardar();
          if (cat === 'var') P().vars.push(n); else P().funcs.push({ id: novoId(), nome: n, b: [] });
          renderPaleta(); mudou();
        };
        campo.addEventListener('keydown', e => { if (e.key === 'Enter') criar(); });
        paleta.append(el('div', { class: 'criar' }, campo, el('button', { onclick: criar }, 'Criar')));
      }
      for (const t in BLOCOS) {
        if (BLOCOS[t].c !== cat) continue;
        if (t === 'chamar' && !P().funcs.length) continue;
        const b = elBloco(novoBloco(t, P()), true);
        b.dataset.t = t;
        paleta.append(b);
      }
    }
    paleta.scrollTop = rolagem;
  }

  function renderAvisos() {
    const box = $('#avisos'), lista = avisosPrograma(estado.robo, P());
    box.textContent = '';
    box.hidden = !lista.length;
    for (const a of lista) box.append(el('span', null, a));
    if (lista.length) box.append(el('button', { onclick: () => { TELAS.montar.usarChassi('resgate'); avisar('Chassi "Resgate OBR" colocado.'); } }, 'Usar o chassi Resgate OBR'));
  }

  function remover(info) {
    if (info.arr) info.arr.splice(info.arr.indexOf(info.no), 1);
    else info.pai.v[info.p.v] = info.p.bool ? null : info.p.d;
  }

  function fimPrincipal() {
    const m = P().main, u = m[m.length - 1];
    return u && u.t === 'sempre' ? u.b : m;
  }

  /* toque num bloco da paleta = adiciona sem arrastar */
  function inserir(t) {
    const def = BLOCOS[t], no = novoBloco(t, P());
    if (def.k) {
      const tipo = def.k;
      if (!slotEscolhido || (slotEscolhido.p.bool ? 'bool' : 'num') !== tipo)
        return avisar(tipo === 'bool' ? 'Toque antes num espaço escuro (condição) do seu programa.' : 'Toque antes num número do seu programa.');
      guardar(); slotEscolhido.no.v[slotEscolhido.p.v] = no; slotEscolhido = null;
      return mudou();
    }
    guardar();
    const b = escolhido && area.querySelector(`.blk[data-id="${CSS.escape(escolhido)}"]`);
    const info = b && infoBloco.get(b);
    if (info && info.no.b) info.no.b.push(no);
    else if (info) info.arr.splice(info.arr.indexOf(info.no) + 1, 0, no);
    else fimPrincipal().push(no);
    escolhido = no.id; slotEscolhido = null;
    mudou();
    const novo = area.querySelector(`.blk[data-id="${CSS.escape(no.id)}"]`);
    if (novo) novo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /* ---- arrastar e soltar ---- */
  document.addEventListener('pointerdown', e => {
    engolirClique = false;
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
      engolirClique = true;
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

  paleta.addEventListener('click', e => {
    if (engolirClique) { engolirClique = false; return; }
    if (e.target.closest('.criar')) return;
    const b = e.target.closest('#paleta > .blk, #paleta > .rep');
    if (b) inserir(b.dataset.t);
  });
  paleta.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.t) { inserir(e.target.dataset.t); e.preventDefault(); }
  });

  area.addEventListener('click', e => {
    if (engolirClique) { engolirClique = false; return; }
    const x = e.target.closest('.x');
    if (x) {
      guardar(); remover(infoBloco.get(x.closest('.blk'))); escolhido = null; return mudou();
    }
    const s = e.target.closest('.slot');
    if (s && (s.classList.contains('vazio') || e.target.matches('input'))) {
      const i = infoSlot.get(s);
      slotEscolhido = { no: i.no, p: i.p }; escolhido = null;
    } else {
      const b = e.target.closest('.blk');
      escolhido = b ? b.dataset.id : null; slotEscolhido = null;
    }
    marcarEscolhido();
  });

  area.addEventListener('keydown', e => {
    if (e.target.matches('input,select,button')) return;
    const b = e.target.closest('.blk, .rep');
    if (!b) return;
    const info = infoBloco.get(b);
    if (e.key === 'Delete' || e.key === 'Backspace') { guardar(); remover(info); mudou(); e.preventDefault(); }
    else if (e.altKey && info.arr && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const i = info.arr.indexOf(info.no), j = i + (e.key === 'ArrowUp' ? -1 : 1);
      if (j < 0 || j >= info.arr.length) return;
      guardar(); info.arr.splice(i, 1); info.arr.splice(j, 0, info.no); mudou();
      area.querySelector(`.blk[data-id="${CSS.escape(info.no.id)}"]`).focus();
      e.preventDefault();
    }
  });

  function iniciar() {
    const s = $('#exemplos');
    s.append(el('option', { value: '' }, 'Exemplos para estudar…'), ...Object.entries(EXEMPLOS).map(([k, x]) => el('option', { value: k }, x.nome)));
    s.addEventListener('change', () => {
      if (!s.value) return;
      carregarExemplo(s.value);
      s.value = '';
    });
    $('#desfazer-prog').addEventListener('click', desfazer);
    $('#limpar-prog').addEventListener('click', () => {
      guardar(); estado.programa = { vars: ['valor'], funcs: [], main: [] }; escolhido = slotEscolhido = null;
      renderPaleta(); mudou();
    });
    render();
  }
  function render() { renderPaleta(); renderArea(); renderAvisos(); }
  function carregarExemplo(k) {
    guardar(); estado.programa = exemplo(k, estado.robo); escolhido = slotEscolhido = null;
    if ((k === 'obr' || k === 'verde') && estado.pista.nome !== 'Minha pista') TELAS.pista.escolher('obr');
    renderPaleta(); mudou();
    avisar('Exemplo carregado. "Desfazer" na aba Programar volta o seu programa.');
  }

  return {
    iniciar, render, renderAvisos, desfazer, carregarExemplo,
    esquecer: () => { escolhido = slotEscolhido = null; },
    destacar(id) {
      if (id === ativoId) return;
      ativoId = id;
      if (ativoEl) ativoEl.classList.remove('ativo');
      ativoEl = id ? area.querySelector(`.blk[data-id="${CSS.escape(id)}"]`) : null;
      if (ativoEl) ativoEl.classList.add('ativo');
    },
  };
})();

TELAS.blocos = Blocos;
