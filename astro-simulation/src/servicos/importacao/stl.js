/* ===== Leitor de STL (binário e texto). ===== */

export function lerSTL(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + 50 * n === bytes.length) {          // binário: 80 bytes de cabeçalho, contagem e 50 bytes por triângulo
      const v = new Float32Array(n * 9);
      for (let t = 0, o = 84; t < n; t++, o += 50) for (let k = 0; k < 9; k++) v[t * 9 + k] = dv.getFloat32(o + 12 + k * 4, true);
      return { v, i: Uint32Array.from({ length: n * 3 }, (_, k) => k), c: null, uv: null, imagem: null, avisos: [] };
    }
  }
  const txt = new TextDecoder().decode(bytes);
  if (!/^\s*solid/i.test(txt) || !/facet/i.test(txt)) throw new Error('Arquivo STL inválido: não é binário nem texto.');
  const nums = [];
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi;
  for (let m; (m = re.exec(txt));) nums.push(+m[1], +m[2], +m[3]);
  if (!nums.length || nums.length % 9 || nums.some(x => !Number.isFinite(x))) throw new Error('Arquivo STL de texto com triângulos incompletos.');
  return { v: Float32Array.from(nums), i: Uint32Array.from({ length: nums.length / 3 }, (_, k) => k), c: null, uv: null, imagem: null, avisos: [] };
}
