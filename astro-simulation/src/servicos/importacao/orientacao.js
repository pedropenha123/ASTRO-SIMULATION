/* ===== Orientação e unidade: põe a malha em centímetros, com x para a direita, y para a frente e z para cima. ===== */

export const EIXOS_CIMA = { z: 'Z para cima', '-z': 'Z para baixo', y: 'Y para cima', '-y': 'Y para baixo', x: 'X para cima', '-x': 'X para baixo' };
export const UNIDADES = { m: ['metros', 100], cm: ['centímetros', 1], mm: ['milímetros', 0.1], pol: ['polegadas', 2.54] };

/* cada eixo de cima vira uma rotação que mantém a malha sem espelhar (determinante +1) */
const GIRO = {
  z: (x, y, z) => [x, y, z], '-z': (x, y, z) => [x, -y, -z],
  y: (x, y, z) => [x, -z, y], '-y': (x, y, z) => [x, z, -y],
  x: (x, y, z) => [y, z, x], '-x': (x, y, z) => [z, y, -x],
};

export function extensoes(v) {
  const m = [Infinity, Infinity, Infinity], M = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < v.length; k += 3) for (let j = 0; j < 3; j++) { const q = v[k + j]; if (q < m[j]) m[j] = q; if (q > M[j]) M[j] = q; }
  return { min: m, max: M, tam: [M[0] - m[0], M[1] - m[1], M[2] - m[2]] };
}

/* Chute inicial de eixo e unidade. O usuário confere e corrige na tela. */
export function sugerir(malha, tipo) {
  const e = extensoes(malha.v), maior = Math.max(...e.tam), menor = e.tam.indexOf(Math.min(...e.tam));
  const cima = malha.formato === 'glb' ? 'y' : (tipo === 'pista' ? ['x', 'y', 'z'][menor] : 'z');
  const alvo = tipo === 'pista' ? 200 : 22;                       // tamanho típico em cm
  let unidade = 'cm', melhor = Infinity;
  if (malha.formato === 'glb') unidade = 'm';                    // o glTF é sempre em metros
  else for (const [k, [, f]] of Object.entries(UNIDADES)) {
    if (k === 'pol') continue;                                   // polegada fica só para escolha manual: 1 pol ~ 2,54 cm confunde o chute com o centímetro
    const d = Math.abs(Math.log(maior * f / alvo));
    if (d < melhor) { melhor = d; unidade = k; }
  }
  return { cima, unidade, extensoes: e };
}

/* Gira, converte para cm e devolve { v, caixa }. `giro` em graus (múltiplos de 90) em volta do eixo vertical. */
export function orientar(malha, { cima = 'z', unidade = 'cm', giro = 0, escala = 1 } = {}) {
  const f = GIRO[cima], k = UNIDADES[unidade][1] * escala, a = (giro % 360) * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  const v = new Float32Array(malha.v.length);
  for (let i = 0; i < v.length; i += 3) {
    const [x, y, z] = f(malha.v[i], malha.v[i + 1], malha.v[i + 2]);
    v[i] = (x * c - y * s) * k; v[i + 1] = (x * s + y * c) * k; v[i + 2] = z * k;
  }
  return { v, caixa: extensoes(v) };
}
