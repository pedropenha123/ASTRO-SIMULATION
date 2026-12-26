/* ===== Programa padrão em JavaScript de um projeto novo. ===== */

export const JS_MODELO = `// Seguidor de linha proporcional em JavaScript.
// O robô só avança quando o programa espera: use "await robo.esperar(segundos)" dentro do laço.
async function principal(robo) {
  const base = 30;      // velocidade base (força de 0 a 100)
  const ganho = 0.55;   // quanto corrigir por unidade de erro
  while (true) {
    const erro = robo.posLinha();       // de -100 (linha à esquerda) a +100 (à direita)
    robo.motores(base + erro * ganho, base - erro * ganho);
    await robo.esperar(0.005);
  }
}
`;
