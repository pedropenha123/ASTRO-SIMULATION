/* ===== Sala de aula, lado do aluno: entrar com o PIN ou com o código, fazer o desafio e entregar. ===== */
import { formatarPin } from '../../../dominio/sala/pin.js';
import { formatarRestante } from '../../../servicos/sala/relogio.js';
import { baixar } from '../../app/arquivos.js';
import { avisar } from '../../app/estado.js';
import { campoL, cartao, kpi, selo } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { mostrarAviso } from './aviso.js';
import { Ligacao } from './ligacao.js';
import { listaVistoria } from './vistoria-vista.js';

const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const slug = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase() || 'aluno';

/* qual montagem da tela vale agora; quando muda, a tela é refeita */
export function faseDoAluno() {
  const a = Ligacao.aluno, s = a && a.s;
  if (!s) return 'fora';
  if (s.encerrada) return 'encerrada';
  if (s.entrega) return 'entregue:' + s.entrega.quando;
  if (a.ativo) return 'ativa';
  return s.modo === 'arquivo' ? 'comecar' : 'espera';
}

async function tentar(f, erroEl) {
  if (erroEl) erroEl.textContent = '';
  try { await f(); } catch (e) { const m = (e && e.message) || 'Não foi possível concluir.'; if (erroEl) erroEl.textContent = m; else avisar(m); }
}

/* o fluxo de entrega, usado pelo botão da tela e pelo da faixa */
export async function entregarComAviso() {
  const a = Ligacao.aluno;
  try {
    const r = await a.entregar();
    if (r.status === 'entregue') return avisar('Entrega enviada.');
    mostrarAviso(r, { aoEntregarMesmoAssim: () => a.entregar({ forcar: true }).then(() => avisar('Entrega enviada com pendências.')).catch(e => avisar(e.message)) });
  } catch (e) { avisar(e.message); }
}

function resumoDesafio(s) {
  const d = s.desafio;
  return el('div', { class: 'grade-1' },
    d.descricao ? el('p', { class: 'sa-descricao' }, d.descricao) : null,
    el('div', { class: 'kpis' }, kpi('Pista', d.pista.nome.replace(/^Sala: /, '')), kpi('Rodada no simulador', d.rodadaS + ' s'), kpi('Prazo para entregar', d.prazoMin + ' min'), kpi('Regras', d.regras.nome)),
    el('p', { class: 'nota' }, 'A pista, as regras e a física deste desafio já estão ligadas nas abas Pista e Competição. Ao sair da sala, tudo volta como estava.'));
}

function formEntrada(raiz) {
  const online = !!Ligacao.online;
  const erro1 = el('p', { class: 'nota ruim', id: 'sa-erro', role: 'alert' }), erro2 = el('p', { class: 'nota ruim', id: 'sa-erro2', role: 'alert' });
  const pin = el('input', { type: 'text', id: 'sa-pin', inputmode: 'numeric', autocomplete: 'off', maxlength: '7', placeholder: '000 000', disabled: online ? null : 'disabled' });
  const nome = el('input', { type: 'text', id: 'sa-nome', maxlength: '40', placeholder: 'Seu nome ou o da equipe', autocomplete: 'off' });
  const nome2 = el('input', { type: 'text', id: 'sa-nome2', maxlength: '40', placeholder: 'Seu nome ou o da equipe', autocomplete: 'off' });
  const codigo = el('textarea', { id: 'sa-codigo', rows: '3', placeholder: 'Cole aqui o código do desafio que o professor enviou (começa com ASTRO)', spellcheck: 'false' });
  const arquivo = el('input', { type: 'file', id: 'sa-arquivo', accept: '.json,.txt,application/json,text/plain' });
  arquivo.addEventListener('change', async () => { const f = arquivo.files[0]; arquivo.value = ''; if (f) codigo.value = await f.text(); });
  const entrar = el('button', { class: 'principal', id: 'sa-entrar', disabled: online ? null : 'disabled', onclick: () => tentar(() => Ligacao.aluno.entrarOnline(pin.value, nome.value), erro1) }, 'Entrar na sala');
  const porCodigo = el('button', { class: 'principal', id: 'sa-entrar-codigo', onclick: () => tentar(() => Ligacao.aluno.entrarPorCodigo(codigo.value, nome2.value), erro2) }, 'Entrar com o código');
  raiz.append(el('div', { class: 'grade' },
    cartao('Entrar na sala ao vivo', [
      el('p', { class: 'nota' }, online ? 'Digite o código de 6 números que o professor mostra na tela.' : 'A sala ao vivo só funciona no link do Astro Simulation, com a sua conta do Claude. Aqui, use o código do desafio ao lado.'),
      campoL('Código da sala', pin), campoL('Nome', nome), entrar, erro1]),
    cartao('Sem conta? Use o código do desafio', [
      el('p', { class: 'nota' }, 'O professor envia um texto (ou um arquivo). Você faz o desafio e devolve um arquivo de entrega.'),
      campoL('Código do desafio', codigo), campoL('Ou escolha o arquivo da sala', arquivo), campoL('Nome', nome2), porCodigo, erro2])));
}

function painelVistoria(a) {
  const area = el('div', { id: 'sa-vistoria' });
  const pintar = () => {
    area.textContent = '';
    const v = a.vistoria();
    area.append(el('p', { class: 'nota ' + (v.aprovado ? 'ok' : 'ruim'), id: 'sa-vist-resumo' }, v.aprovado ? 'Nenhum item obrigatório faltando.' : v.faltamObrigatorios + ' item(ns) obrigatório(s) faltando.' + (v.faltamRecomendados ? ' ' + v.faltamRecomendados + ' recomendado(s).' : '')),
      listaVistoria(v, { declarar: (id, val) => { a.declarar(id, val); pintar(); }, declaracoes: a.s.declaracoes }));
  };
  pintar();
  return { area, pintar };
}

function montarAtiva(raiz) {
  const a = Ligacao.aluno, s = a.s;
  const v = painelVistoria(a);
  raiz.append(el('div', { class: 'grade' },
    cartao('Desafio: ' + s.desafio.titulo, [
      el('div', { class: 'kpis' }, kpi('Tempo restante', '', ''), kpi('Entrega', 'Ainda não entregue')), resumoDesafio(s),
      el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'sa-entregar', onclick: entregarComAviso }, 'Entregar'), el('button', { id: 'sa-sair', onclick: sairDaSala }, 'Sair da sala'))], { dir: [selo(s.modo === 'online' ? 'ao vivo' : 'por arquivo', 'info')] }),
    cartao('Vistoria OBR', [el('p', { class: 'nota' }, 'A vistoria confere o robô e o programa antes da entrega. Itens que o simulador não enxerga são declarações suas, e o professor confere no robô.'), v.area])));
  const tempo = raiz.querySelector('.kpi b');
  tempo.id = 'sa-tempo';
  return { atualizar() { tempo.textContent = a.restanteMs() === null ? '' : formatarRestante(a.restanteMs()); v.pintar(); }, relogio() { tempo.textContent = a.restanteMs() === null ? '' : formatarRestante(a.restanteMs()); } };
}

function sairDaSala() { Ligacao.aluno.sair(); avisar('Você saiu da sala. A pista e as regras voltaram como estavam.'); }

export function montarAluno(raiz) {
  const a = Ligacao.aluno, fase = faseDoAluno();
  raiz.textContent = '';
  if (!a) { raiz.append(el('p', { class: 'nota' }, 'Preparando a sala…')); return { atualizar() {}, relogio() {} }; }
  if (fase === 'fora') { formEntrada(raiz); return { atualizar() {}, relogio() {} }; }
  const s = a.s;
  const sair = el('button', { id: 'sa-sair', onclick: sairDaSala }, 'Sair da sala');
  const erro = el('p', { class: 'nota ruim', role: 'alert' }, a.erro);
  if (fase === 'ativa') return montarAtiva(raiz);
  const cab = [el('div', { class: 'kpis' }, kpi('Sala', formatarPin(s.pin)), kpi('Aluno', s.nome))];
  if (fase === 'espera') raiz.append(cartao('Você está na sala', [...cab, el('p', { id: 'sa-espera' }, 'Aguarde: o professor ainda não iniciou o desafio «' + (s.titulo || '') + '».'), erro, sair]));
  else if (fase === 'comecar') raiz.append(cartao('Desafio: ' + s.desafio.titulo, [...cab, resumoDesafio(s),
    el('p', { class: 'nota' }, 'O prazo de ' + s.desafio.prazoMin + ' minutos conta a partir do clique em Começar.'),
    el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'sa-comecar', onclick: () => Ligacao.aluno.comecar() }, 'Começar desafio'), sair)]));
  else if (fase === 'encerrada') raiz.append(cartao('Desafio encerrado', [...cab, el('p', { id: 'sa-encerrada' }, s.motivo || 'O desafio terminou.'), s.entrega ? el('p', null, 'Sua entrega saiu às ' + hora(s.entrega.quando) + '.') : el('p', { class: 'nota ruim' }, 'Nenhuma entrega foi enviada.'), sair]));
  else {
    const e = s.entrega, v = a.ativo ? a.vistoria() : null;
    const baixa = s.modo === 'arquivo' && e.texto ? el('button', { class: 'principal', id: 'sa-baixar', onclick: () => baixar('entrega_' + s.pin + '_' + slug(s.nome) + '.json', e.texto) }, 'Baixar arquivo de entrega') : null;
    raiz.append(cartao('Entrega enviada', [...cab, kpiEntrega(e), s.modo === 'arquivo' ? el('p', null, 'Baixe o arquivo e envie ao professor (e-mail, chat ou pendrive). Ele importa na tela da sala.') : el('p', { id: 'sa-enviada' }, 'O professor já vê sua entrega.'),
      e.pendencias ? el('p', { class: 'nota ruim' }, 'A entrega foi com ' + e.pendencias + ' item(ns) obrigatório(s) faltando na vistoria.') : el('p', { class: 'nota ok' }, 'Vistoria completa.'),
      el('div', { class: 'linha-botoes' }, baixa, a.ativo ? el('button', { id: 'sa-reentregar', onclick: () => { s.entrega = null; a.autoTentada = true; a.mudou(); } }, 'Voltar a editar e entregar de novo') : null, sair),
      v ? el('p', { class: 'nota' }, 'Vistoria agora: ' + (v.aprovado ? 'sem pendências obrigatórias.' : v.faltamObrigatorios + ' obrigatório(s) faltando.')) : null]));
  }
  return { atualizar() {}, relogio() {} };
}

const kpiEntrega = e => el('div', { class: 'kpis' }, kpi('Entregue às', hora(e.quando)), kpi('Pendências obrigatórias', String(e.pendencias)), kpi('Selo', e.selo));

