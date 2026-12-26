/* ===== Código (PIN) da sala: 6 dígitos, fácil de ditar e de digitar. ===== */

const TAM_PIN = 6;

/* `sorteio` devolve um número inteiro de 32 bits sem sinal; nos testes dá para trocar por uma sequência fixa */
const sorteioPadrao = () => {
  const c = globalThis.crypto;
  if (c && c.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 4294967296);
};

export function novoPin(sorteio = sorteioPadrao) {
  const base = 10 ** (TAM_PIN - 1);
  return String(base + (sorteio() % (9 * base)));
}

export const normalizarPin = s => String(s === undefined || s === null ? '' : s).replace(/\D/g, '');
export const pinValido = s => normalizarPin(s).length === TAM_PIN;
export const formatarPin = p => { const n = normalizarPin(p); return n.length === TAM_PIN ? n.slice(0, 3) + ' ' + n.slice(3) : n; };
