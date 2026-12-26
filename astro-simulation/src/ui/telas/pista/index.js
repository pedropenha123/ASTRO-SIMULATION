/* ===== Tela Pista: editor de pista e simulação. ===== */
import { LADRILHOS } from '../../../dominio/pista/ladrilhos.js';
import { PISTAS, mapa } from '../../../dominio/pista/pistas.js';
import { avisosPista } from '../../../dominio/pista/rota.js';
import { LADRILHO } from '../../../nucleo/constantes.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { criarRegistro } from '../../../servicos/analise/registro.js';
import { Sim } from '../../../simulacao/sim.js';
import { NOME_FONTE, avisar, estado, opcoesSim, programaAtual, salvarLocal } from '../../app/estado.js';
import { abrirAba, aoMudar } from '../../app/navegacao.js';
import { TELAS } from '../../app/telas.js';
import { desenharLadrilho, desenharRobo, pintarArena } from '../../base/arena.js';
import { $, el } from '../../base/dom.js';
import { br } from '../../base/formato.js';

const Pista = (() => {
  const canvas = $('#arena'), ctx = canvas.getContext('2d'), caixa = $('#arena-caixa');
  let sim = null, rodando = false, anterior = 0, resto = 0, escala = 4, editando = false, pincel = 'reta', segurando = false;
  let audio = null, osc = null, ultimoPainel = 0;
  const DT = 0.005;

  /* o programa com que a simulação atual foi criada: se outra aba o mudou (Academia, por exemplo), a simulação é refeita ao voltar */
  let assinatura = '';
  function conferirPrograma() {
    if (rodando || (sim && JSON.stringify(programaAtual()) === assinatura)) return;
    sincronizar(); criar();
  }

  function criar() {
    parar();
    const prog = programaAtual();
    assinatura = JSON.stringify(prog);
    sim = new Sim(estado.robo, estado.pista, prog, opcoesSim({ ruido: $('#ruido').checked }));
    $('#cartaz').hidden = true;
    TELAS.blocos.destacar(null);
    ajustar();
    painel();
  }

  function parar() {
    rodando = false;
    $('#rodar').textContent = '▶ Rodar';
    som(false);
  }

  function som(ligado) {
    if (ligado && !osc && audio) {
      osc = audio.createOscillator();
      const g = audio.createGain();
      g.gain.value = 0.04;
      osc.type = 'square'; osc.frequency.value = 1000;
      osc.connect(g).connect(audio.destination);
      osc.start();
    } else if (!ligado && osc) { osc.stop(); osc = null; }
  }

  function rodar() {
    if (rodando) { parar(); painel(); return; }
    if (!sim.rota.passos.length && !sim.cenario) return avisar('A pista precisa de um ladrilho de partida.');
    if (sim.erroPrograma) return avisar(sim.erroPrograma);
    if (!sim.g.anda) return avisar('O robô não anda: coloque um motor de cada lado.');
    if (sim.falha) return;
    if (sim.fim) criar();
    if (editando) alternarEdicao();
    try { audio = audio || new AudioContext(); audio.resume(); } catch (e) { audio = null; }
    rodando = true; anterior = performance.now(); resto = 0;
    $('#rodar').textContent = '❚❚ Pausar';
    $('#cartaz').hidden = true;
    requestAnimationFrame(quadro);
  }

  function quadro(agora) {
    if (!rodando) return;
    resto += Math.min(0.05, Math.max(0, (agora - anterior) / 1000)) * +$('#velocidade').value;
    anterior = agora;
    while (resto >= DT && !sim.falha && !sim.fim) { sim.step(DT); resto -= DT; }
    som(sim.bip);
    desenhar();
    TELAS.blocos.destacar(sim.atual);
    if (agora - ultimoPainel > 90) { painel(); ultimoPainel = agora; }
    if (sim.falha || sim.fim) { parar(); painel(); guardarExecucao(); cartaz(); return; }
    requestAnimationFrame(quadro);
  }

  function cartaz() {
    const c = $('#cartaz');
    c.textContent = '';
    c.hidden = false;
    const tempo = br(sim.t) + ' s';
    const botoes = el('div', { class: 'linha-botoes' });
    if (sim.falha) {
      c.append(el('strong', null, 'Falha de progresso'), el('span', null, 'O robô ' + sim.falha + '.'), botoes);
      botoes.append(
        el('button', { class: 'principal', onclick: () => { sim.voltarAoLadrilho(); c.hidden = true; desenhar(); painel(); rodar(); } }, 'Tentar deste ladrilho'),
        el('button', { onclick: criar }, 'Voltar à partida'),
        sim.falhaRampa ? el('button', { onclick: () => abrirAba('montar') }, 'Ajustar o robô') : null);
    } else {
      const titulo = sim.fim === 'chegada' ? 'Chegada!' : sim.fim === 'tempo' ? 'Acabaram os 5 minutos' : 'O programa terminou';
      c.append(el('strong', null, titulo), el('span', null, `${sim.pontos} de ${sim.pontosMax} pontos em ${tempo}, com ${sim.falhas} falha(s).`), botoes);
      botoes.append(el('button', { class: 'principal', onclick: criar }, 'Voltar à partida'), el('button', { onclick: () => { c.hidden = true; } }, 'Fechar'));
    }
    if (ultimoRegistro) botoes.append(el('button', { onclick: () => { TELAS.replay.abrirExecucao(ultimoRegistro.id); } }, 'Ver replay'));
  }
  /* cada execução que termina entra no registro que alimenta replay, diagnóstico e desempenho */
  let ultimoRegistro = null;
  function guardarExecucao() {
    if (sim.registrado || sim.t < 1) return;
    sim.registrado = true;
    ultimoRegistro = Registro.adicionar(criarRegistro(sim, { contexto: 'pista', programaNome: NOME_FONTE[estado.fonteProg] }));
    if (TELAS.desempenho) TELAS.desempenho.avisarNovo();
  }

  /* ---- desenho ---- */

  function ajustar() {
    if (!sim) return;
    const w = caixa.clientWidth - 20;
    if (w <= 0) return;
    const estreito = window.matchMedia('(max-width: 1199px)').matches;   /* mesma largura em que o CSS empilha a pista (altura automática) */
    const h = estreito ? window.innerHeight * 0.65 : caixa.clientHeight - 20;
    const L = estado.pista.cols * LADRILHO, A = estado.pista.rows * LADRILHO;
    escala = Math.max(1, Math.min(w / L, Math.max(h, 200) / A));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(L * escala * dpr);
    canvas.height = Math.round(A * escala * dpr);
    canvas.style.width = Math.floor(L * escala) + 'px';
    canvas.style.height = Math.floor(A * escala) + 'px';
    desenhar();
  }

  function desenhar() {
    if (!sim) return;
    const pista = estado.pista;
    const k = canvas.width / (pista.cols * LADRILHO);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    pintarArena(ctx, pista, sim);
    desenharRobo(ctx, sim);
  }

  function painel() {
    if (!sim) return;
    const p = $('#placar');
    const mm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const item = (rot, val) => el('div', null, el('span', null, rot + ' '), el('b', null, val));
    p.textContent = '';
    p.append(item('tempo', mm(sim.t) + ' / ' + mm(sim.regras.tempoMax)));
    if (sim.rota.ciclo) p.append(item('voltas', String(sim.voltas)));
    else p.append(item('pontos', sim.pontos + ' / ' + sim.pontosMax));
    p.append(item('falhas', String(sim.falhas)));
    if (Object.values(estado.pista.celulas).some(q => LADRILHOS[q.t].rampa !== undefined)) p.append(item('inclinação', Math.round(sim.incl) + '°'), item('altura', br(sim.z) + ' cm'));
    for (const t of avisosPista(sim.rota)) p.append(el('div', { class: 'aviso-pista' }, t));
    if (sim.rota.fim === 'aberta') p.append(el('div', null, el('span', null, 'O caminho desta pista está interrompido.')));
    if (sim.naChegada > 0) p.append(item('parado na chegada', br(sim.naChegada) + ' s'));

    const L = $('#leituras'), g = sim.g;
    L.textContent = '';
    const linha = el('div', { class: 'chips' }, 'linha ');
    for (const k of ['ee', 'e', 'm', 'd', 'dd']) {
      if (!g.linha[k]) continue;
      const v = sim.luz(k), c = el('span', { class: 'chip', title: 'luz ' + Math.round(v) }, k.toUpperCase());
      const t = Math.round(v * 2.55);
      c.style.background = `rgb(${t},${t},${t})`; c.style.color = v < 50 ? '#fff' : '#111';
      linha.append(c);
    }
    L.append(linha);
    if (g.cor.ce || g.cor.cd) {
      const cores = el('div', { class: 'chips' }, 'cor ');
      for (const k of ['ce', 'cd']) {
        if (!g.cor[k]) continue;
        const nome = sim.cor(k);
        const c = el('span', { class: 'chip', title: nome }, k.toUpperCase());
        c.style.background = { preto: '#111', branco: '#fff', verde: '#0f9d4f', vermelho: '#d62a1e' }[nome];
        c.style.color = nome === 'branco' ? '#111' : '#fff';
        cores.append(c);
      }
      L.append(cores);
    }
    if (g.ultra.frente) { const d = sim.dist('frente'); L.append(el('div', null, 'distância ' + (d >= 400 ? 'livre' : br(d) + ' cm'))); }
    L.append(el('div', null, `motores ${Math.round(sim.al)} | ${Math.round(sim.ar)}`));
    const m = $('#monitor');
    m.textContent = sim.logs.length ? sim.logs.slice(-12).join('\n') : 'Monitor do robô: pontos, falhas e o bloco "mostrar" aparecem aqui.';
    m.scrollTop = m.scrollHeight;
  }

  /* ---- editor de arena e arraste do robô ---- */
  const pontoArena = e => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * estado.pista.cols * LADRILHO, (e.clientY - r.top) / r.height * estado.pista.rows * LADRILHO];
  };
  canvas.addEventListener('pointerdown', e => {
    const [x, y] = pontoArena(e);
    if (editando && !estado.pista.malha) {
      const c = Math.floor(x / LADRILHO), r = Math.floor(y / LADRILHO), key = c + ',' + r;
      const cel = estado.pista.celulas[key];
      if (pincel === 'apagar') delete estado.pista.celulas[key];
      else if (cel && cel.t === pincel) cel.rot = (cel.rot + 1) % 4;
      else {
        if (pincel === 'partida') for (const k in estado.pista.celulas) if (estado.pista.celulas[k].t === 'partida') estado.pista.celulas[k].t = 'reta';
        estado.pista.celulas[key] = { t: pincel, rot: 0 };
      }
      estado.pista.nome = 'Minha pista';
      sincronizar();
      aoMudar('pista');
      return;
    }
    if (rodando || Math.hypot(x - sim.x, y - sim.y) > 16) return;
    segurando = [sim.x - x, sim.y - y];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!segurando) return;
    const [x, y] = pontoArena(e);
    sim.x = x + segurando[0]; sim.y = y + segurando[1];
    sim.rastro = [];
    posicaoManual();
  });
  const largar = () => { segurando = false; };
  canvas.addEventListener('pointerup', largar);
  canvas.addEventListener('pointercancel', largar);

  /* ao mover o robô na mão, a contagem recomeça no ladrilho onde ele foi colocado */
  function posicaoManual() {
    const [mx, my] = sim.mundo(0, sim.g.frenteLinha / 2);
    const i = sim.rota.passos.findIndex(p => p.c === Math.floor(mx / LADRILHO) && p.r === Math.floor(my / LADRILHO));
    if (i >= 0) sim.idx = i;
    sim.reiniciarPrograma(); sim.fim = null;
    $('#cartaz').hidden = true;
    desenhar(); painel();
  }
  function girar(graus) {
    if (rodando) return;
    sim.th += graus * Math.PI / 180;
    posicaoManual();
  }

  function alternarEdicao() {
    if (!editando && estado.pista.malha) return avisar('Uma pista importada do scanner não se edita por ladrilhos. Escolha outra pista ou importe de novo.');
    editando = !editando;
    $('#ladrilhos').hidden = !editando;
    $('#editar-pista').classList.toggle('ligado', editando);
    $('#editar-pista').setAttribute('aria-pressed', editando);
    $('#editar-pista').textContent = editando ? 'Terminar edição' : 'Editar pista';
    ajustar();
  }

  function paletaLadrilhos() {
    const box = $('#ladrilhos');
    for (const t in LADRILHOS) {
      const cv = el('canvas', { width: '80', height: '80' });
      const c = cv.getContext('2d');
      c.fillStyle = '#fbfbf9'; c.fillRect(0, 0, 80, 80);
      c.translate(40, 40); c.scale(80 / 30, 80 / 30);
      desenharLadrilho(c, { t, rot: 0 });
      const b = el('button', { title: LADRILHOS[t].nome, 'aria-label': LADRILHOS[t].nome, 'data-pincel': t }, cv);
      box.append(b);
    }
    box.append(el('button', { class: 'texto', 'data-pincel': 'apagar' }, 'Apagar'));
    const tam = (rot, chave, de, ate) => {
      const s = el('select', { id: 'tam-' + chave, 'aria-label': rot }, ...Array.from({ length: ate - de + 1 }, (_, i) => el('option', { value: de + i }, (de + i) + ' ' + rot)));
      s.addEventListener('change', () => {
        if (estado.pista.malha) return sincronizar();
        estado.pista[chave] = +s.value;
        for (const k in estado.pista.celulas) { const [c, r] = k.split(',').map(Number); if (c >= estado.pista.cols || r >= estado.pista.rows) delete estado.pista.celulas[k]; }
        sincronizar(); aoMudar('pista');
      });
      return s;
    };
    const ang = el('select', { id: 'ang-rampa', 'aria-label': 'Inclinação das rampas' }, ...[10, 15, 20, 25].map(g => el('option', { value: g }, 'rampa de ' + g + '°')));
    ang.addEventListener('change', () => { estado.pista.angulo = +ang.value; aoMudar('pista'); });
    box.append(tam('colunas', 'cols', 2, 8), tam('linhas', 'rows', 2, 6), ang,
      el('button', { class: 'texto', onclick: e => {
        const b = e.currentTarget;
        if (b.textContent !== 'Toque de novo para limpar') {   // evita apagar a pista sem querer
          b.textContent = 'Toque de novo para limpar';
          setTimeout(() => { b.textContent = 'Limpar tudo'; }, 3000);
          return;
        }
        b.textContent = 'Limpar tudo';
        estado.pista.celulas = {}; estado.pista.nome = 'Minha pista'; sincronizar(); aoMudar('pista');
      } }, 'Limpar tudo'),
      el('p', { class: 'nota' }, 'Escolha um ladrilho e toque na arena. Toque de novo no mesmo para girar.'));
    const marcar = () => box.querySelectorAll('[data-pincel]').forEach(b => b.classList.toggle('ligado', b.dataset.pincel === pincel));
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-pincel]');
      if (b) { pincel = b.dataset.pincel; marcar(); }
    });
    marcar();
  }

  function sincronizar() {
    const s = $('#sel-pista');
    if ($('#fonte-prog')) { $('#fonte-prog').value = estado.fonteProg; $('#modo-fisica').value = estado.fisica.modo; }
    const k = estado.pista.malha ? null : Object.keys(PISTAS).find(q => JSON.stringify(PISTAS[q].celulas) === JSON.stringify(estado.pista.celulas));
    let imp = s.querySelector('option[value="importada"]');
    if (estado.pista.malha) { if (!imp) { imp = el('option', { value: 'importada' }); s.append(imp); } imp.textContent = estado.pista.nome || 'Pista importada'; s.value = 'importada'; }
    else { if (imp) imp.remove(); s.value = k || 'minha'; }
    $('#tam-cols').value = estado.pista.cols;
    $('#tam-rows').value = estado.pista.rows;
    $('#ang-rampa').value = estado.pista.angulo || 20;
  }

  function escolher(k) {
    if (k === 'importada') return;
    if (estado.pista.nome === 'Minha pista') estado.minha = clonar(estado.pista);
    if (k === 'minha') {
      estado.pista = estado.minha ? clonar(estado.minha) : { nome: 'Minha pista', cols: 5, rows: 4, angulo: 20, celulas: mapa([[0, 3, 'partida', 0]]) };
      if (!editando) alternarEdicao();
    } else estado.pista = clonar(PISTAS[k]);
    sincronizar();
    aoMudar('pista');
    if (k === 'minha') $('#sel-pista').value = 'minha';
  }

  function iniciar() {
    const s = $('#sel-pista');
    s.append(...Object.entries(PISTAS).map(([k, p]) => el('option', { value: k }, p.nome)), el('option', { value: 'minha' }, 'Minha pista'));
    s.addEventListener('change', () => escolher(s.value));
    paletaLadrilhos();
    sincronizar();
    $('#rodar').addEventListener('click', rodar);
    $('#reiniciar').addEventListener('click', criar);
    $('#editar-pista').addEventListener('click', () => { if (!editando) criar(); alternarEdicao(); });
    $('#gira-e').addEventListener('click', () => girar(-15));
    $('#gira-d').addEventListener('click', () => girar(15));
    $('#ruido').addEventListener('change', () => { sim.ruido = $('#ruido').checked; });
    const fp = $('#fonte-prog'), mf = $('#modo-fisica');
    fp.value = estado.fonteProg; mf.value = estado.fisica.modo;
    fp.addEventListener('change', () => { estado.fonteProg = fp.value; salvarLocal(); criar(); });
    mf.addEventListener('change', () => { estado.fisica.modo = mf.value; salvarLocal(); criar(); });
    const amp = $('#ampliar');
    amp.addEventListener('click', () => {
      const ligado = $('main').toggleAttribute('data-ampliada');
      amp.setAttribute('aria-pressed', String(ligado));
      amp.textContent = ligado ? 'Reduzir mapa' : 'Ampliar mapa';
      ajustar();
    });
    new ResizeObserver(() => ajustar()).observe(caixa);
    criar();
  }

  return { iniciar, criar, ajustar, conferirPrograma, escolher, sincronizar, parar, simAtual: () => sim, rodando: () => rodando };
})();

TELAS.pista = Pista;
