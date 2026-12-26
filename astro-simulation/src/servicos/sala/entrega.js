/* ===== Entrega do aluno: o que o professor recebe (pela sala ao vivo ou por arquivo). ===== */
import { assinarPrograma } from '../analise/registro.js';
import { semCorpo } from '../analise/anexos.js';
import { normalizarPin, pinValido } from '../../dominio/sala/pin.js';
import { sanear } from '../../dominio/projeto.js';

const FORMATO_ENTREGA = 'astro-entrega';

/* selo: detecta arquivo corrompido ou editado por engano. Não é proteção contra fraude, qualquer pessoa pode recalcular. */
export const seloDe = corpo => assinarPrograma(Object.assign({}, corpo, { selo: undefined }));

/* dossie: { robo, programa, fonteProg, academia, testes, declaracoes }; vistoria: resultado de vistoriar() */
export function montarEntrega({ pin, desafio, aluno, dossie, vistoria, iniciouEm, quando, automatica }) {
  const agora = quando || Date.now();
  const testes = (dossie.testes || []).filter(t => t.pista === desafio.pista.nome).slice(-10);
  const corpo = {
    formato: FORMATO_ENTREGA, versao: 1, pin: normalizarPin(pin), desafioId: desafio.id, titulo: desafio.titulo, aluno: String(aluno || '').trim().slice(0, 40),
    entregueEm: new Date(agora).toISOString(), tempoGastoS: iniciouEm ? Math.max(0, Math.round((agora - iniciouEm) / 1000)) : null,
    projeto: { robo: semCorpo(dossie.robo), programa: dossie.fonteProg === 'blocos' ? dossie.programa : { vars: [], funcs: [], main: [] }, fonteProg: dossie.fonteProg, academia: { js: (dossie.academia || {}).js || '', py: (dossie.academia || {}).py || '' } },
    declaracoes: Object.assign({}, dossie.declaracoes), testes,
    vistoria: { faltamObrigatorios: vistoria.faltamObrigatorios, faltamRecomendados: vistoria.faltamRecomendados, aprovado: vistoria.aprovado },
    automatica: !!automatica,
  };
  corpo.selo = seloDe(corpo);
  return corpo;
}

/* confere uma entrega lida de arquivo ou do banco. Devolve { entrega } ou { erro } */
export function lerEntrega(o) {
  if (!o || typeof o !== 'object' || o.formato !== FORMATO_ENTREGA) return { erro: 'Esse arquivo não é uma entrega do Astro Simulation.' };
  if (!pinValido(o.pin)) return { erro: 'A entrega não tem o código da sala.' };
  if (typeof o.aluno !== 'string' || !o.aluno.trim()) return { erro: 'A entrega não tem o nome do aluno.' };
  if (!o.projeto || typeof o.projeto !== 'object') return { erro: 'A entrega não tem o projeto do aluno.' };
  return { entrega: o, selado: o.selo === seloDe(o) };
}

/* projeto do aluno no formato do botão "Abrir projeto", com a pista e as regras do desafio. Lança erro se o projeto for inválido. */
export function projetoDaEntrega(entrega, desafio) {
  const p = entrega.projeto;
  return sanear({ robo: p.robo, programa: p.programa, fonteProg: p.fonteProg, academia: p.academia || { js: '', py: '' }, pista: desafio.pista, regras: desafio.regras, fisica: { modo: desafio.fisica } });
}

/* dossiê reconstruído a partir de uma entrega, para o professor refazer a vistoria */
export function dossieDaEntrega(entrega) {
  const p = entrega.projeto, fonte = p.fonteProg;
  const programa = fonte === 'js' ? { vars: [], funcs: [], main: [], js: (p.academia || {}).js || '' } : fonte === 'py' ? { vars: [], funcs: [], main: [], py: (p.academia || {}).py || '' } : p.programa;
  return { robo: p.robo, programa, fonteProg: fonte, testes: entrega.testes || [], declaracoes: entrega.declaracoes || {} };
}

