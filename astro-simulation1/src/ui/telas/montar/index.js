/* ===== Tela Montar: edição 2D do robô, peças e bico. ===== */
import { aplicarPerfil, bicoCunha, bicoEspelhar, bicoEsqui, cortarCanto, definirBico, formaBico, perfilBico } from '../../../dominio/robo/bico.js';
import { CHASSIS } from '../../../dominio/robo/chassis.js';
import { checklist } from '../../../dominio/robo/checklist.js';
import { circulo, noRobo, ret } from '../../../dominio/robo/formas.js';
import { analisar, apoios, cantosPeca, pontosBaixos } from '../../../dominio/robo/geometria.js';
import { MODELOS, TIPOS, mudarModelo, peca, zBase } from '../../../dominio/robo/pecas.js';
import { novoId } from '../../../nucleo/ids.js';
import { clonar, limitar } from '../../../nucleo/matematica.js';
import { avisar, estado } from '../../app/estado.js';
import { aoMudar } from '../../app/navegacao.js';
import { TELAS } from '../../app/telas.js';
import { $, el } from '../../base/dom.js';
import { br } from '../../base/formato.js';
import { criar3D } from './vista3d.js';

const Montar = (() => {
  const svg = $('#prancheta');
  let sel = null, modoForma = false, vertSel = null, arrasto = null, vista3d = null, bicoT = 2, cantoT = 1.5, angTeste = 25;
  const historico = [];
  const R = () => estado.robo;
  const espelha = () => $('#espelhar').checked;

  function guardar() {
    historico.push(JSON.stringify(R()));
    if (historico.length > 60) historico.shift();
  }
  function mudou() { render(); aoMudar('robo'); }
  function desfazer() {
    if (!historico.length) return avisar('Nada para desfazer.');
    estado.robo = JSON.parse(historico.pop());
    sel = null; vertSel = null;
    mudou();
  }

  const arred = v => Math.round(v * 5) / 5;
  const extensao = () => {
    const pts = R().chassi.pontos.concat(...R().pecas.map(cantosPeca));
    return Math.max(14, Math.ceil(Math.max(...pts.map(p => Math.max(Math.abs(p[0]), Math.abs(p[1]))))) + 2);
  };

  function formaPeca(p) {
    const { w, l } = p;
    const r = (x, y, lw, lh, cor, rx = 0.2) => `<rect x="${x}" y="${y}" width="${lw}" height="${lh}" rx="${rx}" fill="${cor}"/>`;
    const t = (txt, tam = 1, y = 0) => `<text y="${y}" font-size="${tam}">${txt}</text>`;
    switch (p.tipo) {
      case 'roda': case 'esteira': {
        let s = r(-w / 2, -l / 2, w, l, p.cor, p.tipo === 'roda' ? 0.6 : w / 2);
        for (let y = -l / 2 + 1; y < l / 2 - 0.5; y += 1.1) s += r(-w / 2, y, w, 0.18, '#6b747c', 0);
        return s;
      }
      case 'boba': return `<circle r="${w / 2}" fill="${p.cor}"/><circle r="${w / 5}" fill="#fff"/>`;
      case 'linha': case 'cor': return r(-w / 2, -l / 2, w, l, p.cor);
      case 'ultra': return r(-w / 2, -l / 2, w, l, p.cor) + (p.modelo === 'lego'
        ? `<circle cx="${-w * 0.27}" cy="-0.15" r=".75" fill="#dfe5ea" stroke="#55606a" stroke-width=".2"/><circle cx="${w * 0.27}" cy="-0.15" r=".75" fill="#dfe5ea" stroke="#55606a" stroke-width=".2"/>`
        : `<circle cx="0" cy="-0.1" r=".45" fill="#dfe5ea" stroke="#55606a" stroke-width=".15"/>`);
      case 'garra': return `<g opacity=".6">` + r(-w * 0.3, l / 2 - 1.6, w * 0.6, 1.6, '#3a4147') + r(-w / 2, -l / 2, 0.9, l - 1.2, p.cor) + r(w / 2 - 0.9, -l / 2, 0.9, l - 1.2, p.cor) + r(-w / 2, -l / 2, w * 0.28, 0.8, p.cor) + r(w / 2 - w * 0.28, -l / 2, w * 0.28, 0.8, p.cor) + '</g>';
      case 'alca': return `<g opacity=".8">${r(-w / 2, -l / 2, w, l, p.cor, 0.5)}</g>`;
      case 'cil': return `<ellipse rx="${w / 2}" ry="${l / 2}" fill="${p.cor}"/>`;
      case 'hub': return r(-w / 2, -l / 2, w, l, p.cor, 0.7) + r(-1.5, -1.5 - l * 0.12, 3, 3, '#2b3036', 0.3) + `<text y="${l * 0.3}" font-size="0.8" style="fill:#2b3036">SPIKE</text>`;
      case 'tracer': {
        let s = r(-w / 2, -l / 2, w, l, p.cor, 0.15);
        for (let c = 0; c < 10; c++) s += `<circle cx="${(c / 9 - 0.5) * w * 0.9}" cy="0" r=".28" fill="#cfe0ff"/>`;
        return s;
      }
      case 'bico': return `<polygon points="${-w / 2},${l / 2} ${-p.ponta / 2},${-l / 2} ${p.ponta / 2},${-l / 2} ${w / 2},${l / 2}" fill="${p.cor}" stroke="#15191d" stroke-width=".15" stroke-linejoin="round"/>`;
      default: return r(-w / 2, -l / 2, w, l, p.cor);
    }
  }

  function rotulos() {
    const g = analisar(R()), m = {};
    for (const k in g.linha) m[g.linha[k].id] = k.toUpperCase();
    for (const k in g.cor) m[g.cor[k].id] = k === 'ce' ? 'CE' : 'CD';
    return m;
  }

  function renderPrancheta() {
    const ext = arrasto ? arrasto.ext : extensao();
    svg.setAttribute('viewBox', `${-ext} ${-ext} ${ext * 2} ${ext * 2}`);
    let s = '';
    for (let i = -ext * 2; i <= ext * 2; i++) {
      const c = i % 5 === 0 ? 'g5' : 'g1';
      s += `<line class="${c}" x1="${i}" y1="${-ext * 3}" x2="${i}" y2="${ext * 3}"/><line class="${c}" x1="${-ext * 3}" y1="${i}" x2="${ext * 3}" y2="${i}"/>`;
    }
    s += `<text class="regua" y="${-ext + 1}" font-size="1">▲ FRENTE</text><text class="regua" y="${ext - 0.9}" font-size=".8">grade de 1 cm</text>`;
    const ch = R().chassi;
    s += `<polygon points="${ch.pontos.map(p => p[0] + ',' + -p[1]).join(' ')}" fill="${ch.cor}" fill-opacity=".38" stroke="${ch.cor}" stroke-width=".35" stroke-linejoin="round"/>`;
    const nomes = rotulos();
    const ordem = R().pecas.slice().sort((a, b) => zBase(R(), a) + a.h / 4 - zBase(R(), b) - b.h / 4);
    for (const p of ordem) {
      s += `<g data-id="${p.id}" transform="translate(${p.x} ${-p.y}) rotate(${p.rot})"><title>${TIPOS[p.tipo].nome}</title>${formaPeca(p)}</g>`;
    }
    for (const q of ordem) {   // nomes dos sensores por cima de tudo
      if (q.tipo !== 'linha' && q.tipo !== 'cor') continue;
      const dx = q.tipo === 'cor' ? Math.sign(q.x) * 0.45 : 0;
      s += `<text x="${q.x + dx}" y="${-q.y}" font-size="${q.tipo === 'cor' ? 0.8 : 0.75}" style="paint-order:stroke;stroke:#15191d;stroke-width:.22">${nomes[q.id] || '?'}</text>`;
    }
    const p = R().pecas.find(q => q.id === sel);
    if (p && !modoForma) s += `<g transform="translate(${p.x} ${-p.y}) rotate(${p.rot})"><rect class="marcado" x="${-p.w / 2 - 0.3}" y="${-p.l / 2 - 0.3}" width="${p.w + 0.6}" height="${p.l + 0.6}"/></g>`;
    if (modoForma) {
      const esc = ext / 16;
      ch.pontos.forEach((a, i) => {
        const b = ch.pontos[(i + 1) % ch.pontos.length];
        s += `<circle class="meio" data-meio="${i}" cx="${(a[0] + b[0]) / 2}" cy="${-(a[1] + b[1]) / 2}" r="${0.38 * esc}"/>`;
      });
      ch.pontos.forEach((a, i) => {
        s += `<circle class="vert" data-vert="${i}" cx="${a[0]}" cy="${-a[1]}" r="${(vertSel === i ? 0.85 : 0.65) * esc}"/>`;
      });
    }
    svg.innerHTML = s;
  }

  function ponto(e) {
    const m = svg.getScreenCTM().inverse();
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [q.x, -q.y];
  }
  const gemeoPeca = p => Math.abs(p.x) > 0.3 && R().pecas.find(q => q !== p && q.tipo === p.tipo && Math.abs(q.x + p.x) < 0.3 && Math.abs(q.y - p.y) < 0.3);
  const gemeoVert = i => {
    const a = R().chassi.pontos[i];
    if (Math.abs(a[0]) < 0.3) return -1;
    return R().chassi.pontos.findIndex((b, j) => j !== i && Math.abs(b[0] + a[0]) < 0.3 && Math.abs(b[1] - a[1]) < 0.3);
  };

  svg.addEventListener('pointerdown', e => {
    const [x, y] = ponto(e);
    const alvo = e.target.closest('[data-vert],[data-meio],[data-id]');
    const ext = extensao();
    if (alvo && alvo.dataset.vert !== undefined) {
      vertSel = +alvo.dataset.vert;
      arrasto = { tipo: 'vert', i: vertSel, j: espelha() ? gemeoVert(vertSel) : -1, ext, antes: JSON.stringify(R()) };
    } else if (alvo && alvo.dataset.meio !== undefined) {
      const antes = JSON.stringify(R());
      const i = +alvo.dataset.meio, pts = R().chassi.pontos;
      if (pts.length >= 58) return;
      pts.splice(i + 1, 0, [arred(x), arred(y)]);
      vertSel = i + 1;
      arrasto = { tipo: 'vert', i: vertSel, j: -1, ext, antes, mexeu: true };
    } else if (alvo && alvo.dataset.id) {
      sel = alvo.dataset.id;
      const p = R().pecas.find(q => q.id === sel);
      const g = espelha() ? gemeoPeca(p) : null;
      arrasto = { tipo: 'peca', p, g, dx: p.x - x, dy: p.y - y, ext, antes: JSON.stringify(R()) };
      renderProps();
    } else { sel = null; vertSel = null; renderProps(); }
    if (arrasto) svg.setPointerCapture(e.pointerId);
    renderPrancheta();
    renderLado();
  });
  svg.addEventListener('pointermove', e => {
    if (!arrasto) return;
    const [x, y] = ponto(e);
    if (arrasto.tipo === 'peca') {
      const { p, g } = arrasto;
      const nx = limitar(arred(x + arrasto.dx), -25, 25), ny = limitar(arred(y + arrasto.dy), -25, 25);
      if (nx === p.x && ny === p.y) return;
      p.x = nx; p.y = ny;
      if (g) { g.x = -nx; g.y = ny; }
    } else {
      const v = R().chassi.pontos[arrasto.i];
      const nx = limitar(arred(x), -25, 25), ny = limitar(arred(y), -25, 25);
      if (nx === v[0] && ny === v[1]) return;
      v[0] = nx; v[1] = ny;
      if (arrasto.j >= 0) R().chassi.pontos[arrasto.j] = [-nx, ny];
    }
    arrasto.mexeu = true;
    renderPrancheta();
  });
  const soltar = () => {
    if (!arrasto) return;
    const a = arrasto;
    arrasto = null;
    if (a.mexeu) { historico.push(a.antes); mudou(); }
    else renderPrancheta();
  };
  svg.addEventListener('pointerup', soltar);
  svg.addEventListener('pointercancel', soltar);

  function adicionar(tipo) {
    const r = R(), pts = r.chassi.pontos;
    const lado = Math.max(...pts.map(p => Math.abs(p[0]))), frente = Math.max(...pts.map(p => p[1])), tras = Math.min(...pts.map(p => p[1]));
    const t = TIPOS[tipo], q = r.pecas.filter(p => p.tipo === tipo);
    if (tipo === 'linha' && q.length >= 5) return avisar('O robô já tem 5 sensores de linha, o máximo.');
    if (tipo === 'linha' && r.pecas.some(p => p.tipo === 'tracer')) return avisar('O Line Tracer já faz o papel dos sensores de linha. Apague-o para usar sensores soltos.');
    if (tipo === 'hub' && q.length) return avisar('O robô só tem um hub.');
    if (tipo === 'tracer' && q.length) return avisar('O robô já tem um Line Tracer.');
    if (tipo === 'tracer' && r.pecas.some(p => p.tipo === 'linha')) avisar('Com o Line Tracer, os sensores de linha soltos deixam de ser usados.');
    guardar();
    let novas = [];
    if (tipo === 'roda' || tipo === 'esteira' || tipo === 'cor') {
      const x = tipo === 'cor' ? 2.6 : +(lado + t.w / 2 + 0.2).toFixed(1);
      let y = tipo === 'cor' ? arred(frente - 1) : 0;
      while (q.some(p => Math.abs(p.y - y) < 3 && p.x > 0)) y -= tipo === 'cor' ? 2.4 : 7;
      const temE = q.some(p => p.x < 0), temD = q.some(p => p.x > 0);
      if (espelha()) novas = [peca(tipo, -x, y), peca(tipo, x, y)];
      else novas = [peca(tipo, temE && !temD ? x : -x, y)];
    } else if (tipo === 'linha') {
      const x = [0, -1.8, 1.8, -3.6, 3.6].find(v => !q.some(p => Math.abs(p.x - v) < 1)) ?? 0;
      novas = [peca(tipo, x, arred(q.length ? q[0].y : frente + 1))];
    } else {
      let y = tipo === 'boba' ? arred(tras + 2) : tipo === 'ultra' ? arred(frente - 0.8) : tipo === 'garra' ? arred(frente + 3) : tipo === 'tracer' ? arred(frente - 0.8) : tipo === 'bico' ? arred(frente + t.l / 2 - 0.5) : tipo === 'hub' ? arred((tras + frente) / 2 - 1) : 0;
      while (q.some(p => Math.abs(p.y - y) < 1 && Math.abs(p.x) < 1)) y -= 2;
      novas = [peca(tipo, 0, y, tipo === 'bico' ? { w: +Math.min(lado * 2, 12).toFixed(1), ponta: +Math.max(1, Math.min(lado * 2, 12) - 4).toFixed(1), z: r.chassi.z } : null)];
    }
    r.pecas.push(...novas);
    sel = novas[0].id;
    modoForma = false; atualizaModo();
    mudou();
  }

  function apagarSel() {
    if (modoForma && vertSel !== null) {
      if (R().chassi.pontos.length <= 3) return avisar('O chassi precisa de pelo menos 3 pontos.');
      guardar(); R().chassi.pontos.splice(vertSel, 1); vertSel = null; return mudou();
    }
    if (!sel) return;
    guardar();
    R().pecas = R().pecas.filter(p => p.id !== sel);
    sel = null;
    mudou();
  }

  function campo(rotulo, valor, aoMudarValor, extra) {
    const i = el('input', Object.assign({ type: 'number', step: '0.2', id: 'campo-' + rotulo.replace(/\W/g, '') }, extra));
    i.value = valor;
    i.addEventListener('change', () => {
      const v = i.type === 'number' ? parseFloat(i.value) : i.value;
      if (i.type === 'number' && !Number.isFinite(v)) return;
      guardar(); aoMudarValor(i.type === 'number' ? limitar(v, +(i.min || -30), +(i.max || 30)) : v); mudou();
    });
    return el('label', null, rotulo, i);
  }
  function escolha(rotulo, opcoes, atual, aoEscolher) {
    const s = el('select', { id: 'campo-' + rotulo.replace(/\W/g, '') }, ...opcoes.map(([v, t]) => el('option', { value: v }, t)));
    s.value = atual;
    s.addEventListener('change', () => { guardar(); aoEscolher(s.value); mudou(); });
    return el('label', null, rotulo, s);
  }

  function renderProps() {
    const box = $('#props'), r = R();
    box.textContent = '';
    const p = r.pecas.find(q => q.id === sel);
    if (modoForma) {
      const lados = r.chassi.pontos.map(q => Math.abs(q[0])), ys = r.chassi.pontos.map(q => q[1]);
      const w = +(Math.max(...lados) * 2).toFixed(1), c = +(Math.max(...ys) - Math.min(...ys)).toFixed(1);
      const forma = pts => () => { guardar(); r.chassi.pontos = pts; vertSel = null; mudou(); };
      const y0 = Math.min(...ys), y1 = Math.max(...ys);
      const bico = tipo => () => { guardar(); r.chassi.pontos = formaBico(tipo, w, y0, y1, bicoT); vertSel = null; mudou(); };
      const cantos = redondo => () => {
        if (vertSel === null) return avisar('Toque num círculo do chassi para escolher o canto.');
        const alvos = [vertSel, espelha() ? gemeoVert(vertSel) : -1].filter(i => i >= 0).sort((a, b) => b - a);
        let pts = r.chassi.pontos;
        for (const i of alvos) pts = cortarCanto(pts, i, cantoT, redondo);
        if (pts.length > 58) return avisar('O chassi já tem cantos demais.');
        guardar(); r.chassi.pontos = pts; vertSel = null; mudou();
      };
      const numero = (rotulo, v, aoMudarV, min, max) => {
        const i = el('input', { type: 'number', id: 'num-' + rotulo.replace(/\W/g, ''), step: '0.5', min, max });
        i.value = v;
        i.addEventListener('change', () => { const x = parseFloat(i.value); if (Number.isFinite(x)) aoMudarV(limitar(x, min, max)); });
        return el('label', null, rotulo, i);
      };
      box.append(el('h2', null, 'Formato do chassi'),
        el('p', { class: 'nota' }, 'Arraste os círculos. O ponto laranja no meio de um lado cria um canto novo.'),
        el('div', { class: 'linha-botoes' },
          el('button', { onclick: forma(ret(w, -c / 2, c / 2)) }, 'Retângulo'),
          el('button', { onclick: forma(circulo(w / 2, 20)) }, 'Redondo'),
          el('button', { onclick: forma([[-w / 4, -c / 2], [-w / 2, -c / 4], [-w / 2, c / 4], [-w / 4, c / 2], [w / 4, c / 2], [w / 2, c / 4], [w / 2, -c / 4], [w / 4, -c / 2]]) }, 'Octógono')),
        el('h2', null, 'Bico da frente'),
        el('div', { class: 'linha-botoes' },
          el('button', { id: 'bico-reto', onclick: bico('reto') }, 'Reto'),
          el('button', { id: 'bico-chanfrado', onclick: bico('chanfrado') }, 'Chanfrado'),
          el('button', { id: 'bico-pontudo', onclick: bico('pontudo') }, 'Pontudo'),
          el('button', { id: 'bico-redondo', onclick: bico('redondo') }, 'Redondo')),
        el('div', { class: 'campos' }, numero('Avanço do bico (cm)', bicoT, v => { bicoT = v; }, 0.5, 8)),
        el('h2', null, 'Canto escolhido'),
        el('div', { class: 'linha-botoes' },
          el('button', { id: 'canto-chanfrar', onclick: cantos(false) }, 'Chanfrar'),
          el('button', { id: 'canto-arredondar', onclick: cantos(true) }, 'Arredondar'),
          el('button', { onclick: apagarSel }, 'Apagar')),
        el('div', { class: 'campos' }, numero('Tamanho do corte (cm)', cantoT, v => { cantoT = v; }, 0.4, 6)));
      return;
    }
    if (!p) {
      box.append(el('h2', null, 'Robô'),
        el('div', { class: 'campos' },
          campo('Nome', r.nome, v => { r.nome = v.slice(0, 30) || 'Meu robô'; }, { type: 'text', maxlength: '30' }),
          escolha('Motor SPIKE', [[185, 'Médio (185 RPM)'], [175, 'Grande (175 RPM)'], ...([185, 175].includes(r.rpm) ? [] : [[r.rpm, r.rpm + ' RPM']])], r.rpm, v => { r.rpm = +v; }),
          campo('Cor do chassi', r.chassi.cor, v => { r.chassi.cor = v; }, { type: 'color' }),
          campo('Altura do chão (cm)', r.chassi.z, v => { r.chassi.z = v; }, { min: '0.5', max: '10' }),
          campo('Espessura (cm)', r.chassi.esp, v => { r.chassi.esp = v; }, { min: '0.1', max: '2', step: '0.1' })),
        el('p', { class: 'nota' }, 'Toque numa peça do desenho para mover, girar ou mudar o tamanho.'));
      return;
    }
    const campos = el('div', { class: 'campos' },
      campo('Para os lados (cm)', p.x, v => { p.x = v; }, { min: '-25', max: '25' }),
      campo('Para a frente (cm)', p.y, v => { p.y = v; }, { min: '-25', max: '25' }),
      escolha('Virado para', [[0, 'frente'], [90, 'direita'], [180, 'trás'], [270, 'esquerda'], ...(p.rot % 90 ? [[p.rot, p.rot + '°']] : [])], ((p.rot % 360) + 360) % 360, v => { p.rot = +v; }));
    if (p.tipo === 'roda') campos.append(
      campo('Diâmetro (cm)', p.l, v => { p.l = p.h = v; }, { min: '2', max: '12' }),
      campo('Largura (cm)', p.w, v => { p.w = v; }, { min: '0.6', max: '6' }));
    if (['esteira', 'bloco', 'cil', 'garra', 'alca'].includes(p.tipo)) campos.append(
      campo('Largura (cm)', p.w, v => { p.w = v; }, { min: '0.4', max: '30' }),
      campo('Comprimento (cm)', p.l, v => { p.l = v; }, { min: '0.4', max: '30' }),
      campo('Altura (cm)', p.h, v => { p.h = v; }, { min: '0.3', max: '20' }));
    if (MODELOS[p.tipo]) campos.append(escolha('Modelo', Object.entries(MODELOS[p.tipo]).map(([k, m]) => [k, m.nome]), p.modelo || 'matrix', v => { mudarModelo(p, v); }));
    if (['linha', 'cor', 'ultra', 'tracer'].includes(p.tipo)) campos.append(
      campo('Distância do chão (cm)', +zBase(r, p).toFixed(1), v => { p.z = v; }, { min: '0.2', max: '12' }));
    if (p.tipo === 'tracer') campos.append(campo('Largura (cm)', p.w, v => { p.w = v; }, { min: '4', max: '16' }));
    if (p.tipo === 'bico') campos.append(
      campo('Largura da base (cm)', p.w, v => { p.w = v; }, { min: '1', max: '25' }),
      campo('Largura da ponta (cm)', p.ponta, v => { p.ponta = v; }, { min: '0.4', max: '25' }),
      campo('Profundidade (cm)', p.l, v => { definirBico(p, 'u', v); }, { min: '0.8', max: '12' }),
      campo('Altura (cm)', p.h, v => { definirBico(p, 'v', v); }, { min: '0.4', max: '8' }),
      ...(p.perfil ? [] : [campo('Chanfro de baixo (cm)', p.chanfro, v => { p.chanfro = v; }, { min: '0', max: '8' })]),
      campo('Distância do chão (cm)', +zBase(r, p).toFixed(1), v => { p.z = v; }, { min: '0', max: '12' }));
    const extra = p.tipo !== 'bico' ? [] : [
      el('p', { class: 'nota' }, 'O formato de lado se edita na Vista de lado: arraste os pontos laranja.'),
      el('div', { class: 'linha-botoes' },
        el('button', { id: 'bico-cunha', onclick: () => { guardar(); bicoCunha(p); mudou(); } }, 'Cunha'),
        el('button', { id: 'bico-esqui', onclick: () => { guardar(); bicoEsqui(p); mudou(); } }, 'Esqui'),
        el('button', { id: 'bico-espelhar', onclick: () => { guardar(); bicoEspelhar(p); mudou(); } }, 'Inverter o lado'))];
    if (['bloco', 'cil', 'garra'].includes(p.tipo)) campos.append(
      campo('Distância do chão (cm)', +zBase(r, p).toFixed(1), v => { p.z = v; }, { min: '0', max: '20' }),
      campo('Cor', p.cor, v => { p.cor = v; }, { type: 'color' }));
    box.append(el('h2', null, TIPOS[p.tipo].nome), campos, ...extra,
      el('div', { class: 'linha-botoes' },
        el('button', { onclick: () => { guardar(); const n = Object.assign(clonar(p), { id: novoId(), x: p.x + 1, y: p.y - 1 }); r.pecas.push(n); sel = n.id; mudou(); } }, 'Duplicar'),
        el('button', { onclick: apagarSel }, 'Apagar peça'),
        el('button', { onclick: () => { sel = null; render(); } }, 'Pronto')));
  }

  function renderChecagem() {
    const ul = $('#checagem');
    ul.textContent = '';
    for (const c of checklist(R())) {
      ul.append(el('li', null,
        el('span', { class: c.ok ? 'sim' : 'nao', 'aria-label': c.ok ? 'certo' : 'falta' }, c.ok ? '✓' : '✗'),
        el('span', null, c.texto, c.ok ? null : el('small', null, c.dica))));
    }
    const g = analisar(R());
    $('#medidas').textContent = `${br(g.largura)} × ${br(g.comprimento)} × ${br(g.altura)} cm`;
  }

  function atualizaModo() {
    $('#modo-forma').classList.toggle('ligado', modoForma);
    $('#modo-forma').setAttribute('aria-pressed', modoForma);
  }
  function render() {
    renderPrancheta();
    renderProps();
    renderChecagem();
    renderLado();
    if (vista3d) vista3d.atualizar(R());
  }

  /* Robô visto de lado chegando numa rampa: mostra onde ele encosta. */
  function renderLado() {
    const sv = $('#lado');
    if (!sv) return;
    const r = R(), a = analisar(r), t = angTeste * Math.PI / 180, tg = Math.tan(t);
    const apoio = a.rampaFrente.apoio;
    const ys = r.chassi.pontos.map(q => q[1]).concat(...r.pecas.map(p => cantosPeca(p).map(q => q[1])));
    const x0 = Math.min(...ys, ...apoios(r).map(q => q.y - q.r)) - 1.2, x1 = Math.max(...ys) + 1;
    const pe = apoio ? apoio.y + apoio.r * Math.tan(t / 2) : x1;
    const xf = x1 + 6, topo = Math.max(a.altura, (xf - pe) * tg, 5) + 0.8;
    sv.setAttribute('viewBox', `${x0} ${-topo} ${xf - x0} ${topo + 1}`);
    let s = `<polygon class="ramp" points="${pe},0 ${xf},0 ${xf},${-(xf - pe) * tg}"/><line class="ch" x1="${x0}" y1="0" x2="${xf}" y2="0"/>`;
    const caixa = (ya, yb, za, zb, cl, rx = 0.15) => `<rect class="${cl}" x="${ya}" y="${-zb}" width="${Math.max(0.1, yb - ya)}" height="${Math.max(0.1, zb - za)}" rx="${rx}"/>`;
    const cy = r.chassi.pontos.map(q => q[1]);
    s += caixa(Math.min(...cy), Math.max(...cy), r.chassi.z, r.chassi.z + r.chassi.esp, 'pc', 0.1);
    for (const p of r.pecas) {
      const ey = cantosPeca(p).map(q => q[1]), ya = Math.min(...ey), yb = Math.max(...ey), z = zBase(r, p);
      if (p.tipo === 'roda') s += `<circle class="rd" cx="${p.y}" cy="${-p.l / 2}" r="${p.l / 2}"/>`;
      else if (p.tipo === 'boba') s += `<circle class="rd" cx="${p.y}" cy="${-Math.min(p.w, p.h) / 2}" r="${Math.min(p.w, p.h) / 2}"/>`;
      else if (p.tipo === 'esteira') s += caixa(ya, yb, 0, p.h, 'rd', p.h / 2);
      else if (p.tipo === 'bico') {
        const per = perfilBico(p);
        s += `<polygon class="bico" points="${per.map(([u, v]) => noRobo(p, 0, u)[1] + ',' + -(z + v)).join(' ')}"/>`;
        if (p.id === sel) per.forEach(([u, v], i) => { s += `<circle class="alca" data-pt="${i}" cx="${noRobo(p, 0, u)[1]}" cy="${-(z + v)}" r="0.45"/>`; });
      } else s += caixa(ya, yb, z, z + p.h, ['linha', 'cor', 'ultra', 'tracer'].includes(p.tipo) ? 'sensor' : 'pc');
    }
    if (apoio) for (const q of pontosBaixos(r)) if (q.z < (q.y - pe) * tg - 1e-9) s += `<circle class="bate" cx="${q.y}" cy="${-q.z}" r="0.45"/>`;
    sv.innerHTML = s;
    const lim = a.rampaFrente, tx = $('#lado-texto'), ok = lim.angulo >= angTeste;
    tx.className = 'nota ' + (ok ? 'ok' : 'ruim');
    tx.textContent = ok ? `Passa na rampa de ${angTeste}°. Aguenta até ${Math.min(lim.angulo, 44)}° na frente.`
      : `Bate na rampa de ${angTeste}°: ${lim.peca}. Aguenta até ${lim.angulo}°. Aproxime a roda, suba a peça ou use um bico chanfrado.`;
    const bico = r.pecas.find(q => q.id === sel && q.tipo === 'bico');
    if (bico) tx.textContent += ' Arraste os pontos laranja para dar a forma ao bico.';
  }

  /* arrastar os pontos do bico na vista de lado */
  let arrastoLado = null;
  function iniciarLado() {
    const sv = $('#lado');
    const ponto = e => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(sv.getScreenCTM().inverse()); return [q.x, -q.y]; };
    sv.addEventListener('pointerdown', e => {
      const p = R().pecas.find(q => q.id === sel);
      if (!p || p.tipo !== 'bico') return;
      let melhor = null, dist = 28;                       // o ponto mais perto do dedo (até 28 px)
      sv.querySelectorAll('[data-pt]').forEach(h => {
        const r = h.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.x + r.width / 2), e.clientY - (r.y + r.height / 2));
        if (d < dist) { dist = d; melhor = h; }
      });
      if (!melhor) return;
      arrastoLado = { p, i: +melhor.dataset.pt, antes: JSON.stringify(R()), mexeu: false };
      if (!p.perfil) p.perfil = perfilBico(p).map(q => q.slice());
      sv.setPointerCapture(e.pointerId);
    });
    sv.addEventListener('pointermove', e => {
      if (!arrastoLado) return;
      const { p, i } = arrastoLado, [x, z] = ponto(e), c = Math.cos(p.rot * Math.PI / 180);
      if (Math.abs(c) < 0.5) return;
      const u = limitar(Math.round((x - p.y) / c * 10) / 10, -15, 15), v = limitar(Math.round((z - zBase(R(), p)) * 10) / 10, 0, 10);
      const per = p.perfil.map(q => q.slice());
      if (per[i][0] === u && per[i][1] === v) return;
      per[i] = [u, v];
      aplicarPerfil(p, per);
      arrastoLado.mexeu = true;
      renderPrancheta(); renderLado(); renderChecagem();
      if (vista3d) vista3d.atualizar(R());
    });
    const soltar = () => {
      if (!arrastoLado) return;
      const a = arrastoLado; arrastoLado = null;
      if (a.mexeu) { historico.push(a.antes); mudou(); }
    };
    sv.addEventListener('pointerup', soltar);
    sv.addEventListener('pointercancel', soltar);
  }

  function iniciar() {
    for (const k in CHASSIS) {
      const r = CHASSIS[k].fazer();
      const ext = 14;
      const mini = `<svg viewBox="${-ext} ${-ext} ${ext * 2} ${ext * 2}" aria-hidden="true">` +
        `<polygon points="${r.chassi.pontos.map(p => p[0] + ',' + -p[1]).join(' ')}" fill="${r.chassi.cor}"/>` +
        r.pecas.filter(p => ['roda', 'esteira', 'linha', 'garra'].includes(p.tipo)).map(p => `<rect x="${p.x - p.w / 2}" y="${-p.y - p.l / 2}" width="${p.w}" height="${p.l}" fill="${p.tipo === 'linha' ? '#e8640c' : p.tipo === 'garra' ? '#d9a000' : '#555d65'}"/>`).join('') + '</svg>';
      const b = el('button', { onclick: () => { guardar(); estado.robo = CHASSIS[k].fazer(); sel = null; vertSel = null; mudou(); avisar('Chassi trocado. "Desfazer" volta o anterior.'); } });
      b.innerHTML = mini;
      b.append(el('span', null, CHASSIS[k].nome, el('small', null, CHASSIS[k].desc)));
      $('#lista-chassis').append(b);
    }
    for (const k in TIPOS) $('#lista-pecas').append(el('button', { onclick: () => adicionar(k) }, TIPOS[k].nome));
    iniciarLado();
    $('#ang-teste').addEventListener('change', e => { angTeste = +e.target.value; renderLado(); });
    $('#modo-forma').addEventListener('click', () => { modoForma = !modoForma; sel = null; vertSel = null; atualizaModo(); render(); });
    $('#desfazer-robo').addEventListener('click', desfazer);
    try { vista3d = criar3D($('#canvas3d')); } catch (e) { vista3d = null; }
    if (!vista3d) $('.tres-d').hidden = true;
    new ResizeObserver(() => vista3d && vista3d.desenhar()).observe($('#canvas3d'));
    render();
  }

  return {
    iniciar, render, desfazer,
    esquecer: () => { sel = null; vertSel = null; },
    usarChassi: k => { guardar(); estado.robo = CHASSIS[k].fazer(); sel = null; mudou(); },
    tecla(e) {
      if (e.key === 'Delete' || e.key === 'Backspace') { apagarSel(); e.preventDefault(); return; }
      const d = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
      const p = d && R().pecas.find(q => q.id === sel);
      if (p) { guardar(); p.x = arred(p.x + d[0]); p.y = arred(p.y + d[1]); mudou(); e.preventDefault(); }
    },
  };
})();

TELAS.montar = Montar;
