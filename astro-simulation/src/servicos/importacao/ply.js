/* ===== Leitor de PLY (texto e binário): vértices com cor opcional e faces. ===== */

const TIPOS = { char: ['Int8', 1], int8: ['Int8', 1], uchar: ['Uint8', 1], uint8: ['Uint8', 1], short: ['Int16', 2], int16: ['Int16', 2], ushort: ['Uint16', 2], uint16: ['Uint16', 2],
  int: ['Int32', 4], int32: ['Int32', 4], uint: ['Uint32', 4], uint32: ['Uint32', 4], float: ['Float32', 4], float32: ['Float32', 4], double: ['Float64', 8], float64: ['Float64', 8] };

function cabecalho(bytes) {
  const fim = 'end_header';
  let k = -1;
  const lim = Math.min(bytes.length - fim.length, 20000);
  for (let i = 0; i < lim; i++) {
    if (bytes[i] === 101 && String.fromCharCode(...bytes.subarray(i, i + fim.length)) === fim) { k = i; break; }
  }
  if (k < 0) throw new Error('Arquivo PLY inválido: sem "end_header".');
  let corpo = k + fim.length;
  if (bytes[corpo] === 13) corpo++;
  if (bytes[corpo] === 10) corpo++;
  const linhas = new TextDecoder().decode(bytes.subarray(0, k)).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (linhas[0] !== 'ply') throw new Error('Arquivo PLY inválido: não começa com "ply".');
  let formato = null; const elementos = [];
  for (const l of linhas.slice(1)) {
    const p = l.split(/\s+/);
    if (p[0] === 'format') formato = p[1];
    else if (p[0] === 'element') elementos.push({ nome: p[1], n: +p[2], props: [] });
    else if (p[0] === 'property' && elementos.length) {
      const e = elementos[elementos.length - 1];
      if (p[1] === 'list') e.props.push({ lista: true, cont: p[2], tipo: p[3], nome: p[4] });
      else e.props.push({ tipo: p[1], nome: p[2] });
    }
  }
  if (!['ascii', 'binary_little_endian', 'binary_big_endian'].includes(formato)) throw new Error('Formato de PLY não reconhecido: ' + formato);
  return { formato, elementos, corpo };
}

export function lerPLY(bytes) {
  const { formato, elementos, corpo } = cabecalho(bytes);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const le = formato !== 'binary_big_endian';
  let pos = corpo, tokens = null, tk = 0;
  if (formato === 'ascii') tokens = new TextDecoder().decode(bytes.subarray(corpo)).split(/\s+/).filter(Boolean);
  const ler = tipo => {
    if (tokens) return +tokens[tk++];
    const [nome, tam] = TIPOS[tipo] || (() => { throw new Error('Tipo de dado de PLY desconhecido: ' + tipo); })();
    const x = dv['get' + nome](pos, le); pos += tam; return x;
  };
  let v = null, cor = null, idx = [];
  for (const e of elementos) {
    if (e.nome === 'vertex') {
      const nomes = e.props.map(p => p.nome);
      const ix = nomes.indexOf('x'), iy = nomes.indexOf('y'), iz = nomes.indexOf('z');
      if (ix < 0 || iy < 0 || iz < 0) throw new Error('PLY sem coordenadas x, y e z.');
      const ic = ['red', 'green', 'blue'].map(n => nomes.indexOf(n));
      const temCor = ic.every(k => k >= 0);
      v = new Float32Array(e.n * 3); if (temCor) cor = new Uint8Array(e.n * 3);
      const tipoCor = temCor ? e.props[ic[0]].tipo : null;
      for (let i = 0; i < e.n; i++) {
        for (let k = 0; k < e.props.length; k++) {
          const p = e.props[k];
          if (p.lista) { const n = ler(p.cont); for (let j = 0; j < n; j++) ler(p.tipo); continue; }
          const x = ler(p.tipo);
          if (k === ix) v[i * 3] = x; else if (k === iy) v[i * 3 + 1] = x; else if (k === iz) v[i * 3 + 2] = x;
          else if (temCor && ic.includes(k)) cor[i * 3 + ic.indexOf(k)] = tipoCor === 'float' || tipoCor === 'float32' || tipoCor === 'double' ? Math.round(x * 255) : x;
        }
      }
    } else if (e.nome === 'face') {
      for (let i = 0; i < e.n; i++) for (const p of e.props) {
        if (!p.lista) { ler(p.tipo); continue; }
        const n = ler(p.cont), f = [];
        for (let j = 0; j < n; j++) f.push(ler(p.tipo));
        if (p.nome === 'vertex_indices' || p.nome === 'vertex_index') for (let k = 1; k + 1 < f.length; k++) idx.push(f[0], f[k], f[k + 1]);
      }
    } else {
      for (let i = 0; i < e.n; i++) for (const p of e.props) { if (p.lista) { const n = ler(p.cont); for (let j = 0; j < n; j++) ler(p.tipo); } else ler(p.tipo); }
    }
  }
  if (!v) throw new Error('PLY sem vértices.');
  if (!idx.length) throw new Error('Esse PLY é só uma nuvem de pontos, sem faces. No app do scanner, gere a malha (mesh) antes de exportar.');
  const n = v.length / 3;
  if (idx.some(k => !(k >= 0 && k < n))) throw new Error('PLY com faces que apontam para vértices que não existem.');
  return { v, i: Uint32Array.from(idx), c: cor, uv: null, imagem: null, avisos: [] };
}
