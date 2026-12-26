/* ===== Código do desafio (modo por arquivo): o desafio inteiro num texto que o professor passa aos alunos. ===== */
import { normalizarDesafio } from '../../dominio/sala/desafio.js';
import { pinValido, normalizarPin } from '../../dominio/sala/pin.js';

const COMPRIMIDO = 'ASTRO1.', SIMPLES = 'ASTRO0.';

const paraBase64 = bytes => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const deBase64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function passar(bytes, Fluxo) {
  const f = new Blob([bytes]).stream().pipeThrough(new Fluxo('deflate-raw'));
  return new Uint8Array(await new Response(f).arrayBuffer());
}

/* conteúdo do arquivo .astro-sala e do código: formato, PIN e desafio */
const conteudoDaSala = sala => ({ formato: 'astro-sala', versao: 1, pin: sala.pin, desafio: sala.desafio });

export async function gerarCodigo(sala) {
  const bytes = new TextEncoder().encode(JSON.stringify(conteudoDaSala(sala)));
  if (typeof CompressionStream === 'undefined') return SIMPLES + paraBase64(bytes);
  return COMPRIMIDO + paraBase64(await passar(bytes, CompressionStream));
}

/* aceita o código (com quebras de linha ou espaços de tanto copiar) ou o texto do arquivo .astro-sala. Devolve { pin, desafio } ou { erro } */
export async function lerCodigo(entrada) {
  const t = String(entrada || '').trim();
  let dados;
  try {
    if (t.startsWith('{')) dados = JSON.parse(t);
    else {
      const c = t.replace(/\s+/g, '');
      if (c.startsWith(COMPRIMIDO)) {
        if (typeof DecompressionStream === 'undefined') return { erro: 'Este navegador não abre o código. Peça o arquivo da sala ao professor.' };
        dados = JSON.parse(new TextDecoder().decode(await passar(deBase64(c.slice(COMPRIMIDO.length)), DecompressionStream)));
      } else if (c.startsWith(SIMPLES)) dados = JSON.parse(new TextDecoder().decode(deBase64(c.slice(SIMPLES.length))));
      else return { erro: 'Esse texto não é um código de desafio do Astro Simulation.' };
    }
  } catch (e) { return { erro: 'O código está incompleto ou foi alterado. Copie de novo, inteiro.' }; }
  if (!dados || dados.formato !== 'astro-sala' || !pinValido(dados.pin)) return { erro: 'Esse texto não é um código de desafio do Astro Simulation.' };
  const r = normalizarDesafio(dados.desafio);
  return r.erro ? { erro: r.erro } : { pin: normalizarPin(dados.pin), desafio: r.desafio };
}
