const c = require('./contexto.mjs'), core = c.core;
let falhas = 0;
const ok = (b, msg) => { console.log((b ? 'ok   ' : 'FALHA ') + msg); if (!b) falhas++; };
const robo = core.CHASSIS.resgate.fazer();
const C = c.Codigo;
const txt = l => l.map(p => p.nivel + ': ' + p.texto).join(' | ');

// blocos: o exemplo OBR não deve ter erro
for (const k of Object.keys(core.EXEMPLOS)) {
  const prog = core.exemplo(k, robo), r = C.analisarBlocos(prog, robo);
  ok(!r.some(p => p.nivel === 'erro'), 'exemplo "' + k + '" sem erros: ' + (r.length ? txt(r).slice(0, 160) : 'nada'));
}
// blocos com defeitos
const N = (t, f, v, b, a) => { const o = { id: 'x' + Math.random().toString(36).slice(2, 7), t, f: f || {}, v: v || {} }; if (b) o.b = b; if (a) o.a = a; return o; };
const ruim = { vars: ['a', 'b'], funcs: [{ nome: 'f1', b: [N('parar')] }], main: [
  N('terminar'), N('mover', { dir: 'frente' }, { forca: 150 }),
  N('se', {}, { c: null }, [N('parar')]),
  N('se', {}, { c: N('comparar', { op: '<' }, { a: 3, b: 5 }) }, [N('parar')]),
  N('guardar', { nome: 'a' }, { val: N('conta', { op: '/' }, { a: 1, b: 0 }) }),
  N('chamar', { nome: 'naoExiste' }), N('virar', { lado: 'dir' }, { graus: 90 }), N('virar', { lado: 'dir' }, { graus: 90 }),
  N('sempre', {}, {}, [N('esperar', {}, { s: 0.5 }), N('veLinha', { s: 'm' })]),
  N('parar'),
] };
const r1 = C.analisarBlocos(ruim, robo), t1 = txt(r1);
console.log(t1);
for (const [re, m] in [[/nunca roda/, 'código depois de terminar'], [/sem condição/, 'condição vazia'], [/sempre (verdadeiro|falso)/, 'condição impossível'], [/Divisão por zero/, 'divisão por zero'], [/não existe/, 'função inexistente'], [/passa de 100/, 'força >100'], [/Duas viradas/, 'viradas seguidas'], [/nunca é chamada/, 'função sem uso'], [/nunca recebe valor|não é usada/, 'variável'], [/Espera longa/, 'espera no laço']].map(x => x)) {}
for (const [re, m] of [[/nunca roda/, 'código depois de terminar'], [/sem condição/, 'condição vazia'], [/sempre (verdadeiro|falso)/, 'condição impossível'], [/Divisão por zero/, 'divisão por zero'], [/não existe/, 'função inexistente'], [/passa de 100/, 'força >100'], [/Duas viradas/, 'viradas seguidas'], [/nunca é chamada/, 'função sem uso'], [/não é usada|nunca/, 'variável'], [/Espera longa/, 'espera no laço']]) ok(re.test(t1), 'blocos: ' + m);
ok(C.analisarBlocos({ vars: [], funcs: [], main: [] }, robo)[0].nivel === 'erro', 'blocos: programa vazio é erro');

// JavaScript
const jsBom = `async function principal(robo) {
  while (true) {
    const erro = robo.posLinha();
    robo.motores(40 + erro * 0.5, 40 - erro * 0.5);
    if (robo.dist('frente') < 10) { robo.parar(); await robo.esperar(1); await robo.virar(90, 'dir'); }
    await robo.esperar(0.01);
  }
}`;
let r = C.analisarJS(jsBom, robo); ok(!r.some(p => p.nivel === 'erro' || p.nivel === 'aviso'), 'JS bom: ' + (txt(r) || 'nada'));
const jsRuim = `async function principal(robo) {
  let sobra = 1;
  while (true) {
    robo.motores(150, 40);
    robo.esperar(1);
    robo.voar();
    if (robo.luz('zz') = 5) { }
  }
  const x = 3 / 0;
`;
r = C.analisarJS(jsRuim, robo); const tj = txt(r); console.log(tj);
for (const [re, m] of [[/Faltou "await"/, 'await'], [/não existe/, 'API inexistente'], [/sem "await"/, 'laço sem await'], [/passa de 100/, 'força >100'], [/não tem o sensor/, 'sensor inexistente'], [/aberto e nunca fechado|Erro de sintaxe/, 'sintaxe/chave'], [/Divisão por zero/, 'divisão']]) ok(re.test(tj), 'JS: ' + m);
ok(C.analisarJS('', robo)[0].nivel === 'erro', 'JS vazio');
ok(C.analisarJS('function foo() {}', robo).some(p => /principal/.test(p.texto)), 'JS sem principal');

// Python: o código gerado pelo programa não pode ter erro
for (const k of Object.keys(core.EXEMPLOS)) {
  const cod = core.gerarSpike(robo, core.exemplo(k, robo)), p = C.analisarPython(cod, robo);
  ok(!p.some(q => q.nivel === 'erro' || q.nivel === 'aviso'), 'Python gerado (' + k + ') sem erro/aviso: ' + (txt(p.filter(q => q.nivel !== 'info')).slice(0, 220) || 'ok'));
}
const pyRuim = `from hub import port
import motor
import runloop

MOTOR_E = port.A

async def main()
    motor.run(MOTOR_E, 2000)
    runloop.sleep_ms(500)
    while True:
        motor.run(MOTOR_E, 100)
    x = (1 + 2
`;
r = C.analisarPython(pyRuim, robo); const tp = txt(r); console.log(tp);
for (const [re, m] of [[/Falta ":"/, 'dois pontos'], [/Faltou "await"/, 'await sleep_ms'], [/while True/, 'while True'], [/1110/, 'velocidade'], [/aberto e nunca fechado/, 'parêntese'], [/runloop\.run/, 'runloop.run']]) ok(re.test(tp), 'Python: ' + m);
// otimizações
const otim = (tipo, f) => C.otimizar(tipo, f, robo).map(p => p.texto).join(' | ');
let o1 = otim('js', 'async function principal(robo) { while (true) { if (robo.veLinha("m")) robo.motores(28, 28); else robo.motores(28, 5); robo.mostrar(28 + 28); await robo.esperar(0.01); } }');
console.log(o1);
ok(/sensor\(es\) de cor que o programa não usa/.test(o1) && /distância/.test(o1) && /garra/.test(o1), 'otimizar JS: hardware não usado');
ok(/liga e desliga/.test(o1) && /número 28 aparece 5/.test(o1), 'otimizar JS: veLinha sem posLinha e número repetido');
const modeloObr = core.exemplo('obr', robo);
const oObr = C.otimizar('blocos', modeloObr, robo);
console.log('otimizar blocos OBR:', oObr.map(p => p.texto).join(' | ') || '(nada)');
ok(oObr.every(p => !/não usa/.test(p.texto) || /garra/.test(p.texto)), 'otimizar: exemplo OBR usa os sensores que tem (só sobra garra)');
ok(C.otimizar('js', '', robo).length === 0 && C.otimizar('blocos', { vars: [], funcs: [], main: [] }, robo).length === 0, 'otimizar: código vazio não gera sugestões');
const oPy = C.otimizar('py', 'import runloop\nasync def main():\n    while True:\n        await runloop.sleep_ms(300)\n', robo).map(p => p.texto).join(' | ');
ok(/300 ms/.test(oPy), 'otimizar Python: espera longa no laço: ' + oPy);
console.log(falhas ? 'FALHAS ' + falhas : 'tudo certo');
process.exit(falhas ? 1 : 0);
