// Executor de Python: linguagem (valores, comandos, erros) e programas do SPIKE rodando no robô simulado.
const ctx = require('./contexto.mjs');
const { Sim, core, clonar, verificarPython, analisarSintaxe } = ctx;
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };

const robo0 = () => core.CHASSIS.resgate.fazer();
/* roda um programa Python solto (sem pista de pontos) até ele terminar */
function py(cod, max = 20) {
  const sim = new Sim(robo0(), clonar(core.PISTAS.volta), { vars: [], funcs: [], main: [], py: cod }, { livre: true });
  while (!sim.programaFim && sim.t < max) sim.step(0.005);
  return { sim, logs: sim.logs, erro: sim.erroPrograma, fim: sim.programaFim, t: sim.t };
}
const saida = cod => { const r = py(cod); return r.erro ? 'ERRO ' + r.erro : r.logs.join('|'); };
const igual = (cod, esperado, msg) => { const s = saida(cod); ok(s === esperado, msg + (s === esperado ? '' : '  -> ' + JSON.stringify(s) + ' (esperado ' + JSON.stringify(esperado) + ')')); };
const erro = (cod, re, msg) => { const s = saida(cod); ok(re.test(s), msg + (re.test(s) ? '' : '  -> ' + JSON.stringify(s))); };

// 1) números e texto
igual('print(1 + 2 * 3, 7 // 2, -7 // 2, 7 % 3, -7 % 3, 2 ** 10, 7 / 2)', '7 3 -4 1 2 1024 3.5', 'aritmética: precedência, // e % como no Python');
igual('print(round(2.5), round(3.5), round(-0.5), round(2.675, 2), round(0.125, 2), round(0.375, 2), round(-1.5), round(1234, -2), int(-3.9), abs(-4), min(3, 1, 2), max([4, 9, 2]), sum([1, 2, 3]))', '2 4 0 2.67 0.12 0.38 -2 1200 -3 4 1 9 6', 'round (arredonda para o par), int, abs, min, max, sum');
igual('print("a" + "b", "ab" * 3, [1] * 2 + [3], (1, 2) + (3,), "x" in "oxo", 3 in [1, 2, 3], 4 not in (1, 2))', 'ab ababab [1, 1, 3] (1, 2, 3) True True True', 'operadores em texto, listas e tuplas');
igual('print(1 < 2 < 3, 1 < 2 > 3, 1 == 1.0, None is None, not 0, 0 or "x", 1 and 2, [] or None)', 'True False True True True x 2 None', 'comparações em cadeia, and/or devolvem o valor');
igual('x = 5\nprint(f"x={x} dobro={x * 2:.1f} {x:>4}|{x!r}|{{ok}}", "{} e {:03d}".format("a", 7), "%d-%s-%.2f" % (3, "z", 1.005))', 'x=5 dobro=10.0    5|5|{ok} a e 007 3-z-1.00', 'f-string, format e % no texto');
igual('s = " Robo Astro "\nprint(s.strip().upper(), s.split(), "-".join(["a", "b"]), "abc".replace("b", "X"), "abc".startswith("ab"), len(s))', 'ROBO ASTRO [\'Robo\', \'Astro\'] a-b aXc True 12', 'métodos de texto');

// 2) comandos
igual('t = 0\nfor i in range(5):\n    if i == 1:\n        continue\n    if i == 4:\n        break\n    t += i\nelse:\n    t = -1\nprint(t)', '5', 'for com continue e break (o else não roda após break)');
igual('n = 0\nwhile n < 3:\n    n += 1\nelse:\n    print("fim", n)', 'fim 3', 'while com else');
igual('def f(a, b=2, *r):\n    return a + b + len(r)\nprint(f(1), f(1, 5), f(1, 2, 3, 4), f(b=1, a=0))', '3 6 5 1', 'funções: padrão, *args e argumentos por nome');
igual('def fat(n):\n    return 1 if n < 2 else n * fat(n - 1)\nprint(fat(10))', '3628800', 'recursão');
igual('c = 0\ndef inc():\n    global c\n    c += 1\ninc(); inc()\nprint(c)', '2', 'global');
erro('c = 0\ndef inc():\n    c += 1\ninc()', /UnboundLocalError.*global c.*linha 3/, 'sem "global": UnboundLocalError com a dica e a linha');
igual('def conta():\n    n = 0\n    def mais():\n        nonlocal n\n        n += 1\n        return n\n    mais(); return mais()\nprint(conta())', '2', 'nonlocal e função dentro de função');
igual('a, b = 1, 2\na, b = b, a\nx = [1, 2, 3]\nx[0], x[-1] = x[-1], x[0]\nprint(a, b, x, x[1:], x[::-1], x[-2:])', '2 1 [3, 2, 1] [2, 1] [1, 2, 3] [2, 1]', 'atribuição múltipla, índice negativo e fatias');
igual('print([i * i for i in range(6) if i % 2 == 0], sum(i for i in range(4)), [(a, b) for a in range(2) for b in "xy"])', "[0, 4, 16] 6 [(0, 'x'), (0, 'y'), (1, 'x'), (1, 'y')]", 'compreensões de lista e expressão geradora');
igual('d = {"a": 1}\nd["b"] = 2\nd["a"] += 10\nprint(d, d.get("z", 0), "a" in d, len(d), sorted(d.keys()), list(d.items()))', "{'a': 11, 'b': 2} 0 True 2 ['a', 'b'] [('a', 11), ('b', 2)]", 'dicionários');
igual('l = [3, 1, 2]\nl.append(0); l.sort(); l2 = sorted(l, key=lambda v: -v)\nprint(l, l2, l.pop(), l.index(2), list(enumerate("ab")), list(zip([1, 2], "xy")))', "[0, 1, 2] [3, 2, 1, 0] 3 2 [(0, 'a'), (1, 'b')] [(1, 'x'), (2, 'y')]", 'listas: sort, key, pop (print mostra a lista já sem o último), enumerate, zip, lambda');

// 3) erros e exceções
igual('try:\n    1 / 0\nexcept ZeroDivisionError as e:\n    print("pegou", e)\nfinally:\n    print("fim")', 'pegou divisão por zero|fim', 'try/except/finally');
igual('class Fim(Exception):\n    pass\ntry:\n    raise Fim("acabou")\nexcept Exception as e:\n    print(type(e).__name__, e, e.args)', "Fim acabou ('acabou',)", 'exceção própria que herda de Exception');
igual('def f():\n    try:\n        return 1\n    finally:\n        print("limpa")\nprint(f())', 'limpa|1', 'finally roda depois de return');
igual('try:\n    x = [1][5]\nexcept (KeyError, IndexError):\n    print("indice")\ntry:\n    {}["k"]\nexcept KeyError as e:\n    print("chave", e)', "indice|chave 'k'", 'IndexError e KeyError');
erro('print(nao_existe)', /NameError.*nao_existe.*linha 1/, 'nome que não existe: NameError com linha');
erro('x = 1\nprint(x + "a")', /TypeError.*int.*str.*linha 2/, 'int + str: TypeError com a linha');
erro('x = 10 / 0', /ZeroDivisionError.*linha 1/, 'divisão por zero sem tratar vira erro do programa');
erro('while True:\n    pass', /RuntimeError.*laço sem devolver o controle.*await/, 'laço sem await é barrado (não trava a tela)');
erro('def f(n):\n    return f(n + 1)\nf(0)', /RecursionError/, 'recursão sem fim vira RecursionError');
erro('import numpy', /ImportError.*numpy/, 'import de módulo que não existe');
erro('from hub import botao', /ImportError.*botao/, 'import de nome que não existe');
erro('assert 1 == 2, "nao bate"', /AssertionError.*nao bate/, 'assert');

// 4) classes
igual('class A:\n    def __init__(self, v):\n        self.v = v\n    def dobro(self):\n        return self.v * 2\nclass B(A):\n    def dobro(self):\n        return super().dobro() + 1\nprint(A(4).dobro(), B(4).dobro(), isinstance(B(1), A))', '8 9 True', 'classes, herança, super() e isinstance');
igual('class P:\n    def __str__(self):\n        return "ponto"\nprint(P(), str(P()), [1])', 'ponto ponto [1]', '__str__ de classe do programa');

// 5) tempo e await
{
  const r = py('from hub import port\nimport runloop\nasync def main():\n    await runloop.sleep_ms(1500)\n    print("depois")\nrunloop.run(main())');
  ok(r.logs.join('|') === 'depois' && r.t > 1.49 && r.t < 1.6, 'await runloop.sleep_ms(1500) espera 1,5 s do simulador (t = ' + r.t.toFixed(3) + ')');
}
igual('import runloop\nasync def dobra(x):\n    await runloop.sleep_ms(10)\n    return x * 2\nasync def main():\n    a = await dobra(2)\n    b = await dobra(a) + await dobra(1)\n    print(a, b)\nrunloop.run(main())', '4 10', 'async def que devolve valor; vários await na mesma expressão');
{
  const r = py('import runloop\nasync def main():\n    runloop.sleep_ms(100)\n    print("x")\nrunloop.run(main())');
  ok(/faltou "await"/.test(r.logs.join('|')), 'sleep_ms sem await dá um aviso no monitor: ' + r.logs.join('|'));
}
{
  const r = py('import runloop\nasync def main():\n    n = 0\n    while True:\n        n += 1\n        await runloop.sleep_ms(10)\n        if n == 3:\n            raise SystemExit\nrunloop.run(main())\nprint("nunca")');
  ok(r.fim && !r.erro && r.logs.length === 0, 'raise SystemExit encerra o programa sem erro');
}
{
  const r = py('import runloop\nawait runloop.sleep_ms(1)');
  ok(/SyntaxError.*await/.test(r.erro || ''), '"await" fora de async def é erro de sintaxe: ' + r.erro);
}
{
  const e = verificarPython('with open("a") as f:\n    pass');
  ok(e && e.naoSuportado && e.linha === 1 && /with/.test(e.mensagem), 'construção fora do subconjunto é marcada como não suportada: ' + (e && e.message));
  const e2 = verificarPython('x = (1,\ny = 2');
  ok(e2 && e2.linha >= 1 && /SyntaxError/.test(e2.message), 'erro de sintaxe tem linha: ' + (e2 && e2.message));
  ok(verificarPython('def f():\n    return 1\n') === null, 'código certo não tem erro');
  const e3 = verificarPython('if True:\n    x = 1\n  y = 2');
  ok(e3 && /IndentationError/.test(e3.message), 'indentação inconsistente: ' + (e3 && e3.message));
}

// 6) o robô: sensores e motores pelo módulo do SPIKE
{
  const robo = robo0(), gen = core.gerarSpike(robo, core.exemplo('obr', robo));
  const pe = gen.match(/MOTOR_E = port\.(\w)/)[1], pd = gen.match(/MOTOR_D = port\.(\w)/)[1];
  const prog = `from hub import port, motion_sensor
import motor, runloop
async def main():
    motor.run(port.${pe}, 500)
    motor.run(port.${pd}, -500)
    await runloop.sleep_ms(1000)
    print(motor.relative_position(port.${pe}), motor.relative_position(port.${pd}), motor.velocity(port.${pe}), motor.velocity(port.${pd}))
    motor.stop(port.${pe}); motor.stop(port.${pd})
    await runloop.sleep_ms(500)
    print(motor.velocity(port.${pe}), motion_sensor.tilt_angles()[0], motion_sensor.tilt_angles()[1])
    motor.reset_relative_position(port.${pe}, 0)
    print(motor.relative_position(port.${pe}))
runloop.run(main())`;
  const r = py(prog);
  console.log('     ' + r.logs.join(' | '), r.erro || '');
  const [l1, l2, l3] = r.logs.map(x => x.split(' ').map(Number));
  ok(!r.erro && l1[0] > 250 && l1[0] < 700 && l1[1] < -250 && l1[1] > -700 && l1[2] > 250 && l1[3] < -250, 'motor.run: esquerdo positivo, direito negativo andam para a frente; relative_position e velocity respondem');
  ok(l2 && l2[0] === 0 && l2[1] === 0 && l2[2] === 0, 'motor.stop para o robô; tilt_angles em terreno plano fica em zero');
  ok(l3 && l3[0] === 0, 'reset_relative_position zera a contagem');
  erro('import motor\nfrom hub import port\nmotor.run(port.F, 100)', /OSError.*porta F/, 'motor numa porta vazia: OSError com a porta');
  erro('import motor\nmotor.run(None, 100)', /TypeError.*None/, 'porta None (sem porta livre) é TypeError');
  erro('import motor\nfrom hub import port\nmotor.run_to_absolute_position(port.A, 10, 100)', /NotImplementedError.*run_to_absolute_position/, 'função do SPIKE que o simulador ainda não tem avisa claramente');
}

// 7) o programa gerado para o hub roda no simulador e faz o mesmo que os blocos
function rodar(chassi, pista, ex, py_) {
  const robo = core.CHASSIS[chassi].fazer(), p = core.exemplo(ex, robo);
  const prog = py_ ? { vars: [], funcs: [], main: [], py: core.gerarSpike(robo, p) } : p;
  const sim = new Sim(robo, clonar(core.PISTAS[pista]), prog);
  while (!sim.fim && !sim.falha && sim.t < 120) sim.step(0.005);
  return sim;
}
for (const [ch, pi, ex] of [['resgate', 'obr', 'obr'], ['resgate', 'curvas', 'obr'], ['resgate', 'rampas', 'obr'], ['resgate', 'rampas', 'prop'], ['basico', 'volta', 'simples'], ['quatro', 'rampas', 'prop']]) {
  const b = rodar(ch, pi, ex, false), p = rodar(ch, pi, ex, true);
  const rel = s => s.pontos + '/' + s.pontosMax + ' fim=' + s.fim + ' falha=' + s.falha + ' t=' + s.t.toFixed(1);
  console.log('     blocos: ' + rel(b) + '   python: ' + rel(p) + (p.erroPrograma ? '  ERRO ' + p.erroPrograma : ''));
  ok(!p.erroPrograma && p.pontos === b.pontos && p.fim === b.fim && !!p.falha === !!b.falha && Math.abs(p.t - b.t) < 3, 'código gerado (' + ch + ', ' + pi + ', ' + ex + ') dá o mesmo resultado dos blocos');
}
{
  const robo = core.CHASSIS.resgate.fazer();
  const r = rodar('resgate', 'obr', 'obr', true);
  ok(r.pontos === 180 && r.pontosMax === 180, 'percurso OBR em Python: 180 de 180 pontos');
  void robo;
}

// 8) todos os chassis seguem a linha com o código gerado (sensores LEGO e MATRIX, 2 ou 4 motores, esteiras)
for (const ch of Object.keys(core.CHASSIS)) {
  const feito = py_ => {
    const robo = core.CHASSIS[ch].fazer(), p = core.exemplo('prop', robo);
    const sim = new Sim(robo, clonar(core.PISTAS.volta), py_ ? { vars: [], funcs: [], main: [], py: core.gerarSpike(robo, p) } : p);
    while (!sim.fim && !sim.falha && sim.t < 90 && sim.voltas < 2) sim.step(0.005);
    return sim;
  };
  const b = feito(false), p = feito(true);
  console.log('     ' + ch + ': blocos voltas=' + b.voltas + ' t=' + b.t.toFixed(1) + '   python voltas=' + p.voltas + ' t=' + p.t.toFixed(1) + (p.erroPrograma ? ' ERRO ' + p.erroPrograma : ''));
  ok(!p.erroPrograma && p.voltas === b.voltas && !p.falha === !b.falha && Math.abs(p.t - b.t) < 4, 'chassi ' + ch + ': o Python gerado completa as mesmas voltas dos blocos');
}

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes de Python passaram.');
process.exit(falhas ? 1 : 0);
