/* ===== Analisador de código: ponto de entrada. ===== */
import { analisarBlocos } from './blocos.js';
import { balanco, limpar } from './comum.js';
import { analisarJS, apiConhecida } from './javascript.js';
import { otimizar } from './otimizar.js';
import { analisarPython } from './python.js';

/* sensores citados no texto de um código (para checar o robô) */
function avisosHardware(robo, tipo, cod) {
  return (tipo === 'js' ? analisarJS(cod, robo) : analisarPython(cod, robo)).filter(p => /robô não tem|não tem o sensor|esquema da aba/.test(p.texto)).map(p => p.texto);
}

const analisarFonte = (tipo, fonte, robo) => tipo === 'blocos' ? analisarBlocos(fonte, robo) : tipo === 'js' ? analisarJS(fonte, robo) : analisarPython(fonte, robo);

export const Codigo = { analisarBlocos, analisarJS, analisarPython, otimizar, avisosHardware, analisar: analisarFonte, limpar, balanco, apiConhecida };
