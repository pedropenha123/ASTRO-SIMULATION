/* ===== Utilidades dos analisadores de código. ===== */

const SEV = { erro: 0, aviso: 1, info: 2 };

export const ordenar = l => l.sort((a, b) => (SEV[a.nivel] - SEV[b.nivel]) || ((a.linha || 0) - (b.linha || 0)));

export const item = (nivel, texto, dica, extra) => Object.assign({ nivel, texto, dica: dica || '' }, extra || {});

/* tira comentários e textos entre aspas, mantendo as quebras de linha, para os verificadores não se enganarem */
export function limpar(cod, py) {
  let o = '', i = 0, n = cod.length;
  while (i < n) {
    const c = cod[i], d = cod[i + 1];
    if (!py && c === '/' && d === '/') { while (i < n && cod[i] !== '\n') i++; continue; }
    if (!py && c === '/' && d === '*') { i += 2; while (i < n && !(cod[i] === '*' && cod[i + 1] === '/')) { if (cod[i] === '\n') o += '\n'; i++; } i += 2; continue; }
    if (py && c === '#') { while (i < n && cod[i] !== '\n') i++; continue; }
    if (c === '"' || c === "'" || (!py && c === '`')) {
      const trip = py && cod.slice(i, i + 3) === c.repeat(3);
      const fim = trip ? c.repeat(3) : c;
      i += fim.length; o += c + c;
      while (i < n && !(cod.slice(i, i + fim.length) === fim)) { if (cod[i] === '\\') i++; else if (cod[i] === '\n') { if (!trip && c !== '`') break; o += '\n'; } i++; }
      i += fim.length; continue;
    }
    o += c; i++;
  }
  return o;
}

/* ( ) [ ] { } que abrem e não fecham, ou fecham sem abrir, com a linha */
export function balanco(limpo) {
  const pilha = [], par = { ')': '(', ']': '[', '}': '{' }, res = [];
  let linha = 1;
  for (const c of limpo) {
    if (c === '\n') linha++;
    else if ('([{'.includes(c)) pilha.push([c, linha]);
    else if (')]}'.includes(c)) {
      const t = pilha.pop();
      if (!t) res.push(item('erro', `"${c}" fecha algo que não foi aberto.`, 'Apague o símbolo ou abra o que falta antes dele.', { linha }));
      else if (t[0] !== par[c]) res.push(item('erro', `"${t[0]}" da linha ${t[1]} foi fechado com "${c}".`, 'Os pares ( ), [ ] e { } precisam casar.', { linha }));
    }
  }
  for (const [c, l] of pilha) res.push(item('erro', `"${c}" aberto e nunca fechado.`, 'Feche com o símbolo correspondente.', { linha: l }));
  return res;
}

/* corpo (texto entre chaves) que começa depois de uma posição */
export function corpoChaves(limpo, pos) {
  const a = limpo.indexOf('{', pos);
  if (a < 0) return null;
  let nivel = 0;
  for (let i = a; i < limpo.length; i++) {
    if (limpo[i] === '{') nivel++;
    else if (limpo[i] === '}' && --nivel === 0) return { ini: a, fim: i, texto: limpo.slice(a + 1, i) };
  }
  return null;
}

export const linhaDe = (limpo, pos) => limpo.slice(0, pos).split('\n').length;
