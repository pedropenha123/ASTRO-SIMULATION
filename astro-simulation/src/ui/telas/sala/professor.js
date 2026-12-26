/* ===== Sala de aula, lado do professor: montar o desafio, abrir a sala, acompanhar a turma e receber entregas. ===== */
import { REGRAS_PRESETS } from '../../../dominio/configuracao/regras.js';
import { PISTAS } from '../../../dominio/pista/pistas.js';
import { LARGURA_PADRAO_CM, MODOS_VISTORIA } from '../../../dominio/sala/desafio.js';
import { formatarPin } from '../../../dominio/sala/pin.js';
import { ITENS_VISTORIA, NIVEIS_ITEM, nivelPadrao } from '../../../dominio/sala/vistoria-itens.js';
import { clonar } from '../../../nucleo/matematica.js';
import { projetoDaEntrega } from '../../../servicos/sala/entrega.js';
import { formatarRestante } from '../../../servicos/sala/relogio.js';
import { baixar, copiar } from '../../app/arquivos.js';
import { avisar, estado } from '../../app/estado.js';
import { campoL, cartao, kpi, opcoes, selo, tabela } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { Ligacao, professorAtivo } from './ligacao.js';
import { listaVistoria } from './vistoria-vista.js';

/* o que o professor já preencheu fica guardado enquanto a página estiver aberta */
const rascunho = { titulo: 'Volta completa', descricao: '', pista: 'p:volta', regras: 'obr2026', rodadaS: null, prazoMin: 45, fisica: 'basica', modo: 'avisar', largMaxCm: '', pontosMin: 0, itens: nivelPadrao(), tipo: 'online' };
let selecionado = null;
const ROTULO_SITUACAO = { espera: 'Na sala', fazendo: 'Fazendo', entregue: 'Entregue' };
const hora = ms => ms ? new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—';

export const faseDoProfessor = () => professorAtivo() ? 'sala' : 'form';

function opcoesDePista() {
  const L = Object.keys(PISTAS).map(k => ['p:' + k, PISTAS[k].nome]);
  L.push(['atual', 'Pista aberta agora na aba Pista']);
  if (estado.minha) L.push(['minha', 'Minha pista (editor da aba Pista)']);
  for (const d of estado.desafios || []) L.push(['d:' + d.id, 'Meu desafio: ' + d.nome]);
  return L;
}
function pistaEscolhida() {
  const v = rascunho.pista;
  if (v === 'atual') return clonar(estado.pista);
  if (v === 'minha') return clonar(estado.minha);
  if (v.startsWith('d:')) { const d = (estado.desafios || []).find(x => 'd:' + x.id === v); if (d) return clonar(d.pista); }
  return clonar(PISTAS[v.slice(2)] || PISTAS.volta);
}

function desafioDoFormulario() {
  const regras = clonar(REGRAS_PRESETS[rascunho.regras] || REGRAS_PRESETS.padrao);
  return { titulo: rascunho.titulo, descricao: rascunho.descricao, prazoMin: rascunho.prazoMin, rodadaS: rascunho.rodadaS || regras.tempoMax, pista: pistaEscolhida(), regras, fisica: rascunho.fisica,
    vistoria: { modo: rascunho.modo, itens: rascunho.itens, largMaxCm: rascunho.largMaxCm === '' ? null : +rascunho.largMaxCm, pontosMin: rascunho.pontosMin } };
}

function formulario(raiz) {
  const online = !!Ligacao.online;
  if (!online) rascunho.tipo = 'arquivo';
  const campoTxt = (id, chave, rot, opc = {}) => { const i = el(opc.area ? 'textarea' : 'input', Object.assign({ id, maxlength: opc.max || '60' }, opc.area ? { rows: '3' } : { type: 'text' })); i.value = rascunho[chave]; i.addEventListener('input', () => { rascunho[chave] = i.value; }); return campoL(rot, i); };
  const campoNum = (id, chave, rot, min, max, dica) => { const i = el('input', { id, type: 'number', min: String(min), max: String(max), step: '1' }); i.value = rascunho[chave] === null ? '' : rascunho[chave]; i.addEventListener('input', () => { rascunho[chave] = i.value === '' ? (chave === 'largMaxCm' ? '' : null) : +i.value; }); return campoL(rot, i, dica); };
  const linhasItens = ITENS_VISTORIA.map(it => ({ c: [el('span', null, it.rotulo, el('small', { class: 'vist-ref' }, it.ref)), selo(it.grupo === 'manual' ? 'manual OBR' : 'simulador', it.grupo === 'manual' ? 'aviso' : 'info'), it.tipo === 'declaracao' ? 'declaração do aluno' : 'automático',
    opcoes(Object.entries(NIVEIS_ITEM), rascunho.itens[it.id], v => { rascunho.itens[it.id] = v; }, 'sp-nivel-' + it.id)] }));
  const erro = el('p', { class: 'nota ruim', id: 'sp-erro', role: 'alert' });
  const tipo = opcoes([['online', 'Ao vivo: os alunos entram pelo link com o código'], ['arquivo', 'Por arquivo: sem conta, o aluno devolve um arquivo']], rascunho.tipo, v => { rascunho.tipo = v; }, 'sp-tipo');
  if (!online) tipo.querySelector('option[value="online"]').disabled = true;
  raiz.append(el('div', { class: 'grade' },
    cartao('Novo desafio', [campoTxt('sp-titulo', 'titulo', 'Título'), campoTxt('sp-desc', 'descricao', 'O que os alunos devem fazer', { area: true, max: '600' }),
      campoL('Pista', opcoes(opcoesDePista(), rascunho.pista, v => { rascunho.pista = v; }, 'sp-pista')),
      campoL('Regras de pontuação', opcoes(Object.entries(REGRAS_PRESETS).map(([k, r]) => [k, r.nome]), rascunho.regras, v => { rascunho.regras = v; }, 'sp-regras')),
      campoNum('sp-rodada', 'rodadaS', 'Duração da rodada no simulador (s)', 30, 1800, 'Vazio: usa o tempo das regras (a OBR usa 300 s).'),
      campoNum('sp-prazo', 'prazoMin', 'Prazo para montar, programar e entregar (min)', 1, 480),
      campoL('Física do simulador', opcoes([['basica', 'Básica'], ['realista', 'Realista (massa, tração, inércia)']], rascunho.fisica, v => { rascunho.fisica = v; }, 'sp-fisica'))]),
    cartao('Como a turma entra', [tipo,
      el('p', { class: 'nota', id: 'sp-nota-tipo' }, online ? 'Ao vivo: os alunos precisam abrir o link do Astro Simulation logados no Claude, com acesso de Colaborador dado por você no menu Compartilhar.' : 'A sala ao vivo só funciona no link do Astro Simulation, com a sua conta do Claude. Aqui, a sala funciona por arquivo: você passa o código do desafio e importa as entregas.'),
      el('button', { class: 'principal', id: 'sp-abrir', onclick: async () => {
        erro.textContent = '';
        try { await (rascunho.tipo === 'online' ? Ligacao.profOnline : Ligacao.profArquivo).abrir(desafioDoFormulario()); selecionado = null; } catch (e) { erro.textContent = e.message; }
      } }, 'Abrir sala'), erro])),
  el('div', { class: 'grade-1' }, cartao('Vistoria OBR deste desafio', [
    el('p', { class: 'nota' }, 'Escolha o que o aluno precisa cumprir antes de entregar. Itens do manual que o simulador não enxerga são declarações do aluno: o aviso aparece, e você confere no robô. As regras do manual vêm de uma leitura automática do PDF Regional/Estadual de 2026 e devem ser conferidas lá.'),
    el('div', { class: 'grade estreita' },
      campoL('Se faltar item obrigatório', opcoes(Object.entries(MODOS_VISTORIA), rascunho.modo, v => { rascunho.modo = v; }, 'sp-modo-vist')),
      campoNum('sp-larg', 'largMaxCm', 'Largura máxima do robô (cm)', 8, 100, 'Vazio: ' + LARGURA_PADRAO_CM + ' cm.'),
      campoNum('sp-pontos', 'pontosMin', 'Pontuação mínima no teste (0 = não exigir)', 0, 5000, 'Vale se o item "Pontuação mínima" estiver ligado.')),
    tabela(['Item', 'Origem', 'Como é conferido', 'Nível'], linhasItens)])));
}

function linhaTabela(l) {
  const v = l.vistoria;
  return { id: l.id, sel: l.id === selecionado, c: [l.nome, ROTULO_SITUACAO[l.situacao] || l.situacao, l.situacao === 'entregue' ? hora(l.entregueEm) : '—',
    l.situacao !== 'entregue' ? '—' : l.noPrazo === null ? '—' : selo(l.noPrazo ? 'no prazo' : 'atrasada', l.noPrazo ? 'ok' : 'aviso'),
    l.invalida ? selo('ilegível', 'erro') : l.carregando ? '…' : v ? selo(v.aprovado ? 'aprovada' : 'faltam ' + v.faltamObrigatorios, v.aprovado ? 'ok' : 'erro') : '—',
    l.melhorPontos === null ? '—' : l.melhorPontos + (l.testes ? ' (' + l.testes + ' teste' + (l.testes > 1 ? 's' : '') + ')' : '')] };
}

function detalhe(prof, area) {
  area.textContent = '';
  const l = prof.tabela().find(x => x.id === selecionado), d = prof.entregas.get(selecionado);
  if (!l) return;
  if (!d || !d.entrega) { area.append(cartao('Aluno: ' + l.nome, [el('p', { class: 'nota' }, l.invalida || (l.situacao === 'entregue' ? 'Carregando a entrega…' : 'Ainda não entregou.'))])); return; }
  const e = d.entrega;
  area.append(cartao('Vistoria de ' + l.nome, [
    el('div', { class: 'kpis' }, kpi('Entregue às', hora(l.entregueEm)), kpi('Tempo gasto', l.tempoGastoS === null ? '—' : formatarRestante(l.tempoGastoS * 1000)), kpi('Melhor teste (simulado)', String(l.melhorPontos)), kpi('Selo', d.selado ? 'confere' : 'não confere')),
    d.selado ? null : el('p', { class: 'nota ruim' }, 'O arquivo mudou depois de selado. Pode ser erro de cópia ou edição à mão.'),
    e.automatica ? el('p', { class: 'nota' }, 'Entrega automática no fim do prazo.') : null,
    listaVistoria(d.vistoria, { declaracoes: e.declaracoes }),
    el('div', { class: 'linha-botoes' }, el('button', { id: 'sp-projeto', onclick: () => {
      try { baixar('projeto_' + l.nome.replace(/[^A-Za-z0-9]+/g, '_').toLowerCase() + '.json', JSON.stringify(projetoDaEntrega(e, prof.sala.desafio), null, 1)); } catch (x) { avisar('O projeto desta entrega não pôde ser aberto.'); }
    } }, 'Baixar o projeto do aluno'),
    el('span', { class: 'nota' }, 'O arquivo abre em "Abrir projeto". Os pontos mostrados são do simulador, não de prova real.'))], { dir: [selo(d.vistoria.aprovado ? 'aprovada' : 'com pendências', d.vistoria.aprovado ? 'ok' : 'erro')] }));
}

export function montarProfessor(raiz) {
  raiz.textContent = '';
  const prof = professorAtivo();
  if (!prof) { formulario(raiz); return { atualizar() {}, relogio() {} }; }
  const sala = () => prof.sala, aoVivo = prof.transporte.aoVivo;
  const topo = el('div', { id: 'sp-topo' }), turma = el('div', { id: 'sp-turma' }), det = el('div', { id: 'sp-detalhe' });
  const msgs = el('div', { id: 'sp-msgs', class: 'nota' });
  let relogioEl = null;

  const importar = el('input', { type: 'file', id: 'sp-importar', accept: '.json,application/json', multiple: 'multiple' });
  importar.addEventListener('change', async () => {
    const arqs = [...importar.files]; importar.value = '';
    const out = [];
    for (const f of arqs) { const r = prof.importarEntrega(await f.text()); out.push(f.name + ': ' + (r.erro || (r.ignorada ? 'já havia uma entrega mais recente de ' + r.aluno : (r.substituiu ? 'entrega de ' + r.aluno + ' atualizada' : 'entrega de ' + r.aluno + ' importada')) + (r.selado === false ? ' (o selo não confere)' : ''))); }
    msgs.textContent = out.join(' · '); prof.aoMudar();
  });

  function pintarTopo() {
    topo.textContent = '';
    const s = sala(), rest = prof.restanteMs(Ligacao.deslocamento);
    const estadoTxt = { espera: 'Aguardando alunos', andamento: 'Desafio em andamento', encerrada: 'Desafio encerrado', arquivo: 'Sala por arquivo' }[s.estado];
    relogioEl = el('b', { id: 'sp-tempo' }, rest === null ? '' : formatarRestante(rest));
    const botoes = aoVivo ? [
      el('button', { class: 'principal', id: 'sp-iniciar', disabled: s.estado === 'espera' ? null : 'disabled', onclick: () => prof.iniciar().catch(e => avisar(e.message)) }, 'Iniciar desafio'),
      el('button', { id: 'sp-encerrar', disabled: s.estado === 'andamento' ? null : 'disabled', onclick: () => prof.encerrar().catch(e => avisar(e.message)) }, 'Encerrar desafio')] : [];
    topo.append(cartao('Sala: ' + s.desafio.titulo, [
      el('div', { class: 'pin-bloco' }, el('span', { class: 'nota' }, aoVivo ? 'Código da sala' : 'Código desta sala'), el('b', { class: 'pin-grande', id: 'sp-pin', 'aria-label': 'Código da sala' }, formatarPin(s.pin))),
      el('div', { class: 'kpis' }, kpi('Situação', estadoTxt), kpi('Prazo', s.desafio.prazoMin + ' min'), kpi('Rodada', s.desafio.rodadaS + ' s'), el('div', { class: 'kpi' }, el('span', null, 'Tempo restante'), relogioEl)),
      aoVivo ? el('p', { class: 'nota' }, 'Os alunos abrem o link do Astro Simulation, entram em Sala de aula, escolhem "Sou aluno" e digitam o código.') : null,
      el('div', { class: 'linha-botoes' }, ...botoes, el('button', { id: 'sp-fechar', onclick: () => { prof.fechar(); avisar(aoVivo ? 'Você saiu da sala. Ela continua no banco até ser encerrada.' : 'Sala fechada nesta tela.'); } }, aoVivo ? 'Sair desta sala' : 'Fechar sala'))],
    { dir: [selo(aoVivo ? 'ao vivo' : 'por arquivo', 'info')] }));
    if (!aoVivo) {
      const cod = el('textarea', { id: 'sp-codigo', rows: '3', readonly: 'readonly', spellcheck: 'false' }); cod.value = 'Gerando…';
      prof.codigo().then(t => { cod.value = t; });
      topo.append(cartao('Código do desafio e entregas', [
        el('p', { class: 'nota' }, 'Passe este código aos alunos (chat, e-mail, quadro). Eles escolhem "Sou aluno", colam o código e fazem o desafio. Cada um devolve um arquivo de entrega, que você importa aqui.'), cod,
        el('div', { class: 'linha-botoes' }, el('button', { id: 'sp-copiar', onclick: () => copiar(cod.value) }, 'Copiar código'),
          el('button', { id: 'sp-baixar-sala', onclick: () => baixar('sala_' + s.pin + '.json', JSON.stringify({ formato: 'astro-sala', versao: 1, pin: s.pin, desafio: s.desafio }, null, 1)) }, 'Baixar arquivo da sala')),
        campoL('Importar entregas dos alunos', importar), msgs]));
    }
    if (prof.erro) topo.append(el('p', { class: 'nota ruim', role: 'alert' }, prof.erro));
  }

  function pintarTurma() {
    turma.textContent = '';
    const linhas = prof.tabela();
    turma.append(cartao('Turma (' + linhas.length + ')', [
      linhas.length ? tabela(['Aluno', 'Situação', 'Entregue às', 'Prazo', 'Vistoria', 'Melhor teste (simulado)'], linhas.map(linhaTabela), { aoClicar: id => { selecionado = id; pintarTurma(); detalhe(prof, det); }, empilha: true })
        : el('p', { class: 'nota', id: 'sp-vazia' }, aoVivo ? 'Nenhum aluno entrou ainda.' : 'Nenhuma entrega importada ainda.'),
      el('p', { class: 'nota' }, 'A lista segue a ordem alfabética: não há classificação entre alunos. Pontos vêm do simulador e não substituem uma prova real.'),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'sp-csv', disabled: linhas.length ? null : 'disabled', onclick: () => baixar('turma_' + sala().pin + '.csv', prof.csv()) }, 'Baixar tabela (CSV)'),
        !aoVivo && selecionado ? el('button', { id: 'sp-remover', onclick: () => { prof.removerEntrega(selecionado); selecionado = null; det.textContent = ''; pintarTurma(); } }, 'Remover entrega selecionada') : null)]));
  }

  raiz.append(topo, turma, det);
  const atualizar = () => { pintarTopo(); pintarTurma(); detalhe(prof, det); };
  atualizar();
  return { atualizar, relogio() { const r = prof.restanteMs(Ligacao.deslocamento); if (relogioEl && r !== null) relogioEl.textContent = formatarRestante(r); } };
}

