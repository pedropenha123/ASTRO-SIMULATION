/* ===== Tela Sala de aula: o professor abre uma sala com código e um desafio com prazo e vistoria OBR; os alunos entram e entregam. ===== */
import { MODULOS, TELAS } from '../../app/telas.js';
import { abaAtual, abrirAba } from '../../app/navegacao.js';
import { topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { atualizarFaixa, atualizarRelogioFaixa } from './faixa.js';
import { Ligacao, iniciarLigacao } from './ligacao.js';
import { entregarComAviso, faseDoAluno, montarAluno } from './aluno.js';
import { faseDoProfessor, montarProfessor } from './professor.js';

const CHAVE_PAPEL = 'astro-simulation-sala-papel';

const Sala = (() => {
  let papel = 'aluno', fase = null, painel = null, pronto = false;
  try { papel = localStorage.getItem(CHAVE_PAPEL) || 'aluno'; } catch (e) { /* ignora */ }
  const raiz = () => $('#v-sala');
  const faseAtual = () => papel + ':' + (papel === 'professor' ? faseDoProfessor() : faseDoAluno());

  function esqueleto() {
    const R = raiz();
    R.textContent = '';
    const botao = (id, rot) => el('button', { id: 'papel-' + id, 'aria-pressed': String(papel === id), onclick: () => trocarPapel(id) }, rot);
    R.append(el('div', { class: 'mod-pag' }, topoMod('Sala de aula', 'O professor abre uma sala com um código e propõe um desafio com prazo e vistoria da OBR. Os alunos entram com o código, fazem o desafio e entregam.'),
      el('div', { class: 'linha-botoes papel' }, botao('professor', 'Sou professor'), botao('aluno', 'Sou aluno')), el('div', { id: 'sala-painel' })));
  }

  function trocarPapel(novo) {
    papel = novo; fase = null;
    try { localStorage.setItem(CHAVE_PAPEL, papel); } catch (e) { /* ignora */ }
    pintar();
  }

  /* refaz a tela só quando a fase muda; dentro da mesma fase, cada painel atualiza as suas partes */
  function pintar() {
    if (!pronto || abaAtual !== 'sala') return;
    if (!$('#sala-painel')) esqueleto();
    document.querySelectorAll('.papel button').forEach(b => b.setAttribute('aria-pressed', String(b.id === 'papel-' + papel)));
    const f = faseAtual();
    if (f !== fase || !painel) { fase = f; const c = $('#sala-painel'); painel = papel === 'professor' ? montarProfessor(c) : montarAluno(c); } else painel.atualizar();
  }

  function aoMudarSala() { atualizarFaixa(Ligacao.aluno, acoesFaixa, true); pintar(); }
  const acoesFaixa = { irParaSala: () => { papel = 'aluno'; fase = null; abrirAba('sala'); }, entregar: () => entregarComAviso(), comecar: () => Ligacao.aluno.comecar() };

  async function passo() {
    const a = Ligacao.aluno;
    if (a && a.s) { await a.tick(); atualizarRelogioFaixa(a); if (painel && abaAtual === 'sala') painel.relogio(); }
    else if (painel && abaAtual === 'sala' && papel === 'professor') painel.relogio();
  }

  MODULOS.sala = {
    iniciar() {
      iniciarLigacao(aoMudarSala).then(() => { pronto = true; aoMudarSala(); });
      setInterval(() => passo().catch(() => {}), 1000);
      setInterval(() => { if (Ligacao.aluno && Ligacao.aluno.ativo) atualizarFaixa(Ligacao.aluno, acoesFaixa); }, 5000);
    },
    abrir() { esqueleto(); fase = null; painel = null; pintar(); },
    fechar() { },
    atualizar() { if (Ligacao.aluno && Ligacao.aluno.ativo) atualizarFaixa(Ligacao.aluno, acoesFaixa, true); },
    projetoAberto() { },
  };
  return { entregar: () => entregarComAviso() };
})();

TELAS.sala = Sala;
