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
    pg.click('.abas button[data-aba=codigo]'); pg.wait_for_timeout(300)
    t = pg.inner_text('#v-codigo')
    ok('ERROS' in t.upper() and 'SUGESTÕES DE MELHORIA' in t.upper(), 'analisador: três grupos presentes')
    ok(pg.locator('#cd-resumo').count() == 1, 'resumo presente')
    print(pg.inner_text('#cd-resumo'))
    # blocos vazios -> erro
    pg.evaluate("OficinaOBR.estado.programa = { vars: ['valor'], funcs: [], main: [] }; OficinaOBR.aoMudar('programa')"); pg.wait_for_timeout(200)
    ok('vazio' in pg.inner_text('#v-codigo'), 'programa em blocos vazio: aviso')
    # exemplo OBR em blocos: sem erros
    pg.evaluate("OficinaOBR.TELAS.blocos.carregarExemplo('obr')"); pg.click('.abas button[data-aba=codigo]'); pg.wait_for_timeout(300)
    ok('Nenhum erro nem falha' in pg.inner_text('#cd-resumo'), 'exemplo OBR sem erro: ' + pg.inner_text('#cd-resumo'))
    # JavaScript com problemas
    pg.evaluate("OficinaOBR.estado.academia.js = `async function principal(robo) {\n  while (true) {\n    robo.mover(150);\n    robo.nao_existe();\n    const x = 3 / 0;\n  }\n}\n`; OficinaOBR.salvarLocal()")
    pg.select_option('#cd-fonte', 'js'); pg.wait_for_timeout(300)
    t = pg.inner_text('#v-codigo')
    ok('Divisão por zero' in t and 'não existe' in t, 'JS com problemas: erros listados')
    ok(pg.locator('#cd-codigo .lin.erro').count() >= 1, 'linhas com erro marcadas: %d' % pg.locator('#cd-codigo .lin.erro').count())
    print(pg.inner_text('#cd-resumo'))
    pg.screenshot(path=out + '/cod1.png', full_page=True)
    pg.click('#v-codigo li.clic >> nth=0'); pg.wait_for_timeout(400)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'academia' and pg.locator('#ac-js-codigo').count() == 1, 'clicar no erro abre o editor JS')
    sel = pg.evaluate("(() => { const t = document.querySelector('#ac-js-codigo'); return t.value.slice(t.selectionStart, t.selectionEnd); })()")
    ok(len(sel) > 0, 'linha selecionada no editor: ' + repr(sel))
    # Python
    pg.click('.abas button[data-aba=codigo]'); pg.select_option('#cd-fonte', 'py'); pg.wait_for_timeout(300)
    ok('vazio' in pg.inner_text('#v-codigo'), 'Python vazio: aviso')
    pg.evaluate("OficinaOBR.estado.academia.py = OficinaOBR.gerarSpike(OficinaOBR.estado.robo, OficinaOBR.estado.programa)"); pg.select_option('#cd-fonte', 'blocos'); pg.select_option('#cd-fonte', 'py'); pg.wait_for_timeout(300)
    ok('Sem erros' in pg.inner_text('#v-codigo') or 'Nenhum erro' in pg.inner_text('#cd-resumo'), 'Python gerado sem erro')
    # execução recente
    pg.evaluate("OficinaOBR.Registro.adicionar(OficinaOBR.Diag.um(OficinaOBR.clonar(OficinaOBR.estado.robo), OficinaOBR.clonar(OficinaOBR.PISTAS.volta), OficinaOBR.estado.programa, 1, { ruido: false, rotulo: 'teste' }))")
    pg.click('.abas button[data-aba=codigo]'); pg.wait_for_timeout(300)
    ok(pg.locator('#cd-replay').count() == 1, 'cruza com a última execução simulada (botão Replay)')
    pg.click('#cd-replay'); pg.wait_for_timeout(400)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'replay', 'Replay abre')
    # exportar
    pg.click('.abas button[data-aba=codigo]'); pg.wait_for_timeout(300)
    ok(pg.locator('#cd-exportar').count() == 1 and pg.locator('#cd-copiar').count() == 1, 'botões de exportar presentes')
    b.close()
print('erros:', erros)
