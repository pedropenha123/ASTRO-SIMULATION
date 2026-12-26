# Python no simulador: guia da Academia, erros no monitor, uso nas outras abas e na Competição.
import sys, os, tempfile
from playwright.sync_api import sync_playwright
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
    pg.evaluate("OficinaOBR.TELAS.blocos.carregarExemplo('obr')")
    pg.click('.abas button[data-aba=academia]'); pg.click('#ac-guia-py'); pg.wait_for_timeout(200)
    aviso = pg.inner_text('#ac-py-aviso')
    ok('Roda:' in aviso and 'Não roda:' in aviso and 'não prova' in aviso, 'o aviso diz o que roda, o que não roda e que o hub real precisa de teste')
    ok(pg.locator('#ac-py-rodar').count() == 1 and pg.locator('#ac-py-pista').count() == 1, 'guia Python tem o cartão "Testar no simulador"')

    # código gerado a partir dos blocos roda no simulador e faz os 180 pontos da pista da OBR
    pg.click('#ac-py-gerar'); pg.wait_for_timeout(300)
    pg.select_option('#ac-py-pista', 'obr')
    pg.click('#ac-py-rodar'); pg.wait_for_function("document.querySelector('#ac-py-rodar') && !document.querySelector('#ac-py-rodar').disabled", timeout=120000)
    t = pg.inner_text('#v-academia')
    ok('180 de 180' in t and 'último teste' in t.lower(), 'Python gerado dos blocos faz 180 de 180 na pista da OBR')
    ok(pg.locator('#ac-py-erro').count() == 0, 'sem erro no programa')
    ok(pg.locator('#ac-py-replay').count() == 1, 'botão "Abrir no Replay" aparece')
    pg.screenshot(path=out + '/python-academia.png', full_page=True)

    # usar nas outras abas
    pg.click('#ac-py-usar'); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.fonteProg") == 'py', 'usar o código nas outras abas troca a fonte para Python')
    pg.click('.abas button[data-aba=programar]') if pg.locator('.abas button[data-aba=programar]').is_visible() else None
    pg.evaluate("OficinaOBR.abrirAba('pista')"); pg.wait_for_timeout(300)
    ok(pg.input_value('#fonte-prog') == 'py', 'a Pista mostra "Programa: Python"')
    ok(pg.evaluate("!!OficinaOBR.TELAS.pista.simAtual().prog.py"), 'a simulação da Pista foi refeita com o código Python (não ficou com os blocos antigos)')

    # Competição com Python: rodada completa e registro com o nome do programa
    pg.evaluate("OficinaOBR.abrirAba('competicao')"); pg.wait_for_timeout(300)
    ok(pg.input_value('#comp-fonte') == 'py', 'a Competição também usa Python')
    pg.select_option('#comp-prova', 'p:obr')
    pg.click('#comp-rapida')
    pg.wait_for_function("document.querySelectorAll('#comp-relatorio table.tab tbody tr').length >= 1", timeout=240000); pg.wait_for_timeout(300)
    rel = pg.inner_text('#comp-relatorio')
    ok('180' in rel, 'Competição: a rodada em Python marca 180 pontos')
    ok(pg.evaluate("OficinaOBR.Registro.carregar().slice(-1)[0].programa.tipo") == 'python', 'o registro guarda que o programa era Python')

    # erro em tempo de execução vai para o monitor com o nome do erro e a linha
    pg.evaluate("OficinaOBR.abrirAba('academia')"); pg.click('#ac-guia-py'); pg.wait_for_timeout(200)
    pg.fill('#ac-py-codigo', 'import runloop\nasync def principal():\n    await runloop.sleep_ms(100)\n    x = 10 / 0\nrunloop.run(principal())\n'); pg.wait_for_timeout(500)
    pg.select_option('#ac-py-pista', 'volta')
    pg.click('#ac-py-rodar'); pg.wait_for_function("document.querySelector('#ac-py-rodar') && !document.querySelector('#ac-py-rodar').disabled", timeout=120000)
    ok(pg.locator('#ac-py-erro').count() == 1 and 'ZeroDivisionError' in pg.inner_text('#ac-py-erro') and 'linha 4' in pg.inner_text('#ac-py-erro'), 'erro do programa: ZeroDivisionError com a linha 4: ' + (pg.inner_text('#ac-py-erro') if pg.locator('#ac-py-erro').count() else '-'))

    # erro de sintaxe e recurso fora do subconjunto: acusados antes de rodar
    pg.fill('#ac-py-codigo', 'def f(:\n    pass\n'); pg.wait_for_timeout(500)
    ok('SyntaxError' in pg.inner_text('#ac-py-analise'), 'análise mostra SyntaxError do analisador de verdade')
    pg.click('#ac-py-rodar'); pg.wait_for_timeout(300)
    ok(pg.is_enabled('#ac-py-rodar') and 'último teste' in pg.inner_text('#v-academia').lower(), 'código com erro de sintaxe não roda (o último teste continua o anterior)')
    pg.fill('#ac-py-codigo', 'with open("x") as f:\n    pass\n'); pg.wait_for_timeout(500)
    ok('simulador não executa' in pg.inner_text('#ac-py-analise'), 'construção fora do subconjunto é avisada na análise')

    # modelo simples com as portas do robô
    pg.click('#ac-py-modelo'); pg.wait_for_timeout(300)
    ok('ESQ = port.' in pg.input_value('#ac-py-codigo'), 'modelo simples usa as portas do robô atual')
    pg.select_option('#ac-py-pista', 'volta')
    pg.click('#ac-py-rodar'); pg.wait_for_function("document.querySelector('#ac-py-rodar') && !document.querySelector('#ac-py-rodar').disabled", timeout=120000)
    ok(pg.locator('#ac-py-erro').count() == 0 and 'terminou' in pg.inner_text('#ac-py-monitor'), 'modelo simples roda e escreve "terminou" no monitor')

    # persistência
    pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(600)
    ok(pg.evaluate("OficinaOBR.estado.fonteProg") == 'py', 'a escolha "Python" persiste ao recarregar')
    b.close()
print('erros:', erros)
sys.exit(1 if erros else 0)
