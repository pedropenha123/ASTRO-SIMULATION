from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
url = (Path(__file__).resolve().parents[2] / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.click('.abas button[data-aba=academia]'); pg.wait_for_timeout(300)
    ok(pg.locator('.guias button').count() == 5, 'academia: 5 guias')
    ok(pg.locator('#v-academia .lista-sel button').count() == 5, 'academia: 5 desafios na lista')
    # desafio com o programa padrão (proporcional) na pista de curvas: não deve atender
    pg.click('#ac-des-rodar'); pg.wait_for_function("document.querySelector('#ac-des-rodar') && !document.querySelector('#ac-des-rodar').disabled", timeout=60000)
    t = pg.inner_text('#v-academia')
    ok('não atende' in t.lower(), 'seguidor proporcional não atende "curvas e gaps"')
    # carrega o exemplo OBR em blocos
    pg.evaluate("OficinaOBR.TELAS.blocos.carregarExemplo('obr')"); pg.click('.abas button[data-aba=academia]'); pg.wait_for_timeout(300)
    for d, esperado in [('curvas', 'chegou'), ('obr', '180 de 180'), ('rampas', 'chegou'), ('desvio', '0 colisão')]:
        pg.click('#ac-des-' + d); pg.wait_for_timeout(100)
        pg.click('#ac-des-rodar'); pg.wait_for_function("!document.querySelector('#ac-des-rodar').disabled", timeout=90000)
        t = pg.inner_text('#v-academia')
        ok('atende todos os critérios' in t.lower().replace('não atende todos', ''), f'blocos OBR atende "{d}"')
        ok(esperado in t, f'  mede "{esperado}" em {d}')
    pg.screenshot(path=out + '/acad1.png', full_page=True)
    # replay a partir do desafio
    pg.click('#ac-des-replay'); pg.wait_for_timeout(500)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'replay', 'Replay abre a partir do desafio')
    pg.click('.abas button[data-aba=academia]'); pg.wait_for_timeout(300)
    # histórico recebeu as execuções da academia
    n = pg.evaluate("OficinaOBR.Registro.carregar().filter(r => r.contexto === 'academia').length")
    ok(n >= 5, f'execuções da academia no histórico: {n}')
    # resgate com blocos de linha: reprovado e avisa
    pg.click('#ac-des-resgate'); pg.wait_for_timeout(100)
    ok('Programas em blocos que seguem linha' in pg.inner_text('#v-academia'), 'aviso de resgate com blocos')
    pg.click('#ac-des-dica'); ok(pg.locator('#ac-des-dica-texto').count() == 1, 'dica aparece')
    # carrega o modelo de resgate em JS e usa nas outras abas
    pg.click('#ac-guia-js'); pg.wait_for_timeout(200)
    pg.select_option('#ac-js-modelo', 'resgate'); pg.wait_for_timeout(100)
    pg.click('#ac-js-carregar'); pg.wait_for_timeout(200)
    ok('PARAR_A' in pg.input_value('#ac-js-codigo'), 'modelo de resgate carregado no editor')
    ok(pg.locator('#ac-js-desfazer:not([disabled])').count() == 1, 'desfazer troca habilitado')
    ok('Nenhum problema' in pg.inner_text('#ac-js-analise'), 'análise do modelo: sem problemas: ' + pg.inner_text('#ac-js-analise')[:200])
    pg.click('#ac-js-usar'); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.fonteProg") == 'js', 'fonte do programa = js')
    pg.click('#ac-js-pista'); pg.select_option('#ac-js-pista', 'resgate')
    pg.click('#ac-js-rodar'); pg.wait_for_function("!document.querySelector('#ac-js-rodar').disabled", timeout=60000)
    t = pg.inner_text('#v-academia')
    ok('Último teste' in t and 'Resgate completo' in t or 'Programa terminou' in t, 'teste do modelo de resgate rodou: ' + t[t.find('ÚLTIMO TESTE') if 'ÚLTIMO TESTE' in t else t.find('Último teste'):][:200].replace('\n', ' | '))
    ok(pg.locator('#ac-js-replay').count() == 1, 'botão Replay do teste JS')
    pg.screenshot(path=out + '/acad2.png', full_page=True)
    # desafio de resgate com o JS
    pg.click('#ac-guia-desafios'); pg.click('#ac-des-resgate'); pg.wait_for_timeout(100)
    pg.click('#ac-des-rodar'); pg.wait_for_function("!document.querySelector('#ac-des-rodar').disabled", timeout=90000)
    t = pg.inner_text('#v-academia')
    ok('atende todos os critérios' in t.lower().replace('não atende todos', ''), 'JS resgate atende o desafio de resgate')
    # código com laço sem fim: vira erro, não trava
    pg.click('#ac-guia-js'); pg.wait_for_timeout(200)
    pg.fill('#ac-js-codigo', 'async function principal(robo) {\n  while (true) {\n    robo.mover(30);\n  }\n}\n'); pg.wait_for_timeout(500)
    t = pg.inner_text('#ac-js-analise')
    ok('await' in t, 'análise acusa laço sem await: ' + t[:160].replace('\n', ' | '))
    pg.click('#ac-js-rodar'); pg.wait_for_function("!document.querySelector('#ac-js-rodar').disabled", timeout=30000)
    ok('Erro no programa' in pg.inner_text('#v-academia'), 'laço sem fim vira erro explicado')
    # linha clicável no analisador seleciona no editor
    pg.click('#ac-js-analise li.clic >> nth=0'); 
    sel = pg.evaluate("(() => { const t = document.querySelector('#ac-js-codigo'); return t.value.slice(t.selectionStart, t.selectionEnd); })()")
    ok(len(sel) > 0, 'clicar no aviso seleciona a linha: ' + repr(sel))
    # exercícios
    pg.click('#ac-guia-exercicios'); pg.wait_for_timeout(200)
    ok(pg.locator('#v-academia .lista-sel button').count() == 7, '7 exercícios')
    pg.click('#ac-ex-testar'); pg.wait_for_timeout(200)
    ok('testes passaram' in pg.inner_text('#v-academia') and 'Todos os' not in pg.inner_text('#ac-ex-res'), 'modelo inicial não passa')
    pg.fill('#ac-ex-codigo', 'function limitar(x, minimo, maximo) {\n  return Math.max(minimo, Math.min(maximo, x));\n}\n'); 
    pg.click('#ac-ex-testar'); pg.wait_for_timeout(200)
    ok('Todos os 4 testes passaram' in pg.inner_text('#ac-ex-res'), 'solução passa nos testes')
    pg.click('#ac-ex-posicao'); pg.fill('#ac-ex-codigo', 'function posicaoLinha(luzes) { while (true) {} }'); pg.click('#ac-ex-testar'); pg.wait_for_timeout(500)
    ok('não termina' in pg.inner_text('#ac-ex-res').lower() or 'Laço que não termina' in pg.inner_text('#ac-ex-res'), 'laço infinito no exercício vira erro')
    pg.click('#ac-ex-solucao'); ok(pg.locator('#ac-ex-sol pre').count() == 1, 'mostrar solução')
    pg.screenshot(path=out + '/acad3.png', full_page=True)
    # persistência
    pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_timeout(600)
    ok(pg.evaluate("OficinaOBR.estado.academia.exercicios.limitar").startswith('function limitar'), 'código do exercício persistiu')
    ok(pg.evaluate("OficinaOBR.estado.fonteProg") == 'js', 'fonte js persistiu')
    # Python
    pg.click('.abas button[data-aba=academia]'); pg.click('#ac-guia-py'); pg.wait_for_timeout(200)
    ok(pg.locator('#ac-py-aviso').count() == 1, 'aviso: o subconjunto de Python que o simulador roda e o que fica de fora')
    pg.click('#ac-py-gerar'); pg.wait_for_timeout(300)
    cod = pg.input_value('#ac-py-codigo')
    ok('runloop' in cod, 'Python gerado do robô atual')
    print(pg.inner_text('#ac-py-analise')[:300].replace('\n', ' | '))
    pg.fill('#ac-py-codigo', 'def main()\n    motor.run(port.A, 2000)\n'); pg.wait_for_timeout(500)
    t = pg.inner_text('#ac-py-analise')
    ok('ERRO' in t.upper() and ('dois pontos' in t.lower() or ':' in t), 'Python com erro de sintaxe é acusado: ' + t[:200].replace('\n', ' | '))
    pg.screenshot(path=out + '/acad4.png', full_page=True)
    # Blocos e algoritmos
    pg.click('#ac-guia-blocos'); pg.wait_for_timeout(200)
    pg.click('#ac-bl-obr'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.programa.funcs.map(f => f.nome).includes('desviar')") and pg.evaluate("OficinaOBR.estado.fonteProg") == 'blocos', 'exemplo OBR em blocos carregado pela Academia')
    pg.click('#ac-js-pid'); pg.wait_for_timeout(300)
    ok('kd' in pg.input_value('#ac-js-codigo'), 'modelo PID carregado e guia JS aberta')
    pg.click('#ac-guia-blocos'); pg.screenshot(path=out + '/acad5.png', full_page=True)
    b.close()
print('erros:', erros)
