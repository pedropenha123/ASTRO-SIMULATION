// Análise de escopo de arquivos JavaScript (acorn): quais nomes de topo cada arquivo declara e quais nomes livres usa.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const acorn = require('/opt/npm-tools/node_modules/acorn');

export function analisarArquivo(codigo, opc = {}) {
  const ast = acorn.parse(codigo, { ecmaVersion: 'latest', sourceType: opc.modulo ? 'module' : 'script', locations: true, ranges: true });
  const topo = new Map();          // nome -> {tipo, no, ini, fim}
  const addPadrao = (p, tipo, no, saida) => {
    if (!p) return;
    if (p.type === 'Identifier') saida.set(p.name, { tipo, no });
    else if (p.type === 'ObjectPattern') p.properties.forEach(q => addPadrao(q.type === 'RestElement' ? q.argument : q.value, tipo, no, saida));
    else if (p.type === 'ArrayPattern') p.elements.forEach(q => addPadrao(q, tipo, no, saida));
    else if (p.type === 'AssignmentPattern') addPadrao(p.left, tipo, no, saida);
    else if (p.type === 'RestElement') addPadrao(p.argument, tipo, no, saida);
  };
  const desembrulha = no => (no.type === 'ExportNamedDeclaration' || no.type === 'ExportDefaultDeclaration') && no.declaration ? no.declaration : no;
  for (const no0 of ast.body) {
    const no = desembrulha(no0);
    if (no0.type === 'ImportDeclaration') { no0.specifiers.forEach(sp => topo.set(sp.local.name, { tipo: 'import', no: no0 })); continue; }
    if (no.type === 'FunctionDeclaration') topo.set(no.id.name, { tipo: no.async ? 'async function' : 'function', no });
    else if (no.type === 'ClassDeclaration') topo.set(no.id.name, { tipo: 'class', no });
    else if (no.type === 'VariableDeclaration') no.declarations.forEach(d => addPadrao(d.id, no.kind, no, topo));
  }
  // declarações locais de cada função (achatadas) para não confundir variáveis locais com nomes de topo
  const livres = new Map();   // nome -> primeira linha
  const declarados = no => {
    const s = new Set();
    const col = (n, ehFuncao) => {
      if (!n || typeof n.type !== 'string') return;
      switch (n.type) {
        case 'FunctionDeclaration': if (n.id) s.add(n.id.name); return;                       // não entra
        case 'FunctionExpression': case 'ArrowFunctionExpression': return;
        case 'ClassDeclaration': if (n.id) s.add(n.id.name); return;
        case 'VariableDeclaration': n.declarations.forEach(d => { const m = new Map(); addPadrao(d.id, n.kind, n, m); m.forEach((_, k) => s.add(k)); col(d.init); }); return;
        case 'CatchClause': if (n.param) { const m = new Map(); addPadrao(n.param, 'let', n, m); m.forEach((_, k) => s.add(k)); } col(n.body); return;
      }
      for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && col(x)); else if (v && typeof v.type === 'string') col(v); }
    };
    col(no.body && no.body.type ? no.body : { type: 'BlockStatement', body: [] });
    // parâmetros
    (no.params || []).forEach(p => { const m = new Map(); addPadrao(p, 'param', no, m); m.forEach((_, k) => s.add(k)); });
    if (no.type === 'FunctionExpression' && no.id) s.add(no.id.name);
    return s;
  };
  const visita = (n, pilha, pai, chave) => {
    if (!n || typeof n.type !== 'string') return;
    switch (n.type) {
      case 'Identifier': {
        if (pai) {
          if ((pai.type === 'MemberExpression' && chave === 'property' && !pai.computed)) return;
          if ((pai.type === 'Property' || pai.type === 'MethodDefinition' || pai.type === 'PropertyDefinition') && chave === 'key' && !pai.computed) return;
          if ((pai.type === 'LabeledStatement' || pai.type === 'BreakStatement' || pai.type === 'ContinueStatement') && chave === 'label') return;
        }
        if (!pilha.some(s => s.has(n.name)) && !livres.has(n.name)) livres.set(n.name, n.loc.start.line);
        return;
      }
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        const loc = declarados(n);
        if (n.type === 'FunctionDeclaration' && n.id) { /* nome declarado no escopo de fora */ }
        const np = pilha.concat([loc]);
        (n.params || []).forEach(p => visitaPadrao(p, np, n, 'param'));
        visita(n.body, np, n, 'body');
        return;
      }
      case 'ClassDeclaration': case 'ClassExpression': {
        if (n.superClass) visita(n.superClass, pilha, n, 'superClass');
        visita(n.body, pilha, n, 'body'); return;
      }
      case 'ImportDeclaration': return;
      case 'ExportSpecifier': visita(n.local, pilha, n, 'local'); return;
      case 'VariableDeclarator': visitaPadrao(n.id, pilha, n, 'id'); visita(n.init, pilha, n, 'init'); return;
      case 'CatchClause': visita(n.body, pilha, n, 'body'); return;
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': {
        const decl = n.type === 'ForStatement' ? n.init : n.left, s = new Set();
        if (decl && decl.type === 'VariableDeclaration') decl.declarations.forEach(d => { const m = new Map(); addPadrao(d.id, decl.kind, decl, m); m.forEach((_, k) => s.add(k)); });
        const np = pilha.concat([s]);
        for (const k of ['init', 'test', 'update', 'left', 'right', 'body']) if (n[k]) visita(n[k], np, n, k);
        return;
      }
      case 'BlockStatement': case 'Program': {
        // let/const/class/function do bloco
        const s = new Set();
        n.body.forEach(x0 => { const x = (x0.type === 'ExportNamedDeclaration' && x0.declaration) ? x0.declaration : x0;
          if (x0.type === 'ImportDeclaration') x0.specifiers.forEach(sp => s.add(sp.local.name));
          if (x.type === 'FunctionDeclaration' || x.type === 'ClassDeclaration') s.add(x.id.name); else if (x.type === 'VariableDeclaration' && x.kind !== 'var') x.declarations.forEach(d => { const m = new Map(); addPadrao(d.id, x.kind, x, m); m.forEach((_, k) => s.add(k)); }); });
        n.body.forEach(x => visita(x, pilha.concat([s]), n, 'body')); return;
      }
    }
    for (const k in n) { if (k === 'loc' || k === 'range') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && visita(x, pilha, n, k)); else if (v && typeof v.type === 'string') visita(v, pilha, n, k); }
  };
  const visitaPadrao = (p, pilha, pai, chave) => {         // só os valores padrão e chaves computadas contam como referência
    if (!p) return;
    if (p.type === 'Identifier') return;
    if (p.type === 'AssignmentPattern') { visitaPadrao(p.left, pilha, p, 'left'); visita(p.right, pilha, p, 'right'); }
    else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.type === 'RestElement') visitaPadrao(q.argument, pilha, q, 'argument'); else { if (q.computed) visita(q.key, pilha, q, 'key'); visitaPadrao(q.value, pilha, q, 'value'); } });
    else if (p.type === 'ArrayPattern') p.elements.forEach(q => visitaPadrao(q, pilha, p, 'elements'));
    else if (p.type === 'RestElement') visitaPadrao(p.argument, pilha, p, 'argument');
    else visita(p, pilha, pai, chave);
  };
  visita(ast, [], null, null);
  return { ast, topo, livres };
}
