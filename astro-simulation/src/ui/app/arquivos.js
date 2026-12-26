/* ===== Copiar texto e salvar arquivos (no navegador ou dentro do Claude). ===== */
import { avisar, estado } from './estado.js';
import { el } from '../base/dom.js';

export const NO_CLAUDE = !!(window.claude && window.claude.use);

let downloads = null;

/* recebe a capacidade de download do Claude, quando existe */
export function definirDownloads(d) { downloads = d; }

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); avisar('Copiado.'); return true; }
  catch (e) { avisar('Não deu para copiar. Selecione o texto e copie.'); return false; }
}

/* dados: texto (CSV, JSON...) ou bytes (PDF) */
export async function baixar(nome, dados) {
  const texto = typeof dados === 'string';
  if (!NO_CLAUDE) {
    const a = el('a', { href: URL.createObjectURL(new Blob([dados], nome.endsWith('.pdf') ? { type: 'application/pdf' } : {})), download: nome });
    document.body.append(a); a.click(); a.remove();
    return;
  }
  if (!downloads) {
    if (!texto) return void avisar('Aqui não dá para salvar este arquivo. Abra o Astro Simulation.html no computador para baixar o PDF.');
    avisar('Aqui não dá para baixar arquivos. Copiando o conteúdo…');
    return void copiar(dados);
  }
  try { await downloads.save({ filename: nome, data: dados }); avisar('Arquivo salvo.'); }
  catch (e) { if (e && e.code !== 'declined') avisar('Não foi possível salvar o arquivo agora.'); }
}

export const nomeArquivo = () => (estado.robo.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'carrinho').toLowerCase();
