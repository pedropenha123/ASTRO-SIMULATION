const c = require('./contexto.mjs'), core = c.core;
let falhas = 0;
const ok = (b, msg) => { console.log((b ? 'ok   ' : 'FALHA ') + msg); if (!b) falhas++; };
const robo = core.CHASSIS.resgate.fazer();
function roda(js, t = 3) {
  const sim = new c.Sim(robo, c.ARENA_ENSAIO, { vars: [], funcs: [], main: [], js }, { livre: true });
  const ini = Date.now();
  while (!sim.fim && sim.t < t && !sim.erroPrograma) sim.step(0.005);
  return { sim, ms: Date.now() - ini };
}
let r = roda('async function principal(robo) { while (true) { } }');
ok(/Laço que não termina/.test(r.sim.erroPrograma) && r.ms < 3000, 'while(true) vazio vira erro (' + r.ms + ' ms): ' + r.sim.erroPrograma);
r = roda('async function principal(robo) { for (;;) { let a = 1; } }');
ok(/Laço que não termina/.test(r.sim.erroPrograma) && r.ms < 3000, 'for(;;) vira erro');
r = roda('async function principal(robo) { let i = 0; while (i < 10) { i++; } do { i--; } while (i > 0); for (let k = 0; k < 5; k++) { i += k; } robo.mover(50); await robo.esperar(1); }');
ok(!r.sim.erroPrograma && r.sim.t >= 3, 'laços normais não são afetados: ' + r.sim.erroPrograma);
r = roda('async function principal(robo) { const s = "while (true) { }"; // for (;;) {}\n /* while(1){} */ robo.mover(40); while (robo.dist("frente") > 5) { await robo.esperar(0.01); } }');
ok(!r.sim.erroPrograma, 'laços dentro de texto e comentário são ignorados: ' + r.sim.erroPrograma);
r = roda('async function principal(robo) { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { robo.mover(i * 10); } await robo.esperar(0.1); robo.terminar(); }');
ok(!r.sim.erroPrograma, 'for aninhado sem chaves');
console.log(falhas ? 'FALHAS ' + falhas : 'tudo certo'); process.exit(falhas ? 1 : 0);
