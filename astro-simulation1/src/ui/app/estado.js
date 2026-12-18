/* ===== Estado do projeto aberto, gravação local e avisos. ===== */
import { sanear } from '../../dominio/projeto.js';
import { $ } from '../base/dom.js';

export const CHAVE = 'oficina-obr-v2';

export let estado = null;
/* os outros arquivos só leem "estado"; quem troca o projeto aberto usa esta função */
export function definirEstado(novo) { estado = novo; }

let relogioSalvar = 0;

let relogioAviso = 0;

export const programaAtual = () => estado.fonteProg === 'js' ? { vars: [], funcs: [], main: [], js: estado.academia.js } : estado.programa;

export const opcoesSim = (extra = {}) => Object.assign({ fisica: estado.fisica, regras: estado.regras, gravar: true }, extra);

export function avisar(texto) {
  const a = $('#aviso');
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { a.hidden = true; }, 3200);
}

export function carregarLocal() {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return sanear(JSON.parse(s));
  } catch (e) { /* sem armazenamento: começa do padrão */ }
  return null;
}

export function salvarLocal() {
  clearTimeout(relogioSalvar);
  relogioSalvar = setTimeout(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
  }, 300);
}
