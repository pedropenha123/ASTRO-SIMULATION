/* ===== Tela Academia: desafios, exercícios e programação. ===== */
import { PISTAS } from '../../../dominio/pista/pistas.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { semente } from '../../../servicos/analise/ensaios.js';
import { problemasDe } from '../../../servicos/analise/problemas.js';
import { contarBlocos, criarRegistro } from '../../../servicos/analise/registro.js';
import { Codigo } from '../../../servicos/codigo/index.js';
import { DESAFIOS, PISTA_DESVIO, avaliarDesafio, pistaPorId } from '../../../servicos/ensino/desafios.js';
import { EXERCICIOS, executarTestes } from '../../../servicos/ensino/exercicios.js';
import { MODELOS_JS, codigoDoModelo } from '../../../servicos/ensino/modelos-js.js';
import { ALGORITMOS, REFERENCIA_API } from '../../../servicos/ensino/referencia.js';
import { LIMITES_PY, REFERENCIA_PY, modeloPython } from '../../../servicos/ensino/python.js';
import { gerarSpike } from '../../../servicos/spike/gerador.js';
import { Sim } from '../../../simulacao/sim.js';
import { verificarPython } from '../../../simulacao/python/index.js';
import { NO_CLAUDE, baixar, copiar, nomeArquivo } from '../../app/arquivos.js';
import { FONTES, NOME_CURTO, NOME_FONTE, avisar, avisoFonteVazia, estado, fonteVazia, opcoesSim, programaAtual, salvarLocal } from '../../app/estado.js';
import { abrirAba } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { campoL, cartao, editorCodigo, irParaLinha, kpi, listaAvisos, opcoes, resultadoTexto, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { fmt } from '../../base/formato.js';

const Academia = (() => {
  const GUIAS = [['desafios', 'Desafios do robô'], ['exercicios', 'Exercícios de lógica'], ['js', 'JavaScript'], ['py', 'Python'], ['blocos', 'Blocos e algoritmos']];
  const st = { guia: 'desafios', desafio: 'curvas', exercicio: 'limitar', ruido: false, resultado: {}, testes: {}, solucao: {}, desfazerJS: null, desfazerPY: null, modeloJS: 'prop', pistaTeste: 'volta', ultimo: { js: null, py: null }, dica: false };
  const raiz = () => $('#v-academia');
  const ac = () => estado.academia;
  const exs = () => ac().exercicios || (ac().exercicios = {});
  const NOMES_PISTA = () => [...Object.entries(PISTAS).map(([k, p]) => [k, p.nome]), ['desvio', PISTA_DESVIO.nome]];
  const temGarra = () => estado.robo.pecas.some(p => p.tipo === 'garra');
  const vazio = fonteVazia;
  const fonteNome = () => estado.fonteProg === 'blocos' ? 'blocos da aba Programar' : NOME_CURTO[estado.fonteProg] + ' do editor';
  const todos = () => DESAFIOS.concat(TELAS.desafios.prontos());
  const jsv = v => v === undefined ? 'undefined' : JSON.stringify(v);

  /* ---------- desafios do robô ---------- */
  function statusDesafio(id) {
    const r = st.resultado[id];
    if (r) return { aprovado: r.aprovado, tempo: r.rec.resultado.tempo };
    const reg = Registro.carregar().filter(x => x.academia && x.academia.desafio === id).pop();
    return reg ? { aprovado: reg.academia.aprovado, tempo: reg.resultado.tempo, antigo: true } : null;
  }
  const seloDesafio = s => !s ? selo('não avaliado', 'info') : s.aprovado ? selo('atende', 'ok') : selo('não atende', 'erro');

  function rodarDesafio() {
    const d = todos().find(x => x.id === st.desafio) || DESAFIOS[0];
    if (vazio()) return avisar(avisoFonteVazia());
    const b = $('#ac-des-rodar'); b.disabled = true; b.textContent = 'Rodando…';
    setTimeout(() => {
      try {
        const r = avaliarDesafio(d, estado.robo, programaAtual(), { fisica: d.propria ? Object.assign({}, estado.fisica, { modo: d.fisica }) : estado.fisica, ruido: d.propria ? d.ruido : st.ruido });
        if (r.erro) avisar(r.erro);
        else { Registro.adicionar(r.rec); TELAS.desempenho.avisarNovo(); st.resultado[d.id] = r; }
      } catch (e) { avisar('Não foi possível rodar o desafio: ' + e.message); }
      render();
    }, 20);
  }

  function guiaDesafios(c) {
    const d = todos().find(x => x.id === st.desafio) || DESAFIOS[0], res = st.resultado[d.id];
    const lista = el('ul', { class: 'lista-sel' }, ...todos().map(x => {
      const s = statusDesafio(x.id);
      return el('li', null, el('button', { id: 'ac-des-' + x.id, 'aria-pressed': String(x.id === st.desafio), onclick: () => { st.desafio = x.id; st.dica = false; render(); } },
        el('span', { class: 'linha-st' }, el('b', null, x.titulo), seloDesafio(s)), el('small', null, x.nivel + ' · tempo máximo ' + x.tempoMax + ' s' + (s && s.antigo ? ' · último teste guardado' : ''))));
    }));
    const fonte = opcoes(FONTES, estado.fonteProg, v => { estado.fonteProg = v; salvarLocal(); render(); }, 'ac-des-fonte');
    const fis = opcoes([['basica', 'Básica'], ['realista', 'Realista (massa, tração, inércia)']], estado.fisica.modo, v => { estado.fisica.modo = v; salvarLocal(); }, 'ac-des-fisica');
    const ruido = el('input', { type: 'checkbox', id: 'ac-des-ruido' }); ruido.checked = st.ruido; ruido.addEventListener('change', () => { st.ruido = ruido.checked; });
    const avisos = [];
    if (d.id === 'resgate' && !temGarra()) avisos.push('Este desafio precisa de uma garra: acrescente uma na aba Montar.');
    if (d.id === 'resgate' && estado.fonteProg === 'blocos') avisos.push('Programas em blocos que seguem linha não funcionam na sala de resgate: não há linha. Use a odometria ou o modelo "Resgate" em JavaScript.');
    if (vazio()) avisos.push(avisoFonteVazia());
    const criterios = d.criterios.map(([k, texto]) => {
      const m = res && res.criterios ? res.criterios.find(q => q.chave === k) : null;
      return { c: [texto, m ? m.medido : '—', m ? selo(m.ok ? 'atende' : 'não atende', m.ok ? 'ok' : 'erro') : selo('não avaliado', 'info')] };
    });
    const corpo = [
      el('p', null, d.objetivo),
      el('div', { class: 'campos-l' }, campoL('Programa avaliado', fonte, 'Usa o mesmo programa das demais abas.'),
        ...(d.propria ? [el('p', { class: 'nota', id: 'ac-des-fixos' }, 'Este desafio define a física (' + (d.fisica === 'realista' ? 'realista' : 'básica') + ') e o ruído nos sensores (' + (d.ruido ? 'ligado' : 'desligado') + '). Para mudar, use o Editor de desafios.')]
          : [campoL('Física', fis), el('label', { class: 'marca-caixa' }, ruido, ' Ruído nos sensores')])),
      ...avisos.map(t => el('p', { class: 'nota ruim' }, t)),
      el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'ac-des-rodar', onclick: rodarDesafio }, 'Avaliar no simulador'),
        el('button', { id: 'ac-des-replay', disabled: res ? null : 'disabled', onclick: () => TELAS.replay.abrirExecucao(res.rec.id) }, 'Abrir no Replay'),
        el('button', { id: 'ac-des-dica', onclick: () => { st.dica = !st.dica; render(); } }, st.dica ? 'Esconder a dica' : 'Mostrar a dica')),
      st.dica ? el('p', { class: 'nota', id: 'ac-des-dica-texto' }, d.dica) : null,
      el('h4', null, 'Critérios'),
      tabela(['Critério', 'Medido', 'Situação'], criterios),
      el('p', { class: 'nota' }, 'A avaliação roda o robô atual, sem tela, na pista do desafio e com as regras do desafio. A execução fica no histórico (aba Desempenho) e pode ser vista no Replay.'),
    ];
    if (res) {
      const r = res.rec.resultado, P = problemasDe(res.rec).filter(p => p.nivel !== 'info');
      corpo.push(el('h4', null, 'Última avaliação' + (res.aprovado ? ': atende todos os critérios' : ': não atende todos os critérios')),
        el('div', { class: 'kpis' }, kpi('Resultado', resultadoTexto(res.rec)), kpi('Tempo', fmt(r.tempo, 1) + ' s'), kpi('Pontos', r.pontos + (r.pontosMax ? ' de ' + r.pontosMax : '')), kpi('Falhas', String(r.falhas)), kpi('Colisões', String(r.colisoes || 0)), kpi('Vítimas', r.vitimas ? r.resgatadas + ' de ' + r.vitimas : '—')),
        res.erroPrograma ? el('p', { class: 'nota ruim' }, 'Erro no programa: ' + res.erroPrograma) : null,
        P.length ? el('ul', { class: 'diag' }, ...P.map(p => el('li', { class: p.t !== null && p.t !== undefined ? 'clic' : '', onclick: p.t !== null && p.t !== undefined ? () => TELAS.replay.abrirExecucao(res.rec.id, p.t) : null }, selo(p.nivel === 'erro' ? 'erro' : 'atenção', p.nivel), el('span', null, (p.t !== null && p.t !== undefined ? fmt(p.t, 1) + ' s · ' : '') + p.texto), p.dica ? el('small', null, p.dica) : null))) : null);
    }
    c.append(el('div', { class: 'duas-col' }, cartao('Desafios', [lista, el('p', { class: 'nota' }, 'Os limites de tempo valem para o robô padrão. Mude os critérios no Editor de desafios para criar os seus.')]),
      cartao(d.titulo + ' · ' + d.nivel, corpo, { dir: [selo('simulação', 'sim')] })));
  }

  /* ---------- exercícios de lógica ---------- */
  function guiaExercicios(c) {
    const ex = EXERCICIOS.find(x => x.id === st.exercicio);
    const atual = () => exs()[ex.id] !== undefined ? exs()[ex.id] : ex.modelo;
    const lista = el('ul', { class: 'lista-sel' }, ...EXERCICIOS.map(x => {
      const t = st.testes[x.id];
      const s = !t ? selo('não testado', 'info') : t.erro ? selo('erro', 'erro') : t.aprovado ? selo('passou', 'ok') : selo(t.resultados.filter(r => r.ok).length + ' de ' + t.resultados.length, 'aviso');
      return el('li', null, el('button', { id: 'ac-ex-' + x.id, 'aria-pressed': String(x.id === st.exercicio), onclick: () => { st.exercicio = x.id; render(); } },
        el('span', { class: 'linha-st' }, el('b', null, x.titulo), s), el('small', null, 'function ' + x.funcao + '(' + x.args + ')')));
    }));
    const area = el('div', { id: 'ac-ex-res' });
    const mostrar = () => {
      area.textContent = '';
      const t = st.testes[ex.id];
      if (!t) return area.append(el('p', { class: 'nota' }, 'Escreva a função e clique em "Executar testes". Cada teste chama a sua função com valores conhecidos e compara com o resultado esperado.'));
      if (t.erro) return area.append(el('p', { class: 'nota ruim' }, t.erro));
      area.append(el('p', { class: t.aprovado ? 'nota ok' : 'nota ruim' }, t.aprovado ? 'Todos os ' + t.resultados.length + ' testes passaram.' : t.resultados.filter(r => r.ok).length + ' de ' + t.resultados.length + ' testes passaram.'),
        tabela(['Chamada', 'Esperado', 'Obtido', 'Situação'], t.resultados.map(r => ({ c: [ex.funcao + '(' + r.args.map(jsv).join(', ') + ')', jsv(r.esperado), r.erro ? 'erro: ' + r.erro : jsv(r.obtido), selo(r.ok ? 'passou' : 'falhou', r.ok ? 'ok' : 'erro')] }))));
    };
    const ta = editorCodigo(atual(), v => { exs()[ex.id] = v; delete st.testes[ex.id]; salvarLocal(); }, 'ac-ex-codigo');
    const sol = el('div', { id: 'ac-ex-sol' });
    const mostrarSol = () => { sol.textContent = ''; if (st.solucao[ex.id]) sol.append(el('h4', null, 'Uma solução possível'), el('pre', { class: 'codigo-lei' }, ex.solucao), el('p', { class: 'nota' }, 'Há outras formas de resolver. Compare só depois de tentar.')); };
    const corpo = [el('p', null, ex.enunciado), ta,
      el('div', { class: 'linha-botoes' },
        el('button', { class: 'principal', id: 'ac-ex-testar', onclick: () => { st.testes[ex.id] = executarTestes(ta.value, ex); render(); } }, 'Executar testes'),
        el('button', { id: 'ac-ex-modelo', onclick: () => { delete exs()[ex.id]; delete st.testes[ex.id]; salvarLocal(); render(); } }, 'Restaurar modelo'),
        el('button', { id: 'ac-ex-solucao', onclick: () => { st.solucao[ex.id] = !st.solucao[ex.id]; mostrarSol(); } }, 'Mostrar ou esconder uma solução')),
      area, sol];
    c.append(el('div', { class: 'duas-col' }, cartao('Exercícios', [lista, el('p', { class: 'nota' }, 'São funções puras, sem robô, como as que você usa dentro do programa do robô. Os testes rodam no navegador.')]),
      cartao(ex.titulo, corpo)));
    mostrar(); mostrarSol();
  }

  /* ---------- teste de um código (JavaScript ou Python) no simulador ---------- */
  function rodarCodigo(tipo) {
    const codigo = ac()[tipo], nome = NOME_CURTO[tipo];
    if (!codigo.trim()) return avisar('O código ' + nome + ' está vazio.');
    if (tipo === 'py') {
      const e = verificarPython(codigo);
      if (e) return avisar((e.naoSuportado ? 'O simulador não executa isto: ' : 'Erro de sintaxe: ') + e.mensagem + (e.linha ? ' (linha ' + e.linha + ')' : '') + '.');
    }
    const b = $('#ac-' + tipo + '-rodar'); b.disabled = true; b.textContent = 'Rodando…';
    setTimeout(() => {
      try {
        const pista = pistaPorId(st.pistaTeste);
        const sim = new Sim(clonar(estado.robo), pista, { vars: [], funcs: [], main: [], [tipo]: codigo }, opcoesSim({ ruido: st.ruido, rand: semente(3) }));
        if (!sim.g.anda) { avisar('O robô não anda: coloque um motor de cada lado.'); }
        else {
          while (!sim.fim && !sim.falha && sim.t < sim.regras.tempoMax) { sim.step(0.005); if (sim.erroPrograma && !sim.falha) sim.falhar('erro no programa: ' + sim.erroPrograma); }
          const rec = criarRegistro(sim, { contexto: 'academia', rotulo: 'Teste do código ' + nome, programaNome: tipo === 'js' ? 'JavaScript do editor' : 'Python do editor' });
          Registro.adicionar(rec); TELAS.desempenho.avisarNovo();
          st.ultimo[tipo] = { rec, erro: sim.erroPrograma, logs: sim.logs.slice(-12), pista: pista.nome };
        }
      } catch (e) { avisar('Não foi possível rodar o código: ' + e.message); }
      render();
    }, 20);
  }

  /* o cartão "Testar no simulador", igual nas guias JavaScript e Python */
  function cartaoTeste(tipo) {
    const ativo = estado.fonteProg === tipo, nome = NOME_CURTO[tipo];
    const pistaSel = opcoes(NOMES_PISTA(), st.pistaTeste, v => { st.pistaTeste = v; }, 'ac-' + tipo + '-pista');
    const ruido = el('input', { type: 'checkbox', id: 'ac-' + tipo + '-ruido' }); ruido.checked = st.ruido; ruido.addEventListener('change', () => { st.ruido = ruido.checked; });
    const u = st.ultimo[tipo];
    const resultado = u ? [el('h4', null, 'Último teste · ' + u.pista),
      el('div', { class: 'kpis' }, kpi('Resultado', resultadoTexto(u.rec)), kpi('Tempo', fmt(u.rec.resultado.tempo, 1) + ' s'), kpi('Pontos', u.rec.resultado.pontos + (u.rec.resultado.pontosMax ? ' de ' + u.rec.resultado.pontosMax : '')), kpi('Voltas', String(u.rec.resultado.voltas || 0)), kpi('Erro de linha RMS', fmt(u.rec.metricas.erroRMS, 2) + ' cm')),
      u.erro ? el('p', { class: 'nota ruim', id: 'ac-' + tipo + '-erro' }, 'Erro no programa: ' + u.erro) : null,
      u.logs.length ? el('pre', { class: 'monitor-mini', id: 'ac-' + tipo + '-monitor' }, u.logs.join('\n')) : null,
      el('div', { class: 'linha-botoes' }, el('button', { id: 'ac-' + tipo + '-replay', onclick: () => TELAS.replay.abrirExecucao(u.rec.id) }, 'Abrir no Replay'))] : [];
    return cartao('Testar no simulador', [
      el('div', { class: 'campos-l' }, campoL('Pista do teste', pistaSel), el('label', { class: 'marca-caixa' }, ruido, ' Ruído nos sensores')),
      el('p', { class: 'nota' }, 'Física e regras seguem as configurações das abas Diagnóstico e Competição. O teste usa o robô montado na aba Montar.'),
      el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'ac-' + tipo + '-rodar', onclick: () => rodarCodigo(tipo) }, 'Rodar no simulador'),
        el('button', { id: 'ac-' + tipo + '-usar', onclick: () => { estado.fonteProg = tipo; salvarLocal(); avisar('Pista, Competição, Sensores e Diagnóstico agora usam este código ' + nome + '.'); render(); } }, 'Usar este código nas outras abas'),
        el('button', { id: 'ac-' + tipo + '-usar-blocos', disabled: ativo ? null : 'disabled', onclick: () => { estado.fonteProg = 'blocos'; salvarLocal(); avisar('As outras abas voltaram a usar os blocos.'); render(); } }, 'Voltar para os blocos')),
      el('p', { class: 'nota' }, 'Programa usado pelas outras abas agora: ' + fonteNome() + '.'),
      ...resultado], { dir: [selo('simulação', 'sim')] });
  }

  /* ---------- JavaScript ---------- */
  function guiaJS(c) {
    const modelo = el('select', { id: 'ac-js-modelo' }, ...MODELOS_JS.map(m => el('option', { value: m.id }, m.nome)));
    modelo.value = st.modeloJS;
    modelo.addEventListener('change', () => { st.modeloJS = modelo.value; const m = MODELOS_JS.find(x => x.id === modelo.value); if (m.pista) st.pistaTeste = m.pista; render(); });
    const m = MODELOS_JS.find(x => x.id === st.modeloJS);
    const analise = el('div', { id: 'ac-js-analise' });
    let relogio = 0;
    const ta = editorCodigo(ac().js, v => { ac().js = v; salvarLocal(); clearTimeout(relogio); relogio = setTimeout(atualizarAnalise, 300); }, 'ac-js-codigo');
    function atualizarAnalise() { analise.textContent = ''; analise.append(listaAvisos(Codigo.analisarJS(ac().js, estado.robo), n => irParaLinha(ta, n))); }
    c.append(el('div', { class: 'grade' },
      cartao('Editor de JavaScript', [
        el('div', { class: 'campos-l' }, campoL('Modelo', modelo, m.precisa ? 'Usa: ' + m.precisa + '.' : 'Não usa sensores de linha.')),
        el('div', { class: 'linha-botoes' },
          el('button', { id: 'ac-js-carregar', onclick: () => { st.desfazerJS = ac().js; ac().js = codigoDoModelo(m, estado.robo); salvarLocal(); render(); avisar('Modelo carregado. "Desfazer troca" recupera o código anterior.'); } }, 'Carregar modelo no editor'),
          el('button', { id: 'ac-js-desfazer', disabled: st.desfazerJS === null ? 'disabled' : null, onclick: () => { ac().js = st.desfazerJS; st.desfazerJS = null; salvarLocal(); render(); } }, 'Desfazer troca')),
        ta,
        el('details', { class: 'ref' }, el('summary', null, 'Comandos disponíveis (robo.*)'), tabela(['Comando', 'O que faz'], REFERENCIA_API.map(([a, b]) => ({ c: [el('code', null, a), b] })))),
        el('p', { class: 'nota' }, 'O programa precisa ter "async function principal(robo)". Todo laço precisa de "await robo.esperar(...)" ou de outro "await", senão o robô não anda e o simulador avisa.')]),
      cartao('Análise do código', [analise], { dir: [selo('análise estática', 'info')] }),
      cartaoTeste('js')));
    atualizarAnalise();
  }

  /* ---------- Python ---------- */
  function guiaPython(c) {
    const analise = el('div', { id: 'ac-py-analise' });
    let relogio = 0;
    const ta = editorCodigo(ac().py, v => { ac().py = v; salvarLocal(); clearTimeout(relogio); relogio = setTimeout(atualizar, 300); }, 'ac-py-codigo');
    function atualizar() { analise.textContent = ''; analise.append(listaAvisos(Codigo.analisarPython(ac().py, estado.robo), n => irParaLinha(ta, n))); }
    const nome = () => nomeArquivo() + (NO_CLAUDE ? '_programa.txt' : '_programa.py');
    const trocar = (texto, aviso) => { st.desfazerPY = ac().py; ac().py = texto; salvarLocal(); render(); avisar(aviso); };
    c.append(el('div', { class: 'grade' },
      cartao('Editor de Python (SPIKE 3)', [
        el('p', { class: 'nota', id: 'ac-py-aviso' }, selo('subconjunto', 'aviso'), ' O simulador executa o Python do SPIKE 3 com os módulos hub, motor, color_sensor, distance_sensor, device, motion_sensor, runloop, light_matrix e sound. Roda: ' + LIMITES_PY.roda + ' Não roda: ' + LIMITES_PY.naoRoda + ' ' + LIMITES_PY.diferencas + ' Passar no simulador não prova que funciona no hub: teste no robô de verdade.'),
        el('div', { class: 'linha-botoes' },
          el('button', { id: 'ac-py-gerar', onclick: () => trocar(gerarSpike(estado.robo, estado.programa), 'Código gerado a partir dos blocos e do robô atual.') }, 'Gerar a partir dos blocos'),
          el('button', { id: 'ac-py-modelo', onclick: () => trocar(modeloPython(estado.robo), 'Modelo carregado com as portas do robô atual.') }, 'Carregar um modelo simples'),
          el('button', { id: 'ac-py-desfazer', disabled: st.desfazerPY === null ? 'disabled' : null, onclick: () => { ac().py = st.desfazerPY; st.desfazerPY = null; salvarLocal(); render(); } }, 'Desfazer troca'),
          el('button', { id: 'ac-py-copiar', onclick: () => copiar(ac().py) }, 'Copiar'),
          el('button', { id: 'ac-py-baixar', onclick: () => baixar(nome(), ac().py) }, NO_CLAUDE ? 'Baixar (.txt)' : 'Baixar (.py)')),
        ta,
        el('details', { class: 'ref' }, el('summary', null, 'Comandos do SPIKE que o simulador entende'), tabela(['Comando', 'O que faz no simulador'], REFERENCIA_PY.map(([a, b]) => ({ c: [el('code', null, a), b] })))),
        el('p', { class: 'nota' }, 'As portas e os sensores conferem com o esquema da aba Eletrônica. Mude lá, gere de novo aqui. Um erro no programa aparece no monitor com o nome do erro do Python e a linha.')]),
      cartao('Análise do código', [analise], { dir: [selo('análise estática', 'info')] }),
      cartaoTeste('py')));
    atualizar();
  }

  /* ---------- blocos e algoritmos de navegação ---------- */
  function guiaBlocos(c) {
    const P = Codigo.analisarBlocos(estado.programa, estado.robo);
    const n = contarBlocos(estado.programa);
    const tab = tabela(['Algoritmo', 'Sensores', 'O que faz', 'Carregar'], ALGORITMOS.map(a => ({ c: [el('b', null, a.nome), a.sensores, a.texto,
      el('div', { class: 'linha-botoes' },
        a.blocos ? el('button', { id: 'ac-bl-' + a.id, onclick: () => { TELAS.blocos.carregarExemplo(a.blocos); estado.fonteProg = 'blocos'; salvarLocal(); render(); } }, 'Em blocos') : null,
        a.js ? el('button', { id: 'ac-js-' + a.id, onclick: () => { const m = MODELOS_JS.find(q => q.id === a.js); st.desfazerJS = ac().js; ac().js = codigoDoModelo(m, estado.robo); st.modeloJS = m.id; if (m.pista) st.pistaTeste = m.pista; salvarLocal(); st.guia = 'js'; render(); } }, 'Em JavaScript') : null)] })), { empilha: true });
    c.append(el('div', { class: 'grade' },
      cartao('Programa em blocos atual', [
        el('div', { class: 'kpis' }, kpi('Blocos', String(n)), kpi('Funções', String((estado.programa.funcs || []).length)), kpi('Variáveis', String((estado.programa.vars || []).length)), kpi('Usado pelas outras abas', estado.fonteProg === 'blocos' ? 'sim' : 'não')),
        listaAvisos(P),
        el('div', { class: 'linha-botoes' }, el('button', { class: 'principal', id: 'ac-bl-abrir', onclick: () => abrirAba('programar') }, 'Abrir o editor de blocos'), el('button', { id: 'ac-bl-usar', disabled: estado.fonteProg === 'blocos' ? 'disabled' : null, onclick: () => { estado.fonteProg = 'blocos'; salvarLocal(); render(); } }, 'Usar os blocos nas outras abas'))]),
      cartao('Algoritmos de navegação', [tab, el('p', { class: 'nota' }, 'Os exemplos em blocos substituem o programa atual da aba Programar; use "Desfazer" lá para voltar. Os modelos em JavaScript substituem o editor da guia JavaScript e guardam o código anterior em "Desfazer troca".')], { classe: 'larga' })));
  }

  /* ---------- tela ---------- */
  function render() {
    const R = raiz(), rol = R.scrollTop;
    R.textContent = '';
    const guias = el('div', { class: 'guias', role: 'tablist' }, ...GUIAS.map(([k, t]) => el('button', { role: 'tab', id: 'ac-guia-' + k, 'aria-selected': String(st.guia === k), onclick: () => { st.guia = k; render(); } }, t)));
    const corpo = el('div');
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Academia de programação', 'Desafios avaliados pelo simulador, exercícios de lógica com testes automáticos e editores de JavaScript, Python e blocos. Tudo roda no robô montado na aba Montar.'), guias, corpo));
    ({ desafios: guiaDesafios, exercicios: guiaExercicios, js: guiaJS, py: guiaPython, blocos: guiaBlocos })[st.guia](corpo);
    R.scrollTop = rol;
  }

  MODULOS.academia = {
    iniciar() { exs(); render(); },
    abrir() { render(); },
    atualizar(oque) { if (oque === 'robo' || oque === 'programa') render(); },
    projetoAberto() { st.resultado = {}; st.testes = {}; st.ultimo = { js: null, py: null }; st.desfazerJS = st.desfazerPY = null; render(); },
  };
  /* abre a guia do editor e, se vier uma linha, seleciona-a (usado pelo Analisador de código) */
  function abrirEm(fonte, linha) {
    if (fonte === 'blocos') return abrirAba('programar');
    st.guia = fonte === 'py' ? 'py' : 'js';
    abrirAba('academia');
    if (linha) { const t = $(st.guia === 'py' ? '#ac-py-codigo' : '#ac-js-codigo'); if (t) irParaLinha(t, linha); }
  }
  return { st, render, abrirEm };
})();

TELAS.academia = Academia;
