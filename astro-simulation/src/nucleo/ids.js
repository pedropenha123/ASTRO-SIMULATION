/* ===== Identificadores únicos para peças e blocos. ===== */

let contadorId = 0;

export const novoId = () => 'n' + Date.now().toString(36) + (contadorId++).toString(36);
