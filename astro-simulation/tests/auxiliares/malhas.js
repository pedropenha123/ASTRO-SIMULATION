// Gera arquivos 3D de teste (STL, OBJ, PLY, GLB) e uma pista com linha, marcador verde, rampa e parede. Só para os testes.
const zlib = require('node:zlib');

const caixa = (x0, y0, z0, x1, y1, z1) => {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return f.map(t => t.map(i => p[i]));
};

function stlBinario(tris) {
  const b = Buffer.alloc(84 + 50 * tris.length);
  b.write('teste', 0); b.writeUInt32LE(tris.length, 80);
  tris.forEach((t, k) => t.forEach((q, j) => q.forEach((x, c) => b.writeFloatLE(x, 84 + 50 * k + 12 + j * 12 + c * 4))));
  return new Uint8Array(b);
}
const stlTexto = tris => new TextEncoder().encode('solid teste\n' + tris.map(t => 'facet normal 0 0 0\nouter loop\n' + t.map(q => 'vertex ' + q.join(' ')).join('\n') + '\nendloop\nendfacet').join('\n') + '\nendsolid teste\n');

/* malha indexada a partir de triângulos soltos: { v, f } */
function indexar(tris) {
  const mapa = new Map(), v = [], f = [];
  for (const t of tris) for (const q of t) { const k = q.join(','); if (!mapa.has(k)) { mapa.set(k, v.length); v.push(q); } f.push(mapa.get(k)); }
  return { v, f };
}

const objTexto = (v, f, cores, negativo) => new TextEncoder().encode(v.map((q, i) => 'v ' + q.join(' ') + (cores ? ' ' + cores[i].map(x => x / 255).join(' ') : '')).join('\n') + '\n' +
  f.map((_, k) => k % 3 ? null : 'f ' + [0, 1, 2].map(j => negativo ? f[k + j] - v.length : f[k + j] + 1).join(' ')).filter(Boolean).join('\n') + '\n');

function plyTexto(v, f, cores) {
  const cab = 'ply\nformat ascii 1.0\nelement vertex ' + v.length + '\nproperty float x\nproperty float y\nproperty float z\n' + (cores ? 'property uchar red\nproperty uchar green\nproperty uchar blue\n' : '') +
    'element face ' + f.length / 3 + '\nproperty list uchar int vertex_indices\nend_header\n';
  return new TextEncoder().encode(cab + v.map((q, i) => q.join(' ') + (cores ? ' ' + cores[i].join(' ') : '')).join('\n') + '\n' + f.map((_, k) => k % 3 ? null : '3 ' + f.slice(k, k + 3).join(' ')).filter(Boolean).join('\n') + '\n');
}

function plyBinario(v, f, cores, grande) {
  const cab = 'ply\nformat binary_' + (grande ? 'big' : 'little') + '_endian 1.0\nelement vertex ' + v.length + '\nproperty float x\nproperty float y\nproperty float z\n' + (cores ? 'property uchar red\nproperty uchar green\nproperty uchar blue\n' : '') +
    'element face ' + f.length / 3 + '\nproperty list uchar int vertex_indices\nend_header\n';
  const le = !grande, tv = cores ? 15 : 12, b = Buffer.alloc(v.length * tv + f.length / 3 * 13);
  let o = 0;
  v.forEach((q, i) => { q.forEach(x => { le ? b.writeFloatLE(x, o) : b.writeFloatBE(x, o); o += 4; }); if (cores) cores[i].forEach(x => { b[o++] = x; }); });
  for (let k = 0; k < f.length; k += 3) { b[o++] = 3; for (let j = 0; j < 3; j++) { le ? b.writeInt32LE(f[k + j], o) : b.writeInt32BE(f[k + j], o); o += 4; } }
  return new Uint8Array(Buffer.concat([Buffer.from(cab), b]));
}

const crcTab = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcTab[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function png(w, h, rgba) {
  const bruto = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { bruto[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(bruto, y * (w * 4 + 1) + 1); }
  const bloco = (tipo, dados) => { const l = Buffer.alloc(4); l.writeUInt32BE(dados.length); const td = Buffer.concat([Buffer.from(tipo), dados]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', zlib.deflateSync(bruto)), bloco('IEND', Buffer.alloc(0))]));
}
function lerPNG(bytes) {                      // só o que png() gera: 8 bits RGBA, filtro 0
  const b = Buffer.from(bytes), w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  let o = 8, idat = [];
  while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8); if (t === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const bruto = zlib.inflateSync(Buffer.concat(idat)), data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) bruto.copy(Buffer.from(data.buffer), y * w * 4, y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1));
  return { w, h, data };
}

/* GLB com Y para cima e metros (como os apps de scanner), com um nó que desloca a malha. Aceita cor nos vértices ou textura. */
function glb({ v, f, cores, uv, imagemPng, noMatriz, draco }) {
  const pos = new Float32Array(v.flat()), ind = new Uint32Array(f);
  const partes = [Buffer.from(pos.buffer), Buffer.from(ind.buffer)];
  const bvs = [{ buffer: 0, byteOffset: 0, byteLength: pos.byteLength }, { buffer: 0, byteOffset: pos.byteLength, byteLength: ind.byteLength }];
  const acc = [{ bufferView: 0, componentType: 5126, count: v.length, type: 'VEC3' }, { bufferView: 1, componentType: 5125, count: f.length, type: 'SCALAR' }];
  const attrs = { POSITION: 0 };
  const juntar = (buf, alvo, extra) => { const off = partes.reduce((s, p) => s + p.length, 0); partes.push(buf); bvs.push({ buffer: 0, byteOffset: off, byteLength: buf.length }); acc.push(Object.assign({ bufferView: bvs.length - 1, count: alvo.count, type: alvo.type }, extra)); attrs[alvo.nome] = acc.length - 1; };
  if (cores) juntar(Buffer.from(Uint8Array.from(cores.flat())), { count: v.length, type: 'VEC3', nome: 'COLOR_0' }, { componentType: 5121, normalized: true });
  if (uv) juntar(Buffer.from(new Float32Array(uv.flat()).buffer), { count: v.length, type: 'VEC2', nome: 'TEXCOORD_0' }, { componentType: 5126 });
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, ...(noMatriz ? { matrix: noMatriz } : {}) }], meshes: [{ primitives: [{ attributes: attrs, indices: 1, mode: 4 }] }], accessors: acc, bufferViews: bvs, buffers: [{ byteLength: 0 }] };
  if (imagemPng) {
    const off = partes.reduce((s, p) => s + p.length, 0);
    partes.push(Buffer.from(imagemPng)); bvs.push({ buffer: 0, byteOffset: off, byteLength: imagemPng.length });
    json.images = [{ bufferView: bvs.length - 1, mimeType: 'image/png' }]; json.textures = [{ source: 0 }];
    json.materials = [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }]; json.meshes[0].primitives[0].material = 0;
  }
  if (draco) json.extensionsRequired = ['KHR_draco_mesh_compression'];
  let bin = Buffer.concat(partes); bin = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  json.buffers[0].byteLength = bin.length;
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const cab = Buffer.alloc(12); cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4E4F534A, 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(bin.length, 0); c2.writeUInt32LE(0x004E4942, 4);
  return new Uint8Array(Buffer.concat([cab, c1, js, c2, bin]));
}

/* Pista de 120 × 90 cm (vista de cima: X para a direita, Y para baixo) com, em cm:
   fita preta de 2 cm em Y 44 a 46; quadrado verde em X 60-68, Y 50-58; rampa de X 80 a 100 que sobe 8 cm (21,8°) e topo plano até X 110; parede de 2 cm × 20 cm × 10 cm de altura em X 10-12, Y 10-30. */
const PISTA = { W: 120, H: 90, linhaY: [44, 46], verde: [60, 68, 50, 58], rampaX: [80, 100], altoRampa: 8, topoAte: 110, parede: [10, 12, 10, 30], alturaParede: 10 };
const corDe = (X, Y) => (Y >= 44 && Y <= 46) ? [20, 20, 20] : (X >= 60 && X <= 68 && Y >= 50 && Y <= 58) ? [20, 170, 80] : [245, 245, 240];
const altDe = X => X < 80 ? 0 : X < 100 ? PISTA.altoRampa * (X - 80) / 20 : X <= 110 ? PISTA.altoRampa : 0;

/* piso em grade de 1 cm, com altura e cor por vértice; (x, yNorte, z) com yNorte = H - Y. Devolve { v, f, cores }. */
function pistaMalha({ comParede = true, passo = 1 } = {}) {
  const { W, H } = PISTA, nx = W / passo + 1, ny = H / passo + 1, v = [], cores = [], f = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = i * passo, Y = j * passo; v.push([X, H - Y, altDe(X)]); cores.push(corDe(X, Y)); }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; f.push(a, c, b, b, c, d); }
  if (comParede) {
    const [x0, x1, y0, y1] = PISTA.parede, base = v.length;
    for (const t of caixa(x0, H - y1, 0, x1, H - y0, PISTA.alturaParede)) for (const q of t) { v.push(q); cores.push([245, 245, 240]); f.push(v.length - 1); }
    void base;
  }
  return { v, f, cores };
}

module.exports = { caixa, stlBinario, stlTexto, indexar, objTexto, plyTexto, plyBinario, png, lerPNG, glb, PISTA, pistaMalha, corDe };
