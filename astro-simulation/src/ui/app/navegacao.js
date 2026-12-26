/* ===== Menu lateral e troca de abas. ===== */
import { CHAVE, salvarLocal } from './estado.js';
import { MODULOS, TELAS } from './telas.js';
import { $, el } from '../base/dom.js';

/* ícone de cada aba do menu (caminho SVG) */
const ICONES = {
  montar: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  programar: 'M8 7l-5 5 5 5M16 7l5 5-5 5', pista: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6',
  arduino: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  competicao: 'M12 8v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM9 2h6', replay: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8.5l5 3.5-5 3.5z',
  desafios: 'M4 4h16v16H4zM4 12h16M12 4v16', sensores: 'M3 12h3l2-6 4 12 3-9 2 3h4', eletronica: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  academia: 'M3 6l9-3 9 3-9 3zM7 10v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5', codigo: 'M9 12l2 2 4-4M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  sala: 'M3 20v-1a5 5 0 0 1 10 0v1M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM15 20v-1a5 5 0 0 0-2.2-4.1M17 11a3 3 0 1 0-2.6-4.5M21 20v-1a4 4 0 0 0-3-3.9',
  competicoes: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3',
  importar: 'M12 3v12M8 11l4 4 4-4M4 17v3h16v-3',
  diagnostico: 'M3 13a9 9 0 0 1 18 0M12 13l4-4M3 13h2M19 13h2', desempenho: 'M5 20V10M12 20V4M19 20v-7', assistente: 'M4 5h16v11H9l-5 4z',
};

/* grupos do menu: [id da aba, número, nome] */
export const MENU = [
  ['Projeto', [['montar', '1', 'Montar'], ['programar', '2', 'Programar e testar'], ['pista', '3', 'Pista'], ['importar', '', 'Importar do scanner'], ['arduino', '', 'Código SPIKE']]],
  ['Simulação', [['competicao', '', 'Competição'], ['competicoes', '', 'Outras competições'], ['replay', '', 'Replay'], ['desafios', '', 'Editor de desafios']]],
  ['Turma', [['sala', '', 'Sala de aula']]],
  ['Laboratórios', [['sensores', '', 'Sensores'], ['eletronica', '', 'Eletrônica']]],
  ['Estudo', [['academia', '', 'Academia'], ['codigo', '', 'Analisador de código']]],
  ['Análise', [['diagnostico', '', 'Diagnóstico e física'], ['desempenho', '', 'Desempenho']]],
  ['Ajuda', [['assistente', '', 'Assistente técnico']]],
];

const ABAS_BASE = ['montar', 'programar', 'pista', 'arduino'];

export let abaAtual = 'montar';

const largoMesmaTela = () => window.matchMedia('(min-width: 1400px)').matches;

export function construirMenu() {
  const nav = $('#menu');
  for (const [grupo, itens] of MENU) {
    nav.append(el('h3', null, grupo));
    for (const [id, num, rot] of itens) {
      const ic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ic.setAttribute('viewBox', '0 0 24 24'); ic.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', ICONES[id]); ic.append(path);
      nav.append(el('button', { role: 'tab', 'data-aba': id, 'aria-selected': 'false' }, ic, rot));
    }
  }
}

/* chamado depois de qualquer mudança no robô, programa ou pista */
export function aoMudar(oque) {
  salvarLocal();
  if (oque === 'robo') TELAS.blocos.renderAvisos();
  TELAS.pista.criar();
  const m = MODULOS[abaAtual];
  if (m && m.atualizar) m.atualizar(oque);
}

export function abrirAba(aba) {
  if (!ABAS_BASE.includes(aba) && !document.getElementById('v-' + aba)) aba = 'montar';
  const anterior = MODULOS[abaAtual];
  if (anterior && anterior.fechar && abaAtual !== aba) anterior.fechar();
  abaAtual = aba;
  $('#principal').dataset.aba = aba;
  const largo = largoMesmaTela();
  document.querySelectorAll('.abas button').forEach(b => {
    const sel = b.dataset.aba === aba || (largo && aba === 'pista' && b.dataset.aba === 'programar');
    b.setAttribute('aria-selected', sel);
  });
  document.querySelectorAll('.vista.mod').forEach(v => v.classList.toggle('ativa', v.id === 'v-' + aba));
  if (aba === 'montar' || aba === 'arduino') TELAS.pista.parar();
  if (!ABAS_BASE.includes(aba)) TELAS.pista.parar();
  if (aba === 'montar') TELAS.montar.render();
  if (aba === 'programar' || aba === 'pista') { TELAS.pista.conferirPrograma(); requestAnimationFrame(() => TELAS.pista.ajustar()); }
  if (MODULOS[aba] && MODULOS[aba].abrir) MODULOS[aba].abrir();
  try { localStorage.setItem(CHAVE + '-aba', aba); } catch (e) { /* ignora */ }
}
