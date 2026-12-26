/* ===== Python: execução do programa do aluno no simulador e verificação de sintaxe. ===== */
import { Interprete } from './avaliador.js';
import { modulosSpike } from './hub.js';
import { ErroPython } from './lexico.js';
import { analisarSintaxe } from './sintaxe.js';
import { EXC, PyLancar, estadoLinha, ehInstancia, texto } from './valores.js';

export { ErroPython };

const cache = { cod: null, ast: null };

/* a árvore do programa (guarda a última, porque a Competição roda o mesmo código várias vezes) */
function compilarPython(cod) {
  if (cache.cod === cod) return cache.ast;
  const ast = analisarSintaxe(cod);
  cache.cod = cod; cache.ast = ast;
  return ast;
}

/* só a verificação de sintaxe: devolve null se estiver certo, ou o erro (com .linha e .naoSuportado) */
export function verificarPython(cod) {
  try { compilarPython(cod); return null; } catch (e) { if (e instanceof ErroPython) return e; throw e; }
}

/* texto do erro de um programa em Python, no formato do próprio Python */
function textoDoErro(e, interprete) {
  if (e instanceof ErroPython) return e.message;
  if (e instanceof PyLancar) {
    const msg = interprete ? interprete.texto(e.inst) : texto(e.inst);
    return e.inst.cls.nome + (msg ? ': ' + msg : '') + (e.linha ? ' (linha ' + e.linha + ')' : '');
  }
  return 'RuntimeError: ' + String(e && e.message || e) + (estadoLinha.l ? ' (linha ' + estadoLinha.l + ')' : '');
}

/* gerador que o simulador avança a cada passo: roda o módulo principal do programa */
export function* executarPython(sim) {
  const ast = compilarPython(sim.prog.py);
  const E = new Interprete(sim, {});
  Object.assign(E.modulos, modulosSpike(sim, E));
  estadoLinha.l = 0;
  try { yield* E.rodarModulo(ast); } catch (e) {
    if (e instanceof PyLancar && ehInstancia(e.inst, EXC.SystemExit)) return;           // "raise SystemExit": fim normal
    if (e instanceof PyLancar || e instanceof ErroPython) throw new Error(textoDoErro(e, E));
    const exc = E.excecaoDe(e);
    if (exc) throw new Error(textoDoErro(exc, E));
    throw e;
  }
}
