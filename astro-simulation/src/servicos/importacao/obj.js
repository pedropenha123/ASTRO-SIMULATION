/* ===== Leitor de OBJ: vértices (com cor opcional) e faces, que viram triângulos. ===== */

export function lerOBJ(bytes) {
  const linhas = new TextDecoder().decode(bytes).split('\n');
  const v = [], cor = [], idx = [], avisos = [];
  let temCor = false, textura = false;
  for (const bruta of linhas) {
    const l = bruta.trim();
    if (l.charCodeAt(0) === 118 && l.charCodeAt(1) === 32) {            // "v "
      const p = l.split(/\s+/);
      v.push(+p[1], +p[2], +p[3]);
      if (p.length >= 7) { temCor = true; cor.push(+p[4], +p[5], +p[6]); } else cor.push(1, 1, 1);
    } else if (l.charCodeAt(0) === 102 && l.charCodeAt(1) === 32) {     // "f "
      const n = v.length / 3;
      const ids = l.split(/\s+/).slice(1).map(t => { const k = parseInt(t.split('/')[0], 10); return k < 0 ? n + k : k - 1; });
      if (ids.length < 3 || ids.some(k => !(k >= 0 && k < n))) continue;
      for (let k = 1; k + 1 < ids.length; k++) idx.push(ids[0], ids[k], ids[k + 1]);
    } else if (l.startsWith('mtllib') || l.startsWith('usemtl')) textura = true;
  }
  if (!v.length || !idx.length) throw new Error('Arquivo OBJ sem triângulos.');
  if (textura && !temCor) avisos.push('O OBJ usa material e textura em arquivos separados, que não são lidos. A cor só vem de OBJ com cor nos vértices, de PLY com cor ou de GLB.');
  let c = null;
  if (temCor) {
    const grande = cor.some(x => x > 1.0001);
    c = Uint8Array.from(cor, x => Math.max(0, Math.min(255, Math.round(grande ? x : x * 255))));
  }
  return { v: Float32Array.from(v), i: Uint32Array.from(idx), c, uv: null, imagem: null, avisos };
}
