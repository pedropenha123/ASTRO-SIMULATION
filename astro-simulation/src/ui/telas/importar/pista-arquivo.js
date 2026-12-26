/* ===== Pista a partir de um arquivo 3D com relevo: cor, rampas e paredes viram uma pista do simulador. ===== */
import { DEGRAU_PADRAO, PRETO_PADRAO, montarPista, rasterizar } from '../../../servicos/importacao/pista-de-malha.js';
import { extensoes } from '../../../servicos/importacao/orientacao.js';
import { avisar, estado } from '../../app/estado.js';
import { abrirAba, aoMudar } from '../../app/navegacao.js';
import { TELAS } from '../../app/telas.js';
import { pintarArena } from '../../base/arena.js';
import { campoL, cartao, kpi, numero } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { malhaDeArquivo } from './arquivos.js';
import { caixaVista, cm, controlesOrientacao, orientada } from './orientacao-ui.js';

export function painelPistaArquivo() {
  let malha = null, orient = null, rast = null, pronta = null;
  const opc = { limiarPreto: PRETO_PADRAO, degrau: DEGRAU_PADRAO, paredes: true, partida: { x: 15, y: 15, graus: 90 } };
  const msg = el('div'), medidas = el('p', { class: 'nota' }), vista = caixaVista('Modelo 3D da pista escolhida');
  const ajustes = el('div', { hidden: 'hidden' }), previa = el('canvas', { class: 'previa-pista', 'aria-label': 'Pista como o simulador vai enxergar' });
  const resumo = el('div', { class: 'resumo-imp' }), avisos = el('div'), saida = el('div');
  const ctl = controlesOrientacao(() => { rast = null; ajustes.hidden = true; desenhar3D(); });

  function orientadoAtual() { const o = orientada(malha, ctl.valor()); return { v: o.v, i: malha.i, c: malha.c, uv: malha.uv, textura: malha.textura }; }
  function desenhar3D() {
    if (!malha) return;
    orient = orientadoAtual();
    const e = extensoes(orient.v);
    medidas.textContent = 'Medida no mapa: ' + cm(e.tam[0]) + ' × ' + cm(e.tam[1]) + ' cm de chão, ' + cm(e.tam[2]) + ' cm de altura. O limite é 420 cm de lado.';
    vista.mostrar(orient, { corPorAltura: !malha.c && !malha.textura });
  }

  const arquivo = el('input', { type: 'file', accept: '.stl,.obj,.ply,.glb', 'aria-label': 'Arquivo 3D da pista' });
  arquivo.addEventListener('change', async () => {
    const a = arquivo.files[0];
    msg.textContent = ''; malha = null; rast = null; ajustes.hidden = true; saida.textContent = '';
    if (!a) return;
    try {
      malha = await malhaDeArquivo(a);
      ctl.sugerir(malha, 'pista');
      msg.append(el('p', { class: 'nota ok' }, a.name + ': ' + (malha.i.length / 3).toLocaleString('pt-BR') + ' triângulos, formato ' + malha.formato.toUpperCase() + (malha.textura ? ', com textura.' : malha.c ? ', com cor nos vértices.' : ', sem cor.')),
        ...(malha.avisos && malha.avisos.length ? [el('ul', { class: 'lista-aviso' }, ...malha.avisos.map(t => el('li', null, t)))] : []));
      desenhar3D();
    } catch (e) { msg.append(el('p', { class: 'erro-imp' }, e.message)); vista.mostrar(null); medidas.textContent = ''; }
  });

  /* passo pesado: lê o arquivo em grade de 1 cm (cor e altura). Só roda de novo se o arquivo ou a orientação mudarem. */
  const converter = el('button', { class: 'primario' }, 'Converter em pista');
  converter.addEventListener('click', () => {
    msg.querySelectorAll('.erro-imp').forEach(n => n.remove());
    if (!malha) return msg.append(el('p', { class: 'erro-imp' }, 'Escolha um arquivo primeiro.'));
    converter.disabled = true; converter.textContent = 'Convertendo…';
    setTimeout(() => {
      try { rast = rasterizar(orientadoAtual(), { nome: (arquivo.files[0] && arquivo.files[0].name.replace(/\.[^.]+$/, '')) || 'Pista escaneada' }); ajustes.hidden = false; opc.partida = { x: Math.min(15, rast.larguraCm / 4), y: rast.alturaCm / 2, graus: 90 }; refazerCampos(); atualizar(); }
      catch (e) { msg.append(el('p', { class: 'erro-imp' }, e.message)); ajustes.hidden = true; }
      finally { converter.disabled = false; converter.textContent = 'Converter em pista'; }
    }, 30);
  });

  /* passo leve: refaz a pista com o limiar de preto, o degrau de parede e a partida escolhidos */
  function atualizar() {
    if (!rast) return;
    try {
      const r = montarPista(rast, opc);
      pronta = r;
      const p = r.pista, W = p.cols * 30, k = Math.min(6, 640 / W);
      previa.width = Math.round(W * k); previa.height = Math.round(p.rows * 30 * k);
      const cx = previa.getContext('2d'); cx.setTransform(k, 0, 0, k, 0, 0);
      pintarArena(cx, p, null);
      const s = r.resumo;
      resumo.textContent = '';
      resumo.append(kpi('Tamanho', cm(s.larguraCm) + ' × ' + cm(s.alturaCm) + ' cm', s.cols + ' × ' + s.rows + ' ladrilhos de 30 cm'), kpi('Preto', Math.round(s.preto * 100) + '%', 'da área'), kpi('Verde', (s.verde * 100).toFixed(1).replace('.', ',') + '%', 'da área'), kpi('Vermelho', (s.vermelho * 100).toFixed(1).replace('.', ',') + '%', 'da área'),
        kpi('Altura máxima', cm(s.alturaMax) + ' cm', 'acima do chão'), kpi('Paredes', String(s.obstaculos), 'retângulos de obstáculo'));
      avisos.textContent = '';
      if (r.avisos.length) avisos.append(el('ul', { class: 'lista-aviso' }, ...r.avisos.map(t => el('li', null, t))));
    } catch (e) { avisos.textContent = ''; avisos.append(el('p', { class: 'erro-imp' }, e.message)); pronta = null; }
  }

  const camposAj = el('div', { class: 'campos-imp' });
  function refazerCampos() {
    camposAj.textContent = '';
    const marca = el('input', { type: 'checkbox', checked: opc.paredes ? 'checked' : null });
    marca.addEventListener('change', () => { opc.paredes = marca.checked; atualizar(); });
    camposAj.append(
      campoL('Brilho abaixo do qual a cor vira preto (0 a 1)', numero(opc.limiarPreto, 0.05, 0.8, 0.01, v => { opc.limiarPreto = v; atualizar(); }), 'Suba se a fita preta saiu falhada. Desça se o chão escuro virou preto.'),
      campoL('Degrau que vira parede (cm)', numero(opc.degrau, 1, 10, 0.1, v => { opc.degrau = v; atualizar(); }), 'Diferença de altura entre pontos vizinhos. Rampas suaves ficam abaixo disso.'),
      campoL('Partida: posição à direita (cm)', numero(opc.partida.x, 0, 420, 1, v => { opc.partida.x = v; atualizar(); })),
      campoL('Partida: posição para baixo (cm)', numero(opc.partida.y, 0, 420, 1, v => { opc.partida.y = v; atualizar(); }), 'Medida a partir do topo do mapa.'),
      campoL('Partida: direção (graus)', numero(opc.partida.graus, 0, 359, 1, v => { opc.partida.graus = v; atualizar(); }), '0 = para cima, 90 = para a direita, 180 = para baixo.'),
      el('label', { class: 'marca-caixa' }, marca, 'Paredes na borda da arena'));
  }

  const usar = el('button', { class: 'primario' }, 'Usar como pista');
  usar.addEventListener('click', () => {
    saida.textContent = '';
    if (!pronta) return saida.append(el('p', { class: 'erro-imp' }, 'Converta o arquivo primeiro.'));
    estado.pista = JSON.parse(JSON.stringify(pronta.pista));
    TELAS.pista.sincronizar(); aoMudar('pista');
    avisar('Pista importada. Ela está na aba Pista, com o relevo e a cor do arquivo.');
    saida.append(el('p', { class: 'nota ok' }, 'Pronto: a pista já está escolhida nas abas Pista e Programar. Cor, rampas e paredes valem para o robô e os sensores.'),
      el('div', { class: 'linha-botoes' }, el('button', { onclick: () => abrirAba('pista') }, 'Abrir a aba Pista')));
  });
  ajustes.append(cartao('4. Ajuste e confira como o simulador vai enxergar', [
    camposAj, previa, resumo, avisos,
    el('p', { class: 'nota' }, 'Esta imagem é o que o simulador usa: a cor da grade de 1 cm e a altura do chão. Tons mais claros e azulados são partes mais altas.'),
    el('div', { class: 'linha-botoes' }, usar), saida]));

  return el('div', { class: 'painel-imp' },
    cartao('1. Escolha o arquivo 3D da pista', [
      el('p', null, 'A pista precisa ter relevo (rampas, lombadas, degraus) e, se quiser que os sensores de cor e de linha funcionem, cor: cor nos vértices (PLY ou OBJ com cor) ou textura (GLB). Sem cor, só o relevo e as paredes valem.'),
      arquivo, msg]),
    cartao('2. Confira a orientação e o tamanho', [ctl.no, vista.no, medidas, el('div', { class: 'linha-botoes' }, converter)]),
    ajustes);
}
