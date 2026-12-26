/* ===== Aviso na tela: a vistoria encontrou itens faltando e o aluno decide o que fazer. ===== */
import { resumoFaltas } from '../../../servicos/sala/vistoria.js';
import { el } from '../../base/dom.js';
import { itensQueFaltam } from './vistoria-vista.js';

export function fecharAviso() {
  const f = document.getElementById('aviso-vistoria-fundo');
  if (f) { f.remove(); document.removeEventListener('keydown', teclaAviso, true); }
}

function teclaAviso(e) { if (e.key === 'Escape') { e.stopPropagation(); fecharAviso(); } }

/* r: resultado de entregar() com status 'pendencias' (pode entregar mesmo assim) ou 'bloqueado' (o professor não permite) */
export function mostrarAviso(r, { aoEntregarMesmoAssim }) {
  fecharAviso();
  const bloqueado = r.status === 'bloqueado';
  const faltam = itensQueFaltam(r.vistoria);
  const voltar = el('button', { class: 'principal', id: 'av-voltar', onclick: fecharAviso }, 'Voltar e corrigir');
  const caixa = el('div', { class: 'dialogo', id: 'aviso-vistoria', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'av-titulo', 'aria-describedby': 'av-resumo' },
    el('h3', { id: 'av-titulo' }, 'Faltam itens da vistoria OBR'),
    el('p', { id: 'av-resumo' }, resumoFaltas(r.vistoria) + (bloqueado ? ' O professor não permite entregar com item obrigatório faltando.' : ' Você pode corrigir agora ou entregar mesmo assim. O professor vai ver o que faltou.')),
    el('ul', { class: 'av-lista' }, ...faltam.map(i => el('li', { class: i.nivel, 'data-item': i.id },
      el('b', null, i.rotulo + (i.nivel === 'recomendado' ? ' (recomendado)' : '')), el('small', null, i.detalhe + ' ' + i.dica), el('small', { class: 'vist-ref' }, i.ref)))),
    el('div', { class: 'linha-botoes' }, voltar,
      bloqueado ? null : el('button', { id: 'av-forcar', onclick: () => { fecharAviso(); aoEntregarMesmoAssim(); } }, 'Entregar mesmo assim')));
  document.body.append(el('div', { class: 'dialogo-fundo', id: 'aviso-vistoria-fundo' }, caixa));
  document.addEventListener('keydown', teclaAviso, true);
  voltar.focus();
}
