/* ===== Armazenamento das execuções no navegador. ===== */

const REG_CHAVE = 'oficina-obr-registro-v1';

export const Registro = {
  lista: [], carregado: false,
  _ls() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } },
  carregar() {
    if (this.carregado) return this.lista;
    this.carregado = true;
    const ls = this._ls();
    try { const s = ls && ls.getItem(REG_CHAVE); if (s) this.lista = JSON.parse(s).filter(r => r && r.id && r.resultado); } catch (e) { this.lista = []; }
    return this.lista;
  },
  _armazenavel(rec, comTraco) {
    const o = Object.assign({}, rec);
    if (!comTraco) { o.amostras = []; o.semTracoGuardado = !!rec.amostras.length || rec.semTracoGuardado; }
    else if (rec.amostras.length > 1500) o.amostras = rec.amostras.filter((_, i) => i % 2 === 0 || i === rec.amostras.length - 1);
    return o;
  },
  salvar() {
    const ls = this._ls();
    if (!ls) return true;
    let comTraco = 6;
    for (let tent = 0; tent < 60; tent++) {
      const n = this.lista.length;
      const dados = this.lista.map((r, i) => this._armazenavel(r, i >= n - comTraco));
      try { ls.setItem(REG_CHAVE, JSON.stringify(dados)); return true; }
      catch (e) { if (comTraco > 0) comTraco--; else if (this.lista.length > 1) this.lista.shift(); else return false; }
    }
    return false;
  },
  adicionar(rec) { this.carregar(); this.lista.push(rec); if (this.lista.length > 60) this.lista.shift(); this.salvar(); return rec; },
  obter(id) { return this.carregar().find(r => r.id === id) || null; },
  remover(id) { this.carregar(); this.lista = this.lista.filter(r => r.id !== id); this.salvar(); },
  limpar() { this.lista = []; this.carregado = true; this.salvar(); },
  paraJSON() { return JSON.stringify({ formato: 'oficina-obr-registro', versao: 1, execucoes: this.carregar().map(r => this._armazenavel(r, true)) }, null, 1); },
  paraCSV(lista) {
    const cab = ['data', 'origem', 'contexto', 'rotulo', 'robo', 'pista', 'programa', 'fisica', 'ruido', 'fim', 'falha', 'pontos', 'pontos_max', 'tempo_s', 'falhas', 'colisoes', 'reposicoes', 'vel_media_cm_s', 'erro_linha_rms_cm', 'pct_fora_da_linha'];
    const lin = (lista || this.carregar()).map(r => [r.quando, r.origem, r.contexto, r.rotulo, r.robo && r.robo.nome, r.pista && r.pista.nome, r.programa && r.programa.tipo,
      r.fisica && r.fisica.modo, r.ruido ? 'sim' : 'nao', r.resultado.fim || '', r.resultado.falha || '', r.resultado.pontos, r.resultado.pontosMax || '', r.resultado.tempo, r.resultado.falhas,
      r.resultado.colisoes || 0, r.resultado.reposicoes || 0, r.metricas && r.metricas.velMedia != null ? r.metricas.velMedia : '', r.metricas && r.metricas.erroRMS != null ? r.metricas.erroRMS : '',
      r.metricas && r.metricas.pctForaLinha != null ? r.metricas.pctForaLinha : '']);
    const cel = x => { const s = String(x === undefined || x === null ? '' : x); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return [cab, ...lin].map(l => l.map(cel).join(',')).join('\n');
  },
  /* resultados de provas feitas no robô de verdade: colunas data, prova, tempo_s, pontos, falhas, observacao */
  importarReais(texto) {
    const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (linhas.length < 2) throw new Error('O arquivo precisa de um cabeçalho e pelo menos uma linha.');
    const sep = linhas[0].includes(';') ? ';' : ',';
    const cab = linhas[0].split(sep).map(c => c.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    const col = nome => cab.indexOf(nome);
    if (col('pontos') < 0 || col('tempo_s') < 0) throw new Error('Faltam as colunas "pontos" e "tempo_s".');
    const n = x => Number(String(x || '').replace(',', '.')) || 0;
    const novos = linhas.slice(1).map(l => {
      const c = l.split(sep).map(x => x.trim().replace(/^"|"$/g, ''));
      const quando = col('data') >= 0 && c[col('data')] && !isNaN(Date.parse(c[col('data')])) ? new Date(c[col('data')]).toISOString() : new Date().toISOString();
      return { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), quando, origem: 'real', contexto: 'real', rotulo: (col('prova') >= 0 ? c[col('prova')] : '') || 'Prova real',
        nota: col('observacao') >= 0 ? c[col('observacao')] : '', robo: { nome: 'Robô real' }, pista: { nome: (col('prova') >= 0 ? c[col('prova')] : '') || 'Prova real' }, programa: { tipo: 'real', nome: 'Programa no robô' },
        resultado: { fim: null, falha: null, pontos: n(c[col('pontos')]), pontosMax: 0, tempo: n(c[col('tempo_s')]), falhas: col('falhas') >= 0 ? n(c[col('falhas')]) : 0 },
        canais: [], amostras: [], eventos: [], metricas: { tempo: n(c[col('tempo_s')]), pontos: n(c[col('pontos')]), semTraco: true } };
    });
    this.carregar(); this.lista.push(...novos); this.salvar();
    return novos.length;
  },
};
