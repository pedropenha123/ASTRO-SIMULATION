/* ===== Faixa no topo da tela: sala, tempo restante e vistoria do aluno, em qualquer aba. ===== */
import { formatarRestante } from '../../../servicos/sala/relogio.js';
import { formatarPin } from '../../../dominio/sala/pin.js';
import { $, el } from '../../base/dom.js';
import { selo } from '../../base/componentes.js';

let vistoriaEm = 0, vistoriaCache = null;

/* a vistoria é recalculada no máximo a cada 3 s, ou quando `forcar` */
export function vistoriaRecente(aluno, forcar) {
  const t = Date.now();
  if (forcar || !vistoriaCache || t - vistoriaEm > 3000) { try { vistoriaCache = aluno.vistoria(); } catch (e) { vistoriaCache = null; } vistoriaEm = t; }
  return vistoriaCache;
}

const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function atualizarFaixa(aluno, { irParaSala, entregar, comecar }, forcar) {
  const f = $('#faixa-sala');
  if (!f) return;
  const s = aluno && aluno.s;
  if (!s || !s.desafio) { f.hidden = true; f.textContent = ''; return; }
  f.hidden = false;
  const r = aluno.restanteMs();
  const v = aluno.ativo && !s.entrega ? vistoriaRecente(aluno, forcar) : null;
  const critico = r !== null && r <= 300000;
  f.className = 'faixa-sala' + (critico ? ' urgente' : '') + (s.encerrada ? ' encerrada' : '');
  const botoes = [];
  let meio;
  if (s.encerrada) meio = el('span', { class: 'fx-texto' }, s.motivo || 'Desafio encerrado.');
  else if (s.entrega) {
    meio = el('span', { class: 'fx-texto' }, 'Entregue às ' + hora(s.entrega.quando) + (s.entrega.pendencias ? ' com ' + s.entrega.pendencias + ' pendência(s) obrigatória(s)' : ' com a vistoria completa'));
    if (aluno.ativo) botoes.push(el('button', { onclick: irParaSala }, 'Ver entrega'));
  } else if (aluno.ativo) {
    meio = [el('span', { class: 'fx-tempo', id: 'fx-tempo', 'aria-label': 'Tempo restante' }, r === null ? '' : formatarRestante(r)),
      v ? el('span', { class: 'fx-vist' }, selo(v.aprovado ? 'vistoria ok' : v.faltamObrigatorios + ' obrigatório(s) faltando', v.aprovado ? 'ok' : 'erro')) : null];
    botoes.push(el('button', { onclick: irParaSala, id: 'fx-vistoria' }, 'Vistoria'), el('button', { class: 'principal', id: 'fx-entregar', onclick: entregar }, 'Entregar'));
  } else if (s.modo === 'arquivo') {
    meio = el('span', { class: 'fx-texto' }, 'Pronto para começar. O prazo de ' + s.desafio.prazoMin + ' min começa quando você clicar.');
    botoes.push(el('button', { class: 'principal', id: 'fx-comecar', onclick: comecar }, 'Começar desafio'));
  } else meio = el('span', { class: 'fx-texto' }, 'Aguardando o professor iniciar o desafio.');
  f.textContent = '';
  f.append(el('span', { class: 'fx-sala' }, 'Sala ' + formatarPin(s.pin)), el('b', { class: 'fx-titulo' }, s.desafio.titulo), ...[].concat(meio).filter(Boolean), el('span', { class: 'fx-botoes' }, ...botoes));
}

/* só o relógio, a cada segundo, sem refazer a faixa */
export function atualizarRelogioFaixa(aluno) {
  const t = $('#fx-tempo');
  if (t && aluno.restanteMs() !== null) t.textContent = formatarRestante(aluno.restanteMs());
}

