import sys, json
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
    # programa OBR de exemplo e robô com bico, para a prova completa
    pg.click('.abas button[data-aba=programar]'); pg.wait_for_timeout(200)
    pg.select_option('#exemplos', 'obr'); pg.wait_for_timeout(300)
    # ---- Competição
    pg.click('.abas button[data-aba=competicao]'); pg.wait_for_timeout(400)
    ok(pg.locator('#comp-arena').count() == 1, 'competição: arena existe')
    pg.screenshot(path=out + '/comp0.png')
    pg.select_option('#comp-prova', 'p:obr')
    pg.fill('#comp-rodadas', '2'); pg.dispatch_event('#comp-rodadas', 'change')
    pg.click('#comp-rapida')
    pg.wait_for_selector('#comp-relatorio table', timeout=60000)
    txt = pg.inner_text('#comp-relatorio')
    print(txt[:600].replace('\n', ' | '))
    ok('180' in txt, 'competição: 180 pontos aparece no relatório')
    pg.screenshot(path=out + '/comp1.png', full_page=True)
    # ---- Replay
    pg.click('#comp-relatorio button:has-text("Replay") >> nth=0'); pg.wait_for_timeout(600)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'replay', 'replay abriu pelo relatório')
    ok(pg.locator('#rp-arena').count() == 1, 'replay: arena existe')
    pg.screenshot(path=out + '/rep0.png', full_page=True)
    pg.click('#rp-play'); pg.select_option('#rp-vel', '8'); pg.wait_for_timeout(2500)
    t1 = pg.inner_text('#rp-tempo'); print('replay tempo', t1)
    pg.click('#rp-play'); pg.wait_for_timeout(100)
    for T in ['12','30','45']:
        pg.fill('#rp-slider', T); pg.dispatch_event('#rp-slider', 'input'); pg.wait_for_timeout(120)
        print('  t=%s decisão: %s | %s' % (T, pg.inner_text('#rp-decisao'), pg.inner_text('#rp-seq')))
    pg.fill('#rp-slider', '30'); pg.dispatch_event('#rp-slider', 'input'); pg.wait_for_timeout(200)
    print('decisão:', pg.inner_text('#rp-decisao'))
    ok(pg.inner_text('#rp-decisao') != '', 'replay: mostra o bloco em execução')
    pg.screenshot(path=out + '/rep1.png', full_page=True)
    # ---- Desempenho
    pg.click('.abas button[data-aba=desempenho]'); pg.wait_for_timeout(500)
    ok(pg.locator('#dp-corpo table').count() >= 2, 'desempenho: tabelas')
    pg.locator('#dp-corpo input[type=checkbox]').nth(0).click(); pg.locator('#dp-corpo input[type=checkbox]').nth(1).click(); pg.wait_for_timeout(300)
    ok('comparação entre execuções' in pg.inner_text('#dp-corpo').lower(), 'desempenho: comparação aparece com 2 selecionadas')
    pg.screenshot(path=out + '/desemp1.png', full_page=True)
    b.close()
print('erros:', erros)
