/* ===== Leitor de GLB (glTF binário): malhas com cor nos vértices ou textura embutida, e a transformação de cada nó. ===== */

const COMPONENTES = { 5120: ['Int8', 1], 5121: ['Uint8', 1], 5122: ['Int16', 2], 5123: ['Uint16', 2], 5125: ['Uint32', 4], 5126: ['Float32', 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const MAXIMO = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

const IDENTIDADE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mult = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) o[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return o; };

function matrizDoNo(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1];
}

export function lerGLB(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || dv.getUint32(0, true) !== 0x46546C67) throw new Error('Arquivo GLB inválido: não começa com "glTF".');
  if (dv.getUint32(4, true) !== 2) throw new Error('Só o GLB versão 2 é aceito.');
  let json = null, bin = null;
  for (let o = 12; o + 8 <= bytes.length;) {
    const tam = dv.getUint32(o, true), tipo = dv.getUint32(o + 4, true), dados = bytes.subarray(o + 8, o + 8 + tam);
    if (tipo === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(dados));
    else if (tipo === 0x004E4942 && !bin) bin = dados;
    o += 8 + tam + ((4 - tam % 4) % 4);
  }
  if (!json || !json.meshes) throw new Error('GLB sem malhas.');
  const exigidas = json.extensionsRequired || [];
  if (exigidas.some(e => /draco|meshopt/i.test(e))) throw new Error('Esse GLB está comprimido (Draco ou Meshopt). Exporte de novo sem compressão.');

  const lerAcessor = k => {
    const a = json.accessors[k], bv = json.bufferViews[a.bufferView];
    if (a.sparse) throw new Error('GLB com acessor esparso não é aceito.');
    const [nome, tam] = COMPONENTES[a.componentType], nc = NCOMP[a.type];
    const ini = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), passo = bv.byteStride || tam * nc;
    const d = new DataView(bin.buffer), saida = new (a.componentType === 5126 ? Float32Array : Float64Array)(a.count * nc);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < nc; c++) {
      let x = d['get' + nome](ini + i * passo + c * tam, true);
      if (a.normalized && MAXIMO[a.componentType]) x = Math.max(x / MAXIMO[a.componentType], -1);
      saida[i * nc + c] = x;
    }
    return { dados: saida, nc, n: a.count, tipo: a.componentType };
  };

  const v = [], idx = [], cor = [], uv = [], avisos = [];
  let imagem = null, texturaUsada = null, temCor = false, temUV = false;
  const imagemDe = k => {
    const t = json.textures[k], im = json.images[t.source];
    if (im.bufferView !== undefined) { const bv = json.bufferViews[im.bufferView]; return { bytes: bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), mime: im.mimeType }; }
    const m = /^data:([^;]+);base64,(.*)$/.exec(im.uri || '');
    if (m) { const s = atob(m[2]); return { bytes: Uint8Array.from(s, ch => ch.charCodeAt(0)), mime: m[1] }; }
    throw new Error('A textura do GLB está num arquivo separado. Exporte o GLB com a textura embutida.');
  };

  function visitar(no, pai) {
    const n = json.nodes[no], M = mult(pai, matrizDoNo(n));
    if (n.mesh !== undefined) for (const prim of json.meshes[n.mesh].primitives) {
      if (prim.mode !== undefined && prim.mode !== 4) { avisos.push('Partes do GLB que não são triângulos foram ignoradas.'); continue; }
      const pos = lerAcessor(prim.attributes.POSITION), base = v.length / 3;
      for (let i = 0; i < pos.n; i++) {
        const x = pos.dados[i * 3], y = pos.dados[i * 3 + 1], z = pos.dados[i * 3 + 2];
        v.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
      }
      if (prim.indices !== undefined) { const ind = lerAcessor(prim.indices); for (let i = 0; i < ind.n; i++) idx.push(base + ind.dados[i]); }
      else for (let i = 0; i < pos.n; i++) idx.push(base + i);
      if (prim.attributes.COLOR_0 !== undefined) {
        const c = lerAcessor(prim.attributes.COLOR_0);
        for (let i = 0; i < pos.n; i++) for (let k = 0; k < 3; k++) cor.push(Math.round(Math.max(0, Math.min(1, c.dados[i * c.nc + k])) * 255));
        temCor = true;
      } else for (let i = 0; i < pos.n; i++) cor.push(255, 255, 255);
      const mat = prim.material !== undefined ? json.materials[prim.material] : null, bt = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture;
      if (prim.attributes.TEXCOORD_0 !== undefined && bt && (texturaUsada === null || texturaUsada === bt.index)) {
        if (texturaUsada === null) { imagem = imagemDe(bt.index); texturaUsada = bt.index; }
        const t = lerAcessor(prim.attributes.TEXCOORD_0);
        for (let i = 0; i < pos.n; i++) uv.push(t.dados[i * 2], t.dados[i * 2 + 1]);
        temUV = true;
      } else {
        if (bt && texturaUsada !== null && texturaUsada !== bt.index) avisos.push('O GLB tem mais de uma textura. Só a primeira é usada para a cor.');
        for (let i = 0; i < pos.n; i++) uv.push(NaN, NaN);
      }
    }
    for (const f of n.children || []) visitar(f, M);
  }
  const raizes = json.scenes && json.scenes.length ? json.scenes[json.scene || 0].nodes : json.nodes.map((_, i) => i);
  for (const r of raizes) visitar(r, IDENTIDADE);
  if (!v.length || !idx.length) throw new Error('GLB sem triângulos.');
  return { v: Float32Array.from(v), i: Uint32Array.from(idx), c: temCor ? Uint8Array.from(cor) : null, uv: temUV ? Float32Array.from(uv) : null, imagem, avisos: [...new Set(avisos)] };
}
