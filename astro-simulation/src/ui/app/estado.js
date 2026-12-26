/* ===== Estado do projeto aberto, gravação local e avisos. ===== */
import { sanear } from '../../dominio/projeto.js';
import { $ } from '../base/dom.js';

export const CHAVE = 'oficina-obr-v2';

export let estado = null;
/* os outros arquivos só leem "estado"; quem troca o projeto aberto usa esta função */
export function definirEstado(novo) { estado = novo; }

let relogioSalvar = 0;

let relogioAviso = 0;

/* de onde vem o programa que roda no simulador: blocos (aba Programar), JavaScript ou Python (Academia) */
export const FONTES = [['blocos', 'Blocos (aba Programar)'], ['js', 'JavaScript (Academia)'], ['py', 'Python (Academia)']];
export const NOME_FONTE = { blocos: 'Programa em blocos', js: 'Código JavaScript', py: 'Código Python' };
export const NOME_CURTO = { blocos: 'blocos', js: 'JavaScript', py: 'Python' };
export const programaAtual = () => estado.fonteProg === 'js' ? { vars: [], funcs: [], main: [], js: estado.academia.js }
  : estado.fonteProg === 'py' ? { vars: [], funcs: [], main: [], py: estado.academia.py } : estado.programa;
export const fonteVazia = () => estado.fonteProg === 'js' ? !estado.academia.js.trim() : estado.fonteProg === 'py' ? !estado.academia.py.trim() : !estado.programa.main.length;
export const avisoFonteVazia = () => estado.fonteProg === 'js' ? 'O código JavaScript está vazio.' : estado.fonteProg === 'py' ? 'O código Python está vazio.' : 'O programa em blocos está vazio.';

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
