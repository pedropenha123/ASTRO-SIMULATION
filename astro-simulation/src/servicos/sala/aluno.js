/* ===== Sala do aluno (sem tela): entra pelo código, recebe o desafio, confere a vistoria e entrega. ===== */
import { normalizarPin, pinValido } from '../../dominio/sala/pin.js';
import { lerCodigo } from './codigo.js';
import { montarEntrega } from './entrega.js';
import { ErroSala } from './transporte-online.js';
import { vistoriar } from './vistoria.js';

const CHAVE = 'astro-simulation-sala-aluno-v1';

export class SalaAluno {
  /* lerDossie(declaracoes) -> { robo, programa, fonteProg, academia, testes, declaracoes }
     aplicar(desafio) -> guarda o que será trocado (pista, regras, física) e devolve para restaurar depois
     restaurar(anterior) -> desfaz o aplicar */
  constructor({ transporte, armazenar, agora = Date.now, deslocamento = 0, aoMudar = () => {}, lerDossie, aplicar, restaurar }) {
    Object.assign(this, { transporte, armazenar, agora, deslocamento, aoMudar, lerDossie, aplicar, restaurar });
    this.s = null; this.parar = null; this.erro = ''; this.enviando = false; this.autoTentada = false;
  }

  get ativo() { const s = this.s; return !!s && !s.encerrada && !!s.iniciouEm && !!s.desafio; }
  get naSala() { return !!this.s; }
  hora() { return this.agora() + this.deslocamento; }

  salvar() { if (this.s) this.armazenar.gravar(CHAVE, this.s); else this.armazenar.apagar(CHAVE); }
  mudou() { this.salvar(); this.aoMudar(); }

  /* depois de recarregar a página */
  retomar() {
    const g = this.armazenar.ler(CHAVE);
    if (!g || !g.pin || !g.nome) return false;
    this.s = g;
    if (g.modo === 'online' && this.transporte && this.transporte.aoVivo) this.escutar();
    this.aoMudar();
    return true;
  }

  escutar() {
    if (this.parar) this.parar();
    this.parar = this.transporte.ouvirSala(this.s.pin, sala => this.aoReceberSala(sala), e => { this.erro = e.message; this.aoMudar(); });
  }

  aoReceberSala(sala) {
    const s = this.s;
    if (!s) return;
    if (!sala) { s.encerrada = true; s.motivo = 'O professor fechou a sala.'; return this.mudou(); }
    s.titulo = sala.titulo; s.desafio = sala.desafio; s.estadoSala = sala.estado; s.fimPrevisto = sala.fimPrevisto || null;
    if (sala.estado === 'andamento' && !s.iniciouEm) {
      s.iniciouEm = sala.iniciadoEm;
      s.anterior = this.aplicar(sala.desafio);
      this.transporte.atualizarAluno(s.alunoId, { situacao: 'fazendo', atualizadoEm: this.agora() }).catch(e => { this.erro = e.message; });
    }
    if (sala.estado === 'encerrada') { s.encerrada = true; s.motivo = 'O professor encerrou o desafio.'; }
    this.mudou();
  }

  /* sala ao vivo */
  async entrarOnline(pinTexto, nomeTexto) {
    if (!this.transporte || !this.transporte.aoVivo) throw new ErroSala('sem_online', 'A sala ao vivo só funciona no link do Astro Simulation, com a conta do Claude. Peça ao professor o código do desafio.');
    const pin = normalizarPin(pinTexto), nome = String(nomeTexto || '').trim().slice(0, 40);
    if (!pinValido(pin)) throw new ErroSala('pin', 'O código da sala tem 6 números.');
    if (!nome) throw new ErroSala('nome', 'Escreva seu nome ou o nome da equipe.');
    const id = await this.transporte.identidade();
    if (!id) throw new ErroSala('sem_identidade', 'Entre na sua conta do Claude para usar a sala ao vivo. Sem conta, peça ao professor o código do desafio e use o modo por arquivo.');
    const sala = await this.transporte.lerSala(pin);
    if (!sala) throw new ErroSala('sem_sala', 'Não encontrei a sala ' + pin + '. Confira o código.');
    if (sala.estado === 'encerrada') throw new ErroSala('encerrada', 'Essa sala já foi encerrada.');
    await this.transporte.entrar(id, { pin, nome, entrouEm: this.agora(), situacao: 'espera', atualizadoEm: this.agora() });
    this.s = { modo: 'online', pin, nome, alunoId: id, titulo: sala.titulo, desafio: sala.desafio, estadoSala: sala.estado, fimPrevisto: sala.fimPrevisto || null, iniciouEm: null, declaracoes: {}, entrega: null, encerrada: false };
    this.escutar();
    this.aoReceberSala(sala);
  }

  /* sala por arquivo: o texto do código (ou do arquivo .astro-sala) traz o desafio inteiro */
  async entrarPorCodigo(texto, nomeTexto) {
    const nome = String(nomeTexto || '').trim().slice(0, 40);
    if (!nome) throw new ErroSala('nome', 'Escreva seu nome ou o nome da equipe.');
    const r = await lerCodigo(texto);
    if (r.erro) throw new ErroSala('codigo', r.erro);
    this.s = { modo: 'arquivo', pin: r.pin, nome, alunoId: null, titulo: r.desafio.titulo, desafio: r.desafio, estadoSala: 'arquivo', fimPrevisto: null, iniciouEm: null, declaracoes: {}, entrega: null, encerrada: false };
    this.mudou();
  }

  /* modo por arquivo: o aluno começa o próprio prazo */
  comecar() {
    const s = this.s;
    if (!s || s.modo !== 'arquivo' || s.iniciouEm) return;
    s.iniciouEm = this.agora(); s.fimPrevisto = s.iniciouEm + s.desafio.prazoMin * 60000;
    s.anterior = this.aplicar(s.desafio);
    this.mudou();
  }

  declarar(id, valor) { if (this.s) { this.s.declaracoes[id] = !!valor; this.mudou(); } }

  dossie() { return this.lerDossie(this.s.declaracoes); }
  vistoria() { return vistoriar(this.dossie(), this.s.desafio); }

  restanteMs() { return this.s && this.s.fimPrevisto && this.s.iniciouEm ? Math.max(0, this.s.fimPrevisto - this.hora()) : null; }

  /* Entrega o trabalho. Sem `forcar`, com item obrigatório faltando devolve { status: 'pendencias' } (ou 'bloqueado') para a tela mostrar o aviso. */
  async entregar({ forcar = false, automatica = false } = {}) {
    const s = this.s;
    if (!this.ativo) throw new ErroSala('inativa', 'O desafio não está em andamento.');
    const vistoria = this.vistoria();
    const bloqueia = s.desafio.vistoria.modo === 'bloquear';
    if (!vistoria.aprovado && !automatica && (bloqueia || !forcar)) return { status: bloqueia ? 'bloqueado' : 'pendencias', vistoria };
    const agora = this.hora();
    const entrega = montarEntrega({ pin: s.pin, desafio: s.desafio, aluno: s.nome, dossie: this.dossie(), vistoria, iniciouEm: s.iniciouEm, quando: agora, automatica });
    this.enviando = true; this.aoMudar();
    try {
      if (s.modo === 'online') {
        await this.transporte.enviarEntrega(s.alunoId, s.pin, entrega);
        await this.transporte.atualizarAluno(s.alunoId, { situacao: 'entregue', entregueEm: agora, selo: entrega.selo, pendencias: vistoria.faltamObrigatorios, atualizadoEm: agora });
        s.entrega = { quando: agora, selo: entrega.selo, automatica, pendencias: vistoria.faltamObrigatorios };
      } else s.entrega = { quando: agora, selo: entrega.selo, automatica, pendencias: vistoria.faltamObrigatorios, texto: JSON.stringify(entrega) };
    } finally { this.enviando = false; }
    this.mudou();
    return { status: 'entregue', vistoria, entrega };
  }

  /* chamado a cada segundo pela tela: no fim do prazo entrega o que há, uma única vez */
  async tick() {
    const r = this.restanteMs();
    if (r === 0 && this.ativo && !this.s.entrega && !this.autoTentada && !this.enviando) {
      this.autoTentada = true;
      try { await this.entregar({ automatica: true }); } catch (e) { this.erro = e.message; this.aoMudar(); }
    }
    return r;
  }

  sair() {
    if (this.parar) { this.parar(); this.parar = null; }
    if (this.s && this.s.anterior) this.restaurar(this.s.anterior);
    this.s = null; this.erro = ''; this.autoTentada = false; this.salvar(); this.aoMudar();
  }
}
