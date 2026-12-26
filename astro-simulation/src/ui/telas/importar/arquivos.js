/* ===== Leitura de arquivos da tela de importação: bytes de um arquivo 3D e pixels de uma foto. ===== */
import { lerMalha } from '../../../servicos/importacao/formato.js';

export async function bytesDe(arquivo) { return new Uint8Array(await arquivo.arrayBuffer()); }

/* foto -> { w, h, data (RGBA) }, reduzida para no máximo `maxLado` pixels (a conta fica rápida e o contorno não perde nada que importe) */
export async function imagemDeBlob(blob, maxLado = 1400) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxLado / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(bmp, 0, 0, w, h);
  if (bmp.close) bmp.close();
  return { w, h, data: cx.getImageData(0, 0, w, h).data };
}

/* lê o arquivo 3D e, se for GLB com textura, já decodifica a imagem da textura */
export async function malhaDeArquivo(arquivo) {
  const m = lerMalha(arquivo.name, await bytesDe(arquivo));
  m.textura = null;
  if (m.imagem && m.uv) {
    try { m.textura = await imagemDeBlob(new Blob([m.imagem.bytes], { type: m.imagem.mime }), 2048); } catch (e) { m.avisos = (m.avisos || []).concat('Não consegui abrir a textura do arquivo. A cor da pista não será lida.'); }
  }
  return m;
}

/* desenha a foto pequena com a silhueta achada pintada por cima, para conferir se o robô foi separado do fundo */
export function pintarSegmento(cv, img, seg) {
  const k = Math.min(1, 300 / img.w), w = Math.round(img.w * k), h = Math.round(img.h * k);
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = img.w; tmp.height = img.h;
  const t = tmp.getContext('2d'), id = t.createImageData(img.w, img.h);
  id.data.set(img.data); t.putImageData(id, 0, 0);
  cx.drawImage(tmp, 0, 0, w, h);
  const sobre = document.createElement('canvas'); sobre.width = img.w; sobre.height = img.h;
  const so = sobre.getContext('2d'), mi = so.createImageData(img.w, img.h);
  for (let i = 0; i < seg.mascara.length; i++) if (seg.mascara[i]) { mi.data[i * 4] = 232; mi.data[i * 4 + 1] = 100; mi.data[i * 4 + 2] = 12; mi.data[i * 4 + 3] = 110; }
  so.putImageData(mi, 0, 0);
  cx.drawImage(sobre, 0, 0, w, h);
}
