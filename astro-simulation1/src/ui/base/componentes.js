/* ===== Componentes de interface compartilhados pelas telas. ===== */
import { el } from './dom.js';

export const selo = (txt, tipo) => el('span', { class: 'selo ' + (tipo || 'info') }, txt);

export const seloOrigem = rec => rec.origem === 'real' ? selo('real', 'real') : selo('simulado', 'sim');

export function resultadoTexto(rec) {
  const r = rec.resultado;
  if (r.falha) return 'Falhou: ' + r.falha;
  return { chegada: 'Chegou ao fim', tempo: 'Tempo esgotado', programa: 'Programa terminou', resgate: 'Resgate completo' }[r.fim] || (rec.origem === 'real' ? 'Prova real' : 'Interrompida');
}

export function cartao(titulo, corpo, opc = {}) {
  const dir = el('div', { class: 'dir' }, ...(opc.dir || []));
  const cab = el('header', null, el('h3', null, titulo), opc.dir ? dir : null);
  const c = el('div', { class: 'corpo-c' + (opc.rolavel ? ' rolavel' : '') }, ...[].concat(corpo));
  return el('section', { class: 'cartao' + (opc.classe ? ' ' + opc.classe : '') }, cab, c);
}

export function topoMod(titulo, texto) { return el('div', { class: 'mod-topo' }, el('h2', { class: 'titulo' }, titulo), texto ? el('p', null, texto) : null); }

export function kpi(rot, val, nota) { return el('div', { class: 'kpi' }, el('span', null, rot), el('b', null, val), nota ? el('small', null, nota) : null); }

export function campoL(rot, ctl, dica) { return el('label', null, rot, ctl, dica ? el('span', { class: 'dica' }, dica) : null); }

export function numero(valor, min, max, passo, aoMudar, id) {
  const i = el('input', { type: 'number', min: String(min), max: String(max), step: String(passo), value: String(valor) });
  if (id) i.id = id;
  i.addEventListener('change', () => { const v = +i.value; if (Number.isFinite(v)) aoMudar(Math.min(max, Math.max(min, v))); i.value = String(Math.min(max, Math.max(min, Number.isFinite(v) ? v : min))); });
  return i;
}

export function opcoes(lista, atual, aoMudar, id) {
  const s = el('select', null, ...lista.map(([v, t]) => el('option', { value: v }, t)));
  s.value = atual; if (id) s.id = id;
  s.addEventListener('change', () => aoMudar(s.value));
  return s;
}

export function tabela(cabecalhos, linhas, opc = {}) {
  const t = el('table', { class: 'tab' + (opc.empilha ? ' empilha' : '') });
  t.append(el('thead', null, el('tr', null, ...cabecalhos.map(c => el('th', { class: c.num ? 'num' : '' }, c.t || c)))));
  const corpo = el('tbody');
  linhas.forEach(l => {
    const tr = el('tr', l.id ? { 'data-id': l.id } : null);
    if (l.sel) tr.classList.add('sel');
    l.c.forEach((cel, i) => tr.append(el('td', { class: cabecalhos[i] && cabecalhos[i].num ? 'num' : '', 'data-rot': opc.empilha && cabecalhos[i] ? (cabecalhos[i].t || cabecalhos[i]) : null }, cel === null || cel === undefined ? '' : cel)));
    if (opc.aoClicar && l.id) tr.addEventListener('click', () => opc.aoClicar(l.id));
    corpo.append(tr);
  });
  t.append(corpo);
  return el('div', { class: 'rolagem-x' }, t);
}

/* lista de avisos do analisador de código: cada item pode levar a uma linha do editor */
export function listaAvisos(avisos, aoLinha) {
  if (!avisos.length) return el('p', { class: 'nota ok' }, 'Nenhum problema encontrado pelas verificações do analisador.');
  return el('ul', { class: 'diag' }, ...avisos.map(a => {
    const clic = aoLinha && a.linha;
    return el('li', { class: clic ? 'clic' : '', onclick: clic ? () => aoLinha(a.linha) : null },
      selo(a.nivel === 'erro' ? 'erro' : a.nivel === 'aviso' ? 'atenção' : 'info', a.nivel === 'erro' ? 'erro' : a.nivel === 'aviso' ? 'aviso' : 'info'),
      el('span', null, (a.linha ? 'linha ' + a.linha + ' · ' : '') + (a.onde ? 'em "' + a.onde + '": ' : '') + a.texto), a.dica ? el('small', null, a.dica) : null);
  }));
}

/* editor de código simples: Tab insere dois espaços e o texto é entregue a cada mudança */
export function editorCodigo(valor, aoMudar, id) {
  const t = el('textarea', { class: 'codigo', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Editor de código' });
  t.value = valor; if (id) t.id = id;
  t.addEventListener('input', () => aoMudar(t.value));
  t.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const a = t.selectionStart, b = t.selectionEnd;
    t.value = t.value.slice(0, a) + '  ' + t.value.slice(b);
    t.selectionStart = t.selectionEnd = a + 2;
    aoMudar(t.value);
  });
  return t;
}

export function irParaLinha(t, n) {
  const l = t.value.split('\n'); let ini = 0;
  for (let i = 0; i < Math.min(n - 1, l.length); i++) ini += l[i].length + 1;
  t.focus(); t.setSelectionRange(ini, ini + (l[n - 1] || '').length);
  const alt = parseFloat(getComputedStyle(t).lineHeight) || 19;
  t.scrollTop = Math.max(0, (n - 3) * alt);
}
