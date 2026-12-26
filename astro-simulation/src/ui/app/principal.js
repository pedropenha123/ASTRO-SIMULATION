/* ===== Início do aplicativo: liga as telas, o menu e os botões da barra superior. ===== */
import { JS_MODELO } from '../../dominio/programa/js-padrao.js';
import { projetoNovo, sanear } from '../../dominio/projeto.js';
import { gerarMolde, gerarSTL } from '../../servicos/fabricacao/modelo3d.js';
import { gerarSpike } from '../../servicos/spike/gerador.js';
import { NO_CLAUDE, baixar, copiar, definirDownloads, nomeArquivo } from './arquivos.js';
import { CHAVE, avisar, carregarLocal, definirEstado, estado } from './estado.js';
import { abaAtual, abrirAba, aoMudar, construirMenu } from './navegacao.js';
import { MODULOS, TELAS } from './telas.js';
import { $ } from '../base/dom.js';

/* Cada tela se registra em MODULOS/TELAS ao ser carregada. A ordem abaixo é a ordem de início. */
import '../telas/montar/index.js';
import '../telas/blocos/index.js';
import '../telas/pista/index.js';
import '../telas/competicao/index.js';
import '../telas/replay/index.js';
import '../telas/desempenho/index.js';
import '../telas/diagnostico/index.js';
import '../telas/sensores/index.js';
import '../telas/eletronica/index.js';
import '../telas/academia/index.js';
import '../telas/codigo/index.js';
import '../telas/desafios/index.js';
import '../telas/sala/index.js';
import '../telas/importar/index.js';
import '../telas/competicoes/index.js';
import '../telas/assistente/index.js';
import '../telas/arduino/index.js';
import './depuracao.js';

function iniciarApp() {
  definirEstado(carregarLocal() || projetoNovo());
  if (!estado.academia.js) estado.academia.js = JS_MODELO;
  construirMenu();
  if (NO_CLAUDE) window.claude.use('downloads').then(definirDownloads);

  TELAS.montar.iniciar();
  TELAS.pista.iniciar();
  TELAS.blocos.iniciar();

  document.querySelectorAll('.abas button').forEach(b => b.addEventListener('click', () => abrirAba(b.dataset.aba)));
  window.matchMedia('(min-width: 1400px)').addEventListener('change', () => abrirAba(abaAtual));
  for (const id in MODULOS) if (MODULOS[id].iniciar) MODULOS[id].iniciar();

  $('#salvar').addEventListener('click', () => baixar(nomeArquivo() + '_projeto.json', JSON.stringify(estado, null, 1)));
  $('#abrir').addEventListener('click', () => $('#arquivo').click());
  $('#arquivo').addEventListener('change', async e => {
    const arq = e.target.files[0];
    e.target.value = '';
    if (!arq) return;
    try {
      definirEstado(sanear(JSON.parse(await arq.text())));
    } catch (err) {
      return avisar('Esse arquivo não é um projeto do Astro Simulation.');
    }
    TELAS.montar.esquecer(); TELAS.blocos.esquecer();
    TELAS.montar.render(); TELAS.blocos.render(); TELAS.pista.sincronizar(); aoMudar('robo');
    for (const id in MODULOS) if (MODULOS[id].projetoAberto) MODULOS[id].projetoAberto();
    avisar('Projeto aberto.');
  });

  $('#copiar').addEventListener('click', () => copiar(gerarSpike(estado.robo, estado.programa)));
  // dentro do claude.ai o formato .py não pode ser baixado, então vai como .txt
  $('#baixar-ino').addEventListener('click', () => baixar(nomeArquivo() + (NO_CLAUDE ? '_spike.txt' : '_spike.py'), gerarSpike(estado.robo, estado.programa)));
  $('#baixar-stl').addEventListener('click', () => baixar(nomeArquivo() + '_chassi.stl', gerarSTL(estado.robo)));
  $('#baixar-molde').addEventListener('click', () => baixar(nomeArquivo() + '_molde.svg', gerarMolde(estado.robo)));

  document.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) return;
    const aba = $('#principal').dataset.aba;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (aba === 'montar') TELAS.montar.desfazer();
      else if (aba === 'programar' || aba === 'pista') TELAS.blocos.desfazer();
    } else if (aba === 'montar' && !e.target.matches('button')) TELAS.montar.tecla(e);
  });

  let aba = 'montar';
  try { aba = localStorage.getItem(CHAVE + '-aba') || 'montar'; } catch (e) { /* ignora */ }
  abrirAba(aba);
}

iniciarApp();
