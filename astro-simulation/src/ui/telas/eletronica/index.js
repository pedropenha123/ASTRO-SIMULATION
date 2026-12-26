/* ===== Tela Eletrônica: esquema de ligações. ===== */
import { PORTAS } from '../../../dominio/robo/portas.js';
import { LIMITE_CANAIS_MATRIX, coerenciaCodigo, verificarEletrica } from '../../../servicos/eletronica/verificacao.js';
import { estado } from '../../app/estado.js';
import { abaAtual, abrirAba, aoMudar } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { cartao, opcoes, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el, sv } from '../../base/dom.js';

const Eletronica = (() => {
  let sel = null;                       // dispositivo escolhido para ligar
  const raiz = () => $('#v-eletronica');
  const ROTULO_TIPO = { motor: 'Motor', sensor: 'Sensor LEGO', adaptador: 'Adaptador MATRIX (I²C)' };
  const COR_NIVEL = { erro: 'erro', aviso: 'aviso', ok: 'ok', info: 'info' };

  function definirPorta(chave, porta) {
    const robo = estado.robo;
    robo.ligacoes = robo.ligacoes || {};
    if (!porta || porta === 'auto') delete robo.ligacoes[chave]; else robo.ligacoes[chave] = porta;
    if (!Object.keys(robo.ligacoes).length) delete robo.ligacoes;
    aoMudar('robo');
    if (abaAtual !== 'eletronica') montar();
  }

  /* ---------- esquema em SVG ---------- */
  function esquema(V) {
    const D = V.dispositivos, W = 680, NW = 196, NH = 34;
    const nI2c = D.i2c.length, busH = 30 + nI2c * 16, semN = D.lista.filter(q => !q.porta).length;
    const H = Math.max(330, 300 + busH + 20, 300 + semN * 40 + 20);
    const g = sv('svg', { class: 'esq-el', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Esquema de ligação do hub SPIKE Prime' });
    const erroChaves = new Set(V.itens.filter(i => i.nivel === 'erro').flatMap(i => i.chaves)), avisoChaves = new Set(V.itens.filter(i => i.nivel === 'aviso').flatMap(i => i.chaves));
    const hub = { x: 250, y: 20, w: 180, h: 250 };
    g.append(sv('rect', { class: 'c-hub', x: hub.x, y: hub.y, width: hub.w, height: hub.h, rx: 10 }));
    const t = (x, y, s, ancora, extra) => { const n = sv('text', Object.assign({ x, y, 'text-anchor': ancora || 'middle' }, extra || {})); n.textContent = s; g.append(n); return n; };
    t(hub.x + hub.w / 2, hub.y + 112, 'Hub SPIKE Prime', 'middle', { 'font-weight': '600' });
    t(hub.x + hub.w / 2, hub.y + 132, 'giroscópio interno', 'middle');
    t(hub.x + hub.w / 2, hub.y + 148, '(não usa porta)', 'middle');
    const pos = {};                                       // porta -> [x, y, lado]
    ['A', 'B', 'C'].forEach((p, i) => { pos[p] = [hub.x, hub.y + 40 + i * 70, 'e']; });
    ['D', 'E', 'F'].forEach((p, i) => { pos[p] = [hub.x + hub.w, hub.y + 40 + i * 70, 'd']; });
    const lados = { e: [], d: [], sem: [] };
    for (const q of D.lista) { const p = q.porta && pos[q.porta]; (p ? lados[p[2]] : lados.sem).push(q); }
    const nos = {};
    const noDe = (q, x0, y) => {
      const classe = 'c-disp' + (erroChaves.has(q.chave) ? ' erro' : avisoChaves.has(q.chave) ? ' aviso' : '') + (sel === q.chave ? ' sel' : '');
      const gr = sv('g', { 'data-chave': q.chave, tabindex: '0', role: 'button', 'aria-label': q.rotulo + (q.porta ? ', porta ' + q.porta : ', sem porta') + '. Clique e depois escolha a porta.' });
      gr.append(sv('rect', { class: classe, x: x0, y, width: NW, height: NH, rx: 6 }));
      const a = sv('text', { x: x0 + 8, y: y + 14 }); a.textContent = q.rotulo.length > 28 ? q.rotulo.slice(0, 27) + '…' : q.rotulo; gr.append(a);
      const b = sv('text', { x: x0 + 8, y: y + 28, style: 'fill:var(--muted)' }); b.textContent = ROTULO_TIPO[q.tipo].replace(' (I²C)', '') + (q.manual ? ' · porta escolhida' : ' · automático'); gr.append(b);
      const alterna = () => { sel = sel === q.chave ? null : q.chave; montar(); };
      gr.addEventListener('click', alterna);
      gr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alterna(); } });
      nos[q.chave] = { x: x0, y, w: NW, h: NH };
      return gr;
    };
    const fios = sv('g'), blocos = sv('g');
    for (const lado of ['e', 'd']) {
      lados[lado].sort((a, b) => a.porta.localeCompare(b.porta));
      const contagem = {};
      for (const q of lados[lado]) {
        const [px, py] = pos[q.porta], k = contagem[q.porta] = (contagem[q.porta] || 0) + 1;
        const y = py - NH / 2 + (k - 1) * (NH + 4), x0 = lado === 'e' ? hub.x - 8 - NW - 14 : hub.x + hub.w + 8 + 14, xf = lado === 'e' ? x0 + NW : x0;
        blocos.append(noDe(q, x0, y));
        fios.append(sv('path', { class: 'fio' + (erroChaves.has(q.chave) ? ' erro' : ''), d: `M${xf} ${y + NH / 2} C${(xf + px) / 2} ${y + NH / 2} ${(xf + px) / 2} ${py} ${px} ${py}` }));
      }
    }
    g.append(fios);
    for (const p of PORTAS) {
      const [x, y] = pos[p], usada = D.lista.some(q => q.porta === p);
      const c = sv('g', { 'data-porta': p, tabindex: '0', role: 'button', 'aria-label': 'Porta ' + p + (sel ? ': ligar o dispositivo escolhido' : '') });
      c.append(sv('circle', { class: 'porta' + (usada ? ' usada' : ''), cx: x, cy: y, r: 11 }));
      const tt = sv('text', { x, y: y + 4, 'text-anchor': 'middle', style: usada ? 'fill:var(--accent-ink,#fff)' : '' }); tt.textContent = p; c.append(tt);
      const lig = () => { if (sel) { const s = sel; sel = null; definirPorta(s, p); } };
      c.addEventListener('click', lig); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lig(); } });
      c.style.cursor = sel ? 'pointer' : 'default';
      g.append(c);
    }
    g.append(blocos);
    // dispositivos sem porta (embaixo, à esquerda)
    if (semN) t(24, 298, 'Sem porta', 'start', { style: 'fill:var(--bad)' });
    lados.sem.forEach((q, i) => g.append(noDe(q, 24, 306 + i * 40)));
    // barramento I²C do adaptador, embaixo do hub
    const ad = D.lista.find(q => q.tipo === 'adaptador');
    if (ad) {
      const bx = 250, by = 300, bw = 260;
      g.append(sv('rect', { x: bx, y: by, width: bw, height: busH, rx: 6, fill: 'none', stroke: nI2c > LIMITE_CANAIS_MATRIX ? 'var(--bad)' : 'var(--s2)', 'stroke-width': 1.4, 'stroke-dasharray': '5 3' }));
      t(bx + 8, by + 18, `Barramento I²C do adaptador: ${nI2c} de ${LIMITE_CANAIS_MATRIX}`, 'start');
      D.i2c.forEach((q, i) => t(bx + 8, by + 36 + i * 16, `${i}: ${q.rotulo.replace(/^Sensor de /, '')}`, 'start', { style: i >= LIMITE_CANAIS_MATRIX ? 'fill:var(--bad)' : '' }));
      const n = nos[ad.chave];
      if (n) { const cx0 = n.x + n.w / 2, ligaY = n.y + n.h; g.append(sv('path', { class: 'fio i2c', d: `M${cx0} ${ligaY} L${cx0} ${by - 14} L${bx + bw / 2} ${by - 14} L${bx + bw / 2} ${by}` })); }
    }
    return g;
  }

  function montar() {
    const R = raiz();
    R.textContent = '';
    const V = verificarEletrica(estado.robo, estado.programa), D = V.dispositivos, C = coerenciaCodigo(estado.robo, estado.programa);
    const global = V.erros ? ['erro', V.erros + ' erro(s)'] : V.avisos ? ['aviso', V.avisos + ' aviso(s)'] : ['ok', 'sem problemas'];
    const tabelaDev = tabela(['Dispositivo', 'Tipo', 'Porta'], D.lista.map(q => {
      const s = opcoes([['auto', 'Automático' + (q.manual ? '' : q.porta ? ' (' + q.porta + ')' : '')], ...PORTAS.map(p => [p, 'Porta ' + p])], q.manual ? q.porta : 'auto', v => definirPorta(q.chave, v), 'el-porta-' + q.chave);
      s.setAttribute('aria-label', 'Porta de ' + q.rotulo);
      return { c: [q.rotulo, ROTULO_TIPO[q.tipo], s] };
    }));
    const lista = V.itens.length ? el('ul', { class: 'diag' }, ...V.itens.map(i => el('li', { class: i.chaves.length ? 'clic' : '', onclick: i.chaves.length ? () => { sel = i.chaves[0]; montar(); } : null }, selo({ erro: 'erro', aviso: 'atenção', ok: 'ok', info: 'info' }[i.nivel], COR_NIVEL[i.nivel]), el('span', null, el('b', null, i.titulo + '. '), i.texto), i.dica ? el('small', null, i.dica) : null))) : el('p', { class: 'nota' }, 'Nada a verificar.');
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Oficina de eletrônica', 'O esquema é montado a partir do robô da aba Montar: cada motor e sensor aparece ligado a uma porta do hub. Clique num dispositivo e depois numa porta para trocar a ligação. A verificação aponta erros elétricos e de lógica, e o código SPIKE gerado segue as mesmas portas.'),
      el('div', { class: 'grade' },
        cartao('Esquema de ligação', [el('div', { class: 'arena-quadro' }, esquema(V)),
          el('p', { class: 'nota' }, sel ? 'Escolhido: ' + (D.lista.find(q => q.chave === sel) || { rotulo: sel }).rotulo + '. Clique numa porta (A a F) para ligar, ou no dispositivo de novo para soltar.' : 'Clique num dispositivo para escolher; depois clique na porta. Linhas vermelhas marcam conflitos.'),
          el('div', { class: 'linha-botoes' }, el('button', { id: 'el-auto', onclick: () => { delete estado.robo.ligacoes; sel = null; aoMudar('robo'); } }, 'Todas em automático'), el('button', { id: 'el-montar', onclick: () => abrirAba('montar') }, 'Editar peças na aba Montar'))], { dir: [selo(global[1], global[0] === 'erro' ? 'erro' : global[0] === 'aviso' ? 'aviso' : 'ok')] }),
        cartao('Ligações', [tabelaDev, el('p', { class: 'nota' }, 'Todas as portas do hub aceitam motor ou sensor LEGO, um dispositivo por porta. Os sensores MATRIX entram pelo adaptador, que ocupa uma porta.')])),
      el('div', { class: 'grade' },
        cartao('Verificação das conexões', [lista], { dir: [selo('simulação do projeto', 'sim')] }),
        cartao('Código SPIKE gerado', [C.igual ? el('p', { class: 'nota ok' }, `As ${C.verificados} ligações do esquema aparecem com as mesmas portas no código gerado (aba Código SPIKE).`) : el('div', null, el('p', { class: 'nota ruim' }, 'O código gerado não bate com o esquema:'), tabela(['Dispositivo', 'Esquema', 'Código'], C.dif.map(q => ({ c: [q.rotulo, q.esquema, q.codigo] })))),
          el('p', { class: 'nota' }, 'Os limites e regras de compatibilidade desta tela são os do projeto, conferidos pelo simulador. Corrente, tensão e endereços I²C reais dependem do módulo; confira no manual do fabricante antes de ligar.')]))));
    // chamar o botão do esquema sem passar pelo mouse também funciona com o teclado
  }

  MODULOS.eletronica = {
    iniciar() { montar(); },
    abrir() { sel = null; montar(); },
    fechar() { sel = null; },
    atualizar() { if (abaAtual === 'eletronica') montar(); },
    projetoAberto() { sel = null; },
  };
  return { verificar: () => verificarEletrica(estado.robo, estado.programa), definirPorta };
})();

TELAS.eletronica = Eletronica;
