// Contexto dos testes: importa os módulos do simulador direto de src/ (sem DOM) e expõe o que os testes usam.
import { CHASSIS } from '../../src/dominio/robo/chassis.js';
import { PISTAS } from '../../src/dominio/pista/pistas.js';
import { tracarRota, avisosPista } from '../../src/dominio/pista/rota.js';
import { EXEMPLOS, exemplo } from '../../src/dominio/programa/exemplos.js';
import { analisar } from '../../src/dominio/robo/geometria.js';
import { mapaPortas } from '../../src/dominio/robo/portas.js';
import { sanear } from '../../src/dominio/projeto.js';
import { clonar, mulberry32 } from '../../src/nucleo/matematica.js';
import { FISICA_PADRAO } from '../../src/dominio/configuracao/fisica.js';
import { peca } from '../../src/dominio/robo/pecas.js';
import { compilarJS } from '../../src/simulacao/programa-js.js';
import { Sim } from '../../src/simulacao/sim.js';
import { Registro } from '../../src/servicos/analise/armazenamento.js';
import { criarRegistro, metricasDe } from '../../src/servicos/analise/registro.js';
import { problemasDe } from '../../src/servicos/analise/problemas.js';
import { ARENA_ENSAIO, Diag } from '../../src/servicos/analise/ensaios.js';
import { gerarSpike, listaPecas, tabelaLigacoes } from '../../src/servicos/spike/gerador.js';
import { gerarMolde, gerarSTL } from '../../src/servicos/fabricacao/modelo3d.js';
import { coerenciaCodigo, dispositivosDoHub, verificarEletrica } from '../../src/servicos/eletronica/verificacao.js';
import { Codigo } from '../../src/servicos/codigo/index.js';
import { MODELOS_JS, codigoDoModelo, modeloOBRJS } from '../../src/servicos/ensino/modelos-js.js';
import { DESAFIOS, PISTA_DESVIO, avaliarDesafio } from '../../src/servicos/ensino/desafios.js';
import { EXERCICIOS, executarTestes } from '../../src/servicos/ensino/exercicios.js';
import { Assistente } from '../../src/servicos/assistente/assistente.js';

export const run = function (chassi, pista, ex, opts = {}) {
  const robo = CHASSIS[chassi].fazer();
  const sim = new Sim(robo, clonar(PISTAS[pista]), exemplo(ex, robo));
  sim.ruido = !!opts.ruido;
  const dt = 0.005; let n = 0;
  while (!sim.fim && !sim.falha && sim.t < (opts.max || 120)) {
    sim.step(dt); n++;
    if (opts.trace && n % 200 === 0) console.log(sim.t.toFixed(1), 'x', sim.x.toFixed(1), 'y', sim.y.toFixed(1), 'th', (sim.th * 180 / Math.PI).toFixed(0), 'idx', sim.idx, sim.rota.passos[sim.idx].t);
    if (opts.voltas && sim.voltas >= opts.voltas) break;
  }
  const p = sim.rota.passos[sim.idx] || {};
  return chassi.padEnd(9) + pista.padEnd(7) + ex.padEnd(8) + (opts.ruido ? 'ruido ' : '') + ' fim=' + sim.fim + ' falha=' + sim.falha + ' t=' + sim.t.toFixed(1) +
    ' pts=' + sim.pontos + '/' + sim.pontosMax + ' voltas=' + sim.voltas + ' idx=' + sim.idx + '/' + sim.rota.passos.length + ' ' + p.t + '(' + p.c + ',' + p.r + ')';
};
export const rodar = (robo, pista, prog, opc = {}, maxT = 120) => { const s = new Sim(robo, pista, prog, opc); while (!s.fim && !s.falha && s.t < maxT) s.step(0.005); return s; };
export const rota = k => tracarRota(PISTAS[k]);
export const Academia = { MODELOS_JS, DESAFIOS, EXERCICIOS, avaliarDesafio, executarTestes, modeloOBRJS, codigoDoModelo, PISTA_DESVIO };
export const core = { gerarSpike, CHASSIS, exemplo, EXEMPLOS, gerarSTL, gerarMolde, sanear, PISTAS, listaPecas, tabelaLigacoes, avisosPista, tracarRota };
export { peca, clonar, mulberry32, compilarJS, FISICA_PADRAO, Sim, Registro, Diag, criarRegistro, problemasDe, metricasDe, ARENA_ENSAIO, Codigo, verificarEletrica, coerenciaCodigo, dispositivosDoHub, analisar, mapaPortas, Assistente };
