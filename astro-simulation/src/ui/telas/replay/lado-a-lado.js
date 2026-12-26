/* ===== Replay lado a lado: duas execuções no mesmo relógio, com o que mudou entre elas e o ponto onde se separam. ===== */
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { compararExecucoes, comparacaoParaCSV } from '../../../servicos/analise/comparacao.js';
import { criarReproducao, temTraco } from '../../../servicos/analise/reproducao.js';
import { relatorioComparacaoPDF } from '../../../servicos/relatorio/comparacao-pdf.js';
import { baixar } from '../../app/arquivos.js';
import { avisar } from '../../app/estado.js';
import { desenharRobo, pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, opcoes, resultadoTexto, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { fmt, quando } from '../../base/formato.js';
import { Graf, ajustarArena, serieDe } from '../../base/graficos.js';

export const LadoALado = (() => {
  const COR = { a: 'var(--s2)', b: 'var(--s1)' };
  const RASTRO = { a: 'rgba(232,100,12,.9)', b: 'rgba(35,96,189,.9)' };
  const RASTRO_FRACO = { a: 'rgba(232,100,12,.28)', b: 'rgba(35,96,189,.28)' };
  const CANAIS = [
    ['vel', 'Velocidade média das rodas (cm/s)'], ['erro', 'Distância do sensor à linha (cm)'], ['yaw', 'Giroscópio: ângulo (°)'],
    ['incl', 'Inclinação (°)'], ['z', 'Altura (cm)'], ['dist', 'Distância entre os dois robôs (cm)'],
  ];
  const st = { t: 0, tocando: false, vel: 1, graf: 'vel', zoom: 'tudo' };
  let A = null, B = null, cmp = null, tmax = 0, ultimo = 0, grafEl = null, gan = null;

  const lado = rec => ({ rec, rep: criarReproducao(rec), cv: el('canvas', { class: 'arena-mod', 'aria-label': 'Replay' }) });
  const tag = l => el('span', { class: 'rl-tag ' + l }, l.toUpperCase());
  const rotuloExec = r => `${quando(r.quando)} · ${r.pista.nome} · ${r.resultado.pontos} pts · ${fmt(r.resultado.tempo, 1)} s`;
  const sinal = (d, c) => d === null || d === undefined ? '—' : (d > 1e-9 ? '+' : d < -1e-9 ? '−' : '') + fmt(Math.abs(d), c);

  function pintar(L, p, qual) {
    const k = ajustarArena(L.cv, L.rec.pista.snap, 520), cx = L.cv.getContext('2d'), rs = L.rep.rs, tr = L.rep.trilha;
    cx.setTransform(k, 0, 0, k, 0, 0);
    pintarArena(cx, L.rec.pista.snap, rs, { rastros: [{ pts: tr, cor: 'rgba(120,130,140,.45)', largura: 0.5 }, { pts: tr.slice(0, p.i + 2).concat([[rs.x, rs.y]]), cor: RASTRO[qual], largura: 0.9 }] });
    desenharRobo(cx, rs);
  }

  function sobrepor(pa, pb) {
    const cv = $('#rl-sobre'); if (!cv) return;
    const k = ajustarArena(cv, A.rec.pista.snap, 640), cx = cv.getContext('2d');
    cx.setTransform(k, 0, 0, k, 0, 0);
    const ra = A.rep, rb = B.rep, prog = (r, p) => r.trilha.slice(0, p.i + 2).concat([[r.rs.x, r.rs.y]]);
    pintarArena(cx, A.rec.pista.snap, ra.rs, { rastros: [{ pts: ra.trilha, cor: RASTRO_FRACO.a, largura: 0.6 }, { pts: rb.trilha, cor: RASTRO_FRACO.b, largura: 0.6 }, { pts: prog(ra, pa), cor: RASTRO.a, largura: 0.9 }, { pts: prog(rb, pb), cor: RASTRO.b, largura: 0.9 }] });
    for (const [L, nome] of [[A, 'A'], [B, 'B']]) {
      desenharRobo(cx, L.rep.rs);
      cx.font = '700 6px sans-serif'; cx.textAlign = 'center'; cx.fillStyle = nome === 'A' ? '#b84a00' : '#2360bd';
      cx.fillText(nome, L.rep.rs.x, L.rep.rs.y - ((L.rep.rs.g && L.rep.rs.g.largura) || 12) / 2 - 3);
    }
  }

  function leituras(T, pa, pb) {
    const corpo = $('#rl-leit'); if (!corpo) return;
    const ra = A.rep, rb = B.rep;
    const linhas = [], val = (r, p, c) => r.lerp(p, c);
    const duas = (rot, fa, fb, d) => linhas.push([rot, fa, fb, d === undefined ? '' : d]);
    const num = (rot, c, casas, f) => {
      const x = f ? f(ra, pa) : val(ra, pa, c), y = f ? f(rb, pb) : val(rb, pb, c);
      if (x === null || y === null) return;
      duas(rot, fmt(x, casas), fmt(y, casas), 'B − A: ' + sinal(y - x, casas));
    };
    const dist = cmp.mesmaPista ? Math.hypot(val(ra, pa, 'x') - val(rb, pb, 'x'), val(ra, pa, 'y') - val(rb, pb, 'y')) : null;
    duas('Posição (x, y em cm)', `${fmt(val(ra, pa, 'x'))}, ${fmt(val(ra, pa, 'y'))}`, `${fmt(val(rb, pb, 'x'))}, ${fmt(val(rb, pb, 'y'))}`, dist === null ? '' : 'afastados ' + fmt(dist) + ' cm');
    const graus = (r, p) => ((r.angulo(p) * 180 / Math.PI) % 360 + 360) % 360;
    num('Direção (°)', null, 0, graus);
    num('Velocidade das rodas (cm/s)', null, 1, (r, p) => (r.lerp(p, 'vl') + r.lerp(p, 'vr')) / 2);
    num('Giroscópio (°)', 'yaw', 1);
    num('Distância do sensor à linha (cm)', 'erro', 2);
    num('Inclinação (°)', 'incl', 0);
    const bloco = (r, p) => {
      if (r.rec.programa.tipo !== 'blocos') return 'programa em ' + (r.rec.programa.tipo === 'python' ? 'Python' : 'JavaScript');
      const b = r.C.bl === undefined ? -1 : p.a[r.C.bl];
      return b >= 0 && r.rec.blocos[b] ? r.rec.blocos[b] : '—';
    };
    duas('Bloco em execução', bloco(ra, pa), bloco(rb, pb));
    const evento = r => { const e = r.rec.eventos.filter(q => q.t <= T).slice(-1)[0]; return e ? `${fmt(e.t, 1)} s · ${e.texto}` : '—'; };
    duas('Último evento', evento(ra), evento(rb));
    corpo.textContent = '';
    for (const l of linhas) corpo.append(el('tr', null, el('td', null, l[0]), el('td', null, l[1]), el('td', null, l[2], l[3] ? el('small', { class: 'rl-delta' }, l[3]) : null)));
    for (const [id, L] of [['rl-sit-a', A], ['rl-sit-b', B]]) {
      const s = $('#' + id); if (!s) continue;
      s.textContent = T >= L.rep.tmax - 1e-6 ? `Terminou aos ${fmt(L.rep.tmax, 1)} s (${resultadoTexto(L.rec).toLowerCase()}). O robô fica parado na posição final.` : 'Em andamento.';
    }
    const d = $('#rl-dist'); if (d) d.textContent = dist === null ? '' : 'Distância entre os robôs agora: ' + fmt(dist) + ' cm';
  }

  function quadro() {
    if (!A || !B) return;
    const T = Math.min(tmax, Math.max(0, st.t));
    const pa = A.rep.aplicar(T), pb = B.rep.aplicar(T);
    pintar(A, pa, 'a'); pintar(B, pb, 'b');
    if (cmp.mesmaPista) sobrepor(pa, pb);
    leituras(T, pa, pb);
    if (grafEl) grafEl.moverCursor(T);
    const sl = $('#rl-slider'); if (sl && document.activeElement !== sl) sl.value = String(T);
    const rel = $('#rl-tempo'); if (rel) rel.textContent = fmt(T, 1) + ' / ' + fmt(tmax, 1) + ' s';
  }

  function pausar() { st.tocando = false; const b = $('#rl-play'); if (b) b.textContent = '▶ Reproduzir'; }
  function ir(T) { st.t = Math.min(tmax, Math.max(0, T)); pausar(); quadro(); }
  function tocar() {
    if (st.t >= tmax - 1e-6) st.t = 0;
    st.tocando = true; ultimo = performance.now();
    $('#rl-play').textContent = '⏸ Pausar';
    requestAnimationFrame(laco);
  }
  function laco(agora) {
    if (!st.tocando) return;
    st.t += Math.min(0.1, (agora - ultimo) / 1000) * st.vel; ultimo = agora;
    if (st.t >= tmax) { st.t = tmax; pausar(); }
    quadro();
    if (st.tocando) requestAnimationFrame(laco);
  }

  /* gráfico do canal escolhido: A em linha cheia, B tracejada */
  function graficoDoCanal() {
    const alvo = $('#rl-graf'); if (!alvo) return;
    alvo.textContent = ''; grafEl = null;
    const serie = L => {
      const C = L.rep.C;
      if (st.graf === 'vel') return serieDe(L.rec, 'vl', (a, c) => (a[c.vl] + a[c.vr]) / 2);
      return C[st.graf] === undefined ? null : serieDe(L.rec, st.graf, null);
    };
    let series;
    if (st.graf === 'dist') {
      if (!cmp.distancia) { alvo.append(el('p', { class: 'nota' }, 'A distância entre os robôs só existe quando as duas execuções são na mesma pista.')); return; }
      series = [{ nome: 'distância entre A e B', dados: cmp.distancia, cor: 'var(--ink)' }];
    } else {
      const sa = serie(A), sb = serie(B);
      if (!sa || !sb) { alvo.append(el('p', { class: 'nota' }, 'Uma das execuções não tem esse sensor' + (!sa && !sb ? ' (nenhuma tem).' : ': ' + (!sa ? 'A' : 'B') + ' não tem.'))); return; }
      series = [{ nome: 'A', dados: sa, cor: COR.a }, { nome: 'B', dados: sb, cor: COR.b, tracejado: true }];
    }
    const marcas = cmp.divergencia ? [{ x: cmp.divergencia.t, cor: 'var(--bad)' }] : [];
    const xMax = st.zoom === 'curta' ? Math.max(1, Math.min(A.rep.tmax, B.rep.tmax) * 1.05) : Math.max(tmax, 1);
    grafEl = Graf.linhas({ series, larg: 680, alt: 210, xTitulo: 'tempo (s)', xMin: 0, xMax, marcas, rotulo: CANAIS.find(c => c[0] === st.graf)[1], faixas: st.graf === 'dist' ? [{ y0: 0, y1: cmp.limiar, cor: 'var(--ok)', opacidade: 0.14 }] : [] });
    alvo.append(grafEl);
    if (cmp.divergencia) alvo.append(el('p', { class: 'nota' }, 'A linha vermelha tracejada marca onde as trajetórias se separam (' + fmt(cmp.divergencia.t, 1) + ' s).' + (st.graf === 'dist' ? ' A faixa verde é o limite de ' + cmp.limiar + ' cm.' : '')));
  }

  function resumo() {
    const kp = [kpi('Pontos', `${A.rec.resultado.pontos} / ${B.rec.resultado.pontos}`, 'A / B'), kpi('Tempo', `${fmt(A.rec.resultado.tempo, 1)} / ${fmt(B.rec.resultado.tempo, 1)} s`, 'A / B')];
    const itens = [];
    if (cmp.mesmaPista) {
      kp.push(kpi('Separam-se em', cmp.divergencia ? fmt(cmp.divergencia.t, 1) + ' s' : 'nunca', `limite de ${cmp.limiar} cm entre os robôs`),
        kpi('Afastamento máximo', fmt(cmp.distMax.valor, 1) + ' cm', 'aos ' + fmt(cmp.distMax.t, 1) + ' s'), kpi('Afastamento médio', fmt(cmp.distMedia, 1) + ' cm', 'até o fim da mais curta'));
      itens.push(el('div', { class: 'kpis' }, ...kp));
      if (cmp.divergencia) {
        const d = cmp.divergencia, b = x => x ? '"' + x + '"' : 'sem bloco registrado';
        const bl = d.blocoA || d.blocoB ? ` Nesse instante A estava em ${b(d.blocoA)} e B em ${b(d.blocoB)}.` : '';
        itens.push(el('p', { class: 'nota', id: 'rl-diverge-txt' }, `Aos ${fmt(d.t, 1)} s os dois robôs ficam ${fmt(d.distancia, 1)} cm afastados.${bl}`),
          el('div', { class: 'linha-botoes' }, el('button', { id: 'rl-diverge', onclick: () => ir(d.t) }, 'Ir para esse instante')));
      } else itens.push(el('p', { class: 'nota' }, 'Nunca passaram de ' + cmp.limiar + ' cm de distância entre si enquanto as duas estavam rodando: as trajetórias são praticamente iguais.'));
    } else {
      itens.push(el('div', { class: 'kpis' }, ...kp), el('p', { class: 'nota' }, 'As execuções são em pistas diferentes: não calculo a distância entre os robôs nem sobreponho as trajetórias.'));
    }
    itens.push(el('p', { class: 'nota' }, 'As duas avançam no mesmo relógio (segundos desde a largada). A execução mais curta fica parada na posição final quando termina.'));
    return cartao('Resumo da comparação', itens);
  }

  function tabelaDiferencas() {
    if (!cmp.diferencas.length) return cartao('O que mudou entre as duas', [el('p', { class: 'nota' }, 'Pela configuração gravada, as duas usaram o mesmo robô, a mesma pista, o mesmo programa, a mesma física e as mesmas regras. Se o resultado mudou, a causa não está entre esses itens (por exemplo, o ruído dos sensores é sorteado a cada execução).')]);
    return cartao('O que mudou entre as duas', [
      tabela(['Item', { t: 'A', num: true }, { t: 'B', num: true }, 'Observação'], cmp.diferencas.map(d => ({ c: [d.rotulo, d.a, d.b, d.nota] })), { empilha: true }),
      el('p', { class: 'nota' }, 'Só aparecem os itens que são diferentes. Execuções antigas, gravadas antes desta versão, não têm como saber se o conteúdo do programa mudou.')]);
  }

  function tabelaMedidas() {
    const linhas = cmp.metricas.filter(m => m.a !== null || m.b !== null).map(m => ({
      c: [m.rotulo, fmt(m.a, m.casas), fmt(m.b, m.casas), sinal(m.delta, m.casas), m.melhor ? m.melhor.toUpperCase() : (m.delta === 0 ? 'igual' : '—')],
    }));
    const notas = [];
    if (!cmp.comparavel) notas.push('Pista ou regras diferentes: não indico qual é melhor, só mostro os valores.');
    else notas.push(cmp.mesmoDesfecho ? '"Melhor": mais pontos, menos falhas, colisões, tempo e desvios da linha.' : '"Melhor" só aparece em pontos, falhas, colisões e reposições: as duas terminaram de jeitos diferentes, então tempo e qualidade do percurso não são comparáveis.');
    return cartao('Medidas', [
      tabela(['Medida', { t: 'A', num: true }, { t: 'B', num: true }, { t: 'B − A', num: true }, 'Melhor'], linhas, { empilha: true }),
      el('p', { class: 'nota' }, notas.join(' ')),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'rl-csv', onclick: () => baixar('comparacao_replay.csv', comparacaoParaCSV(cmp)) }, 'Exportar medidas (CSV)'),
        el('button', { id: 'rl-pdf', onclick: gerarPDF }, 'Exportar comparação (PDF)'))]);
  }

  function gerarPDF() {
    try { baixar('comparacao_replay.pdf', relatorioComparacaoPDF(A.rec, B.rec)); }
    catch (e) { avisar('Não foi possível montar o PDF: ' + e.message); }
  }

  function tabelaEventos() {
    const bt = t => t === null ? '—' : el('button', { class: 'mini', title: 'Ir para esse instante', onclick: () => ir(t) }, fmt(t, 1) + ' s');
    return cartao('Eventos por tipo', [
      tabela(['Tipo', { t: 'A: vezes', num: true }, { t: 'A: primeira', num: true }, { t: 'B: vezes', num: true }, { t: 'B: primeira', num: true }],
        cmp.eventos.map(e => ({ c: [e.tipo, String(e.nA), bt(e.primeiroA), String(e.nB), bt(e.primeiroB)] })), { empilha: true }),
      el('p', { class: 'nota' }, 'O botão leva os dois replays ao instante em que o evento aconteceu naquela execução.')]);
  }

  function montar(R, recA, recB, g) {
    gan = g; A = lado(recA); B = lado(recB);
    cmp = compararExecucoes(recA, recB);
    tmax = Math.max(A.rep.tmax, B.rep.tmax);
    st.t = Math.min(st.t, tmax); grafEl = null;
    if (st.graf === 'dist' && !cmp.mesmaPista) st.graf = 'vel';
    const todas = Registro.carregar().filter(temTraco);
    const lista = excluir => todas.filter(r => r.id !== excluir).map(r => [r.id, rotuloExec(r)]);
    const selA = opcoes(lista(recB.id), recA.id, v => gan.trocar(v, recB.id), 'rl-a');
    const selB = opcoes(lista(recA.id), recB.id, v => gan.trocar(recA.id, v), 'rl-b');
    const slider = el('input', { type: 'range', id: 'rl-slider', min: '0', max: String(tmax), step: String(Math.min(A.rep.passo, B.rep.passo) / 2), value: String(st.t), 'aria-label': 'Tempo dos dois replays' });
    slider.addEventListener('input', () => { pausar(); st.t = +slider.value; quadro(); });
    const controles = el('div', { class: 'linha-botoes' },
      el('button', { class: 'principal', id: 'rl-play', onclick: () => st.tocando ? pausar() : tocar() }, '▶ Reproduzir'),
      el('button', { id: 'rl-ini', onclick: () => ir(0) }, '⏮ Início'),
      el('button', { id: 'rl-menos', onclick: () => ir(st.t - 0.1) }, '◀ −0,1 s'),
      el('button', { id: 'rl-mais', onclick: () => ir(st.t + 0.1) }, '+0,1 s ▶'),
      campoL('Velocidade', opcoes([['0.25', '0,25×'], ['0.5', '0,5×'], ['1', '1×'], ['2', '2×'], ['4', '4×'], ['8', '8×']], String(st.vel), v => { st.vel = +v; }, 'rl-vel')),
      el('span', { id: 'rl-tempo', class: 'relogio' }, ''));
    const ladoCartao = (L, qual) => el('div', null,
      el('p', { class: 'rl-nome' }, tag(qual), L.rec.programa.nome + ' · ' + resultadoTexto(L.rec) + ' · ' + L.rec.resultado.pontos + ' pts · ' + fmt(L.rec.resultado.tempo, 1) + ' s'),
      el('div', { class: 'arena-quadro' }, L.cv), el('p', { class: 'rl-situacao', id: 'rl-sit-' + qual }, ''));
    const gsel = opcoes(CANAIS.filter(c => c[0] !== 'dist' || cmp.mesmaPista).map(c => [c[0], c[1]]), st.graf, v => { st.graf = v; graficoDoCanal(); quadro(); }, 'rl-gsel');
    const zsel = opcoes([['tudo', 'Até o fim da mais longa'], ['curta', 'Até o fim da mais curta']], st.zoom, v => { st.zoom = v; graficoDoCanal(); quadro(); }, 'rl-zoom');
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Replay lado a lado', 'Duas execuções gravadas no mesmo relógio. Use para ver o que mudou depois de ajustar o robô, o programa ou as regras.'),
      cartao('Execuções comparadas', [
        el('div', { class: 'campos-l' }, campoL('A', selA), campoL('B', selB)),
        el('div', { class: 'linha-botoes' },
          el('button', { id: 'rl-troca', onclick: () => gan.trocar(recB.id, recA.id) }, 'Trocar A e B'),
          el('button', { id: 'rl-sair', onclick: () => gan.sair() }, 'Voltar ao replay de uma execução'))]),
      resumo(),
      cartao('Reprodução', [el('div', { class: 'grade' }, ladoCartao(A, 'a'), ladoCartao(B, 'b')), slider, controles]),
      cmp.mesmaPista ? cartao('Trajetórias sobrepostas', [el('div', { class: 'arena-quadro' }, el('canvas', { class: 'arena-mod', id: 'rl-sobre', 'aria-label': 'Trajetórias de A e B sobrepostas' })), el('p', { class: 'nota', id: 'rl-dist' }, ''),
        el('p', { class: 'nota' }, 'Linha clara: trajetória inteira. Linha forte: percurso até o instante atual. A cor e a letra identificam cada robô.')]) : null,
      cartao('Estado no instante', [el('div', { class: 'rolagem-x' }, el('table', { class: 'tab compacta rl-leit' },
        el('thead', null, el('tr', null, el('th', null, 'Medida'), el('th', null, 'A'), el('th', null, 'B'))), el('tbody', { id: 'rl-leit' })))]),
      cartao('Gráfico no tempo', [el('div', { class: 'campos-l' }, campoL('Canal', gsel), campoL('Trecho', zsel)), el('div', { class: 'legenda-h' }, el('span', null, tag('a'), 'linha cheia'), el('span', null, tag('b'), 'linha tracejada')), el('div', { id: 'rl-graf' })]),
      tabelaDiferencas(), tabelaMedidas(), tabelaEventos()));
    graficoDoCanal(); quadro();
  }

  return { montar, pausar };
})();
