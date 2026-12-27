/* ===== Confere o robô e as regras do simulador com o que a competição escolhida pede. ===== */
import { analisar } from '../../dominio/robo/geometria.js';
import { pesoContraLimite } from '../../dominio/robo/peso.js';
import { arenaVazia } from '../../dominio/competicoes/catalogo.js';
import { normalizarRegras } from '../../dominio/configuracao/regras.js';

/* Cada limite de tamanho do catálogo vira uma linha: cabe, não cabe. O peso usa o que o usuário informou (soma por peça ou balança); a área de lançamento não é conferida. */
export function conferirRobo(robo, comp) {
  const a = analisar(robo), linhas = [];
  for (const r of comp.robo) {
    const valor = a[r.dim];
    linhas.push({ tema: r.tema, limite: r.maxCm, valor, ok: valor <= r.maxCm + 1e-9, nota: r.nota });
  }
  if (comp.pesoMaxKg) {
    const limiteG = comp.pesoMaxKg * 1000, p = pesoContraLimite(robo, limiteG);
    linhas.push({ tema: 'Peso', unidade: 'g', limite: limiteG, valor: p.valorG, ok: p.ok, origem: p.origem, rotulo: p.rotulo, nota: comp.pesoNota });
  }
  return linhas;
}

/* só o tempo da rodada vale: a pontuação das provas por missão não existe no simulador, e a da OBR continua só no preset da OBR */
export function regrasComTempo(atuais, comp) {
  return normalizarRegras(Object.assign({}, atuais, { nome: 'Tempo: ' + comp.curto, tempoMax: comp.tempoRodadaS }));
}

export const arenaDaCompeticao = comp => comp.arena ? arenaVazia(comp.arena.nome, comp.arena.cols, comp.arena.rows) : null;
