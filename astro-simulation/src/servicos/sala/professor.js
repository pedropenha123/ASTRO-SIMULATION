/* ===== Sala do professor (sem tela): abre a sala, inicia e encerra o desafio e recebe as entregas. ===== */
import { normalizarDesafio } from '../../dominio/sala/desafio.js';
import { novoPin } from '../../dominio/sala/pin.js';
import { gerarCodigo } from './codigo.js';
import { dossieDaEntrega, lerEntrega } from './entrega.js';
import { ErroSala } from './transporte-online.js';
import { vistoriar } from './vistoria.js';

const CHAVE = 'astro-simulation-sala-professor-v1';

export class SalaProfessor {
  constructor({ transporte, armazenar, agora = Date.now, aoMudar = () => {}, sorteio }) {
    Object.assign(this, { transporte, armazenar, agora, aoMudar, sorteio });
    this.sala = null; this.linhas = []; this.entregas = new Map(); this.erro = ''; this.parar = [];
  }

  salvar() {
    if (!this.sala) return this.armazenar.apagar(CHAVE);
    this.armazenar.gravar(CHAVE, { modo: this.transporte.nome, sala: this.sala, entregas: this.transporte.aoVivo ? [] : this.transporte.todas() });
  }

  /* abre uma sala nova. Devolve a sala ou lança ErroSala */
  async abrir(desafioBruto) {
    const r = normalizarDesafio(desafioBruto);
    if (r.erro) throw new ErroSala('desafio', r.erro);
    let pin = null;
    for (let i = 0; i < 8 && !pin; i++) {
      const candidato = novoPin(this.sorteio);
      const existente = this.transporte.aoVivo ? await this.transporte.lerSala(candidato) : null;
      if (!existente || existente.estado === 'encerrada') pin = candidato;
    }
    if (!pin) throw new ErroSala('pin', 'Não consegui um código livre. Tente de novo.');
    const sala = { v: 1, pin, titulo: r.desafio.titulo, estado: this.transporte.aoVivo ? 'espera' : 'arquivo', desafio: r.desafio, criadaEm: new Date(this.agora()).toISOString(), iniciadoEm: null, fimPrevisto: null, encerradoEm: null };
    await this.transporte.abrirSala(sala);
    this.sala = sala; this.entregas.clear(); this.linhas = [];
    if (!this.transporte.aoVivo) this.transporte.carregar([]);
    this.salvar(); this.escutar(); this.aoMudar();
    return sala;
  }

  /* depois de recarregar a página: volta para a sala que estava aberta */
  async retomar() {
    const g = this.armazenar.ler(CHAVE);
    if (!g || !g.sala || g.modo !== this.transporte.nome) return false;
    if (this.transporte.aoVivo) {
      const viva = await this.transporte.lerSala(g.sala.pin);
      if (!viva) { this.armazenar.apagar(CHAVE); return false; }
      this.sala = viva;
    } else { this.sala = g.sala; this.transporte.carregar(g.entregas); }
    this.escutar(); this.aoMudar();
    return true;
  }

  escutar() {
    this.parar.forEach(f => f()); this.parar = [];
    const falha = e => { this.erro = e.message; this.aoMudar(); };
    this.parar.push(this.transporte.ouvirAlunos(this.sala.pin, linhas => { this.linhas = linhas; this.erro = ''; this.buscarEntregas(); this.aoMudar(); }, falha));
    if (this.transporte.aoVivo) this.parar.push(this.transporte.ouvirSala(this.sala.pin, s => { if (s) { this.sala = s; this.salvar(); this.aoMudar(); } }, falha));
  }

  async buscarEntregas() {
    for (const l of this.linhas) {
      if (l.situacao !== 'entregue') continue;
      const marca = String(l.entregueEm || '') + '|' + (l.selo || '');
      const atual = this.entregas.get(l.id);
      if (atual && atual.marca === marca) continue;
      this.entregas.set(l.id, { marca, carregando: true });
      try {
        const bruta = await this.transporte.lerEntrega(l.id, this.sala.pin), lida = lerEntrega(bruta);
        if (lida.erro) throw new Error(lida.erro);
        this.entregas.set(l.id, { marca, entrega: lida.entrega, selado: lida.selado, vistoria: vistoriar(dossieDaEntrega(lida.entrega), this.sala.desafio) });
      } catch (e) { this.entregas.set(l.id, { marca, invalida: (e && e.message) || 'Entrega ilegível.' }); }
      this.aoMudar();
    }
  }

  async iniciar() {
    if (!this.transporte.aoVivo) throw new ErroSala('modo', 'No modo por arquivo cada aluno começa o próprio prazo.');
    const t = this.agora(), prazo = this.sala.desafio.prazoMin * 60000;
    await this.transporte.atualizarSala(this.sala.pin, { estado: 'andamento', iniciadoEm: t, fimPrevisto: t + prazo });
  }

  async encerrar() {
    if (!this.transporte.aoVivo) return;
    await this.transporte.atualizarSala(this.sala.pin, { estado: 'encerrada', encerradoEm: this.agora() });
  }

  /* sai da tela da sala; no modo ao vivo os dados ficam no banco */
  fechar() { this.parar.forEach(f => f()); this.parar = []; this.sala = null; this.linhas = []; this.entregas.clear(); this.erro = ''; this.salvar(); this.aoMudar(); }

  /* modo por arquivo: lê o texto de um arquivo de entrega */
  importarEntrega(texto) {
    let o;
    try { o = JSON.parse(texto); } catch (e) { return { erro: 'O arquivo não é uma entrega do Astro Simulation.' }; }
    const lida = lerEntrega(o);
    if (lida.erro) return { erro: lida.erro };
    if (lida.entrega.pin !== this.sala.pin) return { erro: 'Essa entrega é de outra sala (código ' + lida.entrega.pin + ').' };
    const r = this.transporte.importar(lida.entrega);
    this.salvar();
    return { aluno: lida.entrega.aluno, substituiu: r.substituiu, ignorada: r.ignorada, selado: lida.selado };
  }

  removerEntrega(id) { if (!this.transporte.aoVivo) { this.transporte.remover(id); this.entregas.delete(id); this.salvar(); } }

  codigo() { return gerarCodigo(this.sala); }

  restanteMs(deslocamento = 0) { return this.sala && this.sala.fimPrevisto ? Math.max(0, this.sala.fimPrevisto - (this.agora() + deslocamento)) : null; }

  /* uma linha por aluno, em ordem alfabética (não há classificação) */
  tabela() {
    const prazoS = this.sala ? this.sala.desafio.prazoMin * 60 : 0;
    return this.linhas.map(l => {
      const d = this.entregas.get(l.id) || {}, e = d.entrega;
      return { id: l.id, nome: l.nome, situacao: l.situacao, entregueEm: l.entregueEm || (e ? Date.parse(e.entregueEm) : null), carregando: !!d.carregando, invalida: d.invalida || '',
        vistoria: d.vistoria || null, melhorPontos: d.vistoria ? d.vistoria.melhorPontos : null, testes: d.vistoria ? d.vistoria.testesAtuais : null,
        tempoGastoS: e ? e.tempoGastoS : null, noPrazo: e && e.tempoGastoS !== null ? e.tempoGastoS <= prazoS + 5 : null, automatica: e ? !!e.automatica : false, selado: d.selado !== undefined ? d.selado : null };
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  csv() {
    const cel = x => { const s = String(x === undefined || x === null ? '' : x); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const cab = ['aluno', 'situacao', 'entregue_em', 'no_prazo', 'tempo_gasto_s', 'vistoria_aprovada', 'faltam_obrigatorios', 'faltam_recomendados', 'melhor_teste_pontos_simulado', 'testes_atuais'];
    const lin = this.tabela().map(l => [l.nome, l.situacao, l.entregueEm ? new Date(l.entregueEm).toISOString() : '', l.noPrazo === null ? '' : l.noPrazo ? 'sim' : 'nao', l.tempoGastoS === null ? '' : l.tempoGastoS,
      l.vistoria ? (l.vistoria.aprovado ? 'sim' : 'nao') : '', l.vistoria ? l.vistoria.faltamObrigatorios : '', l.vistoria ? l.vistoria.faltamRecomendados : '', l.melhorPontos === null ? '' : l.melhorPontos, l.testes === null ? '' : l.testes]);
    return [cab, ...lin].map(r => r.map(cel).join(',')).join('\n');
  }
}
