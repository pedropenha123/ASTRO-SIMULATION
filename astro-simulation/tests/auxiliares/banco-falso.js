/* Banco de dados falso para testar a sala sem o Claude: imita a capacidade `db` (documentos, coleções, where, onSnapshot) e a capacidade `user`.
   Vale em Node (require) e no navegador (<script>, com o armazém no localStorage, que as páginas do mesmo navegador compartilham).
   Imita as regras da sala: turma/ só o professor (nível admin) escreve; alunos/<id> só o próprio aluno (interact) escreve; só o professor lê todos os alunos. */
(function (raiz) {
  const NIVEL = { view: 1, interact: 2, admin: 3 };
  const erro = (code, message) => Object.assign(new Error(message), { code });
  const copia = o => JSON.parse(JSON.stringify(o));

  /* armazém: { ler() -> objeto caminho->dados, gravar(objeto), ouvir(f) -> chama f quando OUTRA página muda o armazém } */
  function armazemEmMemoria() {
    let dados = {}; const fs = new Set();
    return { ler: () => dados, gravar: o => { dados = o; }, ouvir: f => { fs.add(f); }, _avisar: () => fs.forEach(f => f()), _todos: fs };
  }
  function armazemLocalStorage(chave) {
    return { ler: () => { try { return JSON.parse(localStorage.getItem(chave) || '{}'); } catch (e) { return {}; } }, gravar: o => localStorage.setItem(chave, JSON.stringify(o)),
      ouvir: f => window.addEventListener('storage', e => { if (e.key === chave) f(); }) };
  }

  function criarBancoFalso(armazem, { nivel, uid, contagem }) {
    const nv = NIVEL[nivel], ouvintes = new Set();
    const pode = (caminho, acao) => {
      const [a, b] = caminho.split('/');
      if (a === 'turma') return acao === 'ler' || nv >= 3;
      if (a === 'alunos') return nv >= 3 || (b === uid && nv >= 2);
      return acao === 'ler' || nv >= 2;
    };
    const notificar = () => { if (armazem._todos) armazem._avisar(); ouvintes.forEach(f => f()); };
    if (armazem.ouvir && !armazem._todos) armazem.ouvir(() => ouvintes.forEach(f => f()));
    if (armazem._todos) armazem.ouvir(() => ouvintes.forEach(f => f()));
    const snap = (id, dados) => ({ id, exists: dados !== undefined, data: () => dados === undefined ? undefined : copia(dados), metadata: { fromCache: false, hasPendingWrites: false } });
    const ler = c => { const d = armazem.ler()[c]; return d !== undefined && pode(c, 'ler') ? d : undefined; };
    const escrever = (c, fn) => { if (!pode(c, 'escrever')) throw erro('invalid_argument', 'sem permissão em ' + c); const t = armazem.ler(); fn(t); armazem.gravar(t); contagem && contagem.escritas++; notificar(); };
    const assinar = (chave, calc, cb) => { let ultimo = null; const f = () => { const s = JSON.stringify(chave()); if (s === ultimo) return; ultimo = s; Promise.resolve().then(() => cb(calc())); }; ouvintes.add(f); f(); return () => ouvintes.delete(f); };

    function doc(caminho) {
      const id = caminho.split('/').pop();
      return {
        id, path: caminho,
        get: async () => snap(id, ler(caminho)),
        set: async dados => { escrever(caminho, t => { t[caminho] = copia(dados); }); },
        update: async dados => { if (ler(caminho) === undefined) throw erro('invalid_argument', 'documento não existe'); escrever(caminho, t => { t[caminho] = Object.assign({}, t[caminho], copia(dados)); }); },
        delete: async () => { escrever(caminho, t => { delete t[caminho]; }); },
        onSnapshot: ok => assinar(() => ler(caminho) || null, () => snap(id, ler(caminho)), ok),
        collection: nome => colecao(caminho + '/' + nome),
      };
    }
    function consulta(caminho, filtros) {
      const prof = caminho.split('/').length + 1;
      const calc = () => {
        const t = armazem.ler();
        const docs = Object.keys(t).filter(k => k.startsWith(caminho + '/') && k.split('/').length === prof && pode(k, 'ler') && filtros.every(([f, , v]) => t[k][f] === v)).sort().map(k => snap(k.split('/').pop(), t[k]));
        return { docs, size: docs.length, empty: !docs.length };
      };
      return { where: (f, op, v) => { if (op !== '==') throw new Error('só == no banco falso'); return consulta(caminho, filtros.concat([[f, op, v]])); },
        get: async () => calc(), onSnapshot: ok => assinar(() => calc().docs.map(d => [d.id, d.data()]), calc, ok) };
    }
    function colecao(caminho) { return Object.assign(consulta(caminho, []), { path: caminho, doc: id => doc(caminho + '/' + id) }); }
    return { db: { doc, collection: colecao }, user: { id: async () => uid || null, isOwner: async () => nivel === 'admin' } };
  }
  raiz.BancoFalso = { criarBancoFalso, armazemEmMemoria, armazemLocalStorage };
})(typeof globalThis !== 'undefined' ? globalThis : window);
