/* ===== Bytes e Base64: para guardar mapas e malhas dentro do JSON do projeto. ===== */

export function paraBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function deBase64(txt) {
  const s = atob(txt), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

/* Compressão por repetição (RLE): pares [valor, repetições até 255]. Mapas de cor têm quase tudo branco, então ficam bem pequenos. */
export function comprimirRLE(dados) {
  const out = [];
  for (let i = 0; i < dados.length;) {
    const v = dados[i]; let n = 1;
    while (i + n < dados.length && dados[i + n] === v && n < 255) n++;
    out.push(v, n); i += n;
  }
  return Uint8Array.from(out);
}

export function descomprimirRLE(pares, total) {
  const out = new Uint8Array(total);
  let k = 0;
  for (let i = 0; i + 1 < pares.length && k < total; i += 2) { const v = pares[i], n = Math.min(pares[i + 1], total - k); out.fill(v, k, k + n); k += n; }
  return out;
}
