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
    pg.click('.abas button[data-aba=programar]'); pg.wait_for_timeout(200)
    pg.select_option('#exemplos', 'obr'); pg.wait_for_timeout(300)
    pg.click('.abas button[data-aba=diagnostico]'); pg.wait_for_timeout(400)
    pg.click('#dg-e-todos'); pg.wait_for_timeout(1500)
    txt = pg.inner_text('#dg-ensaios')
    print(txt[:900].replace('\n', ' | '))
    for k in ['MOTORES E ACELERAÇÃO', 'RETA DE 100 CM', 'PRECISÃO DE CURVAS', 'SENSORES DE LINHA', 'ULTRASSÔNICO', 'SENSORES DE COR']:
        ok(k in txt, 'ensaio ' + k)
    pg.screenshot(path=out + '/diag1.png', full_page=True)
    # modo realista muda o resultado do motor
    pg.select_option('#dg-modo', 'realista'); pg.wait_for_timeout(300)
    pg.click('#dg-e-motores'); pg.wait_for_timeout(500)
    linha = lambda: [l for l in pg.inner_text('#dg-ensaios').split('\n') if l.startswith('Chegou a')][0]
    print('realista:', linha())
    pg.fill('#dg-f-massa', '2.5'); pg.dispatch_event('#dg-f-massa', 'change'); pg.wait_for_timeout(200)
    pg.click('#dg-e-motores'); pg.wait_for_timeout(500)
    print('massa 2.5:', linha())
    # lote
    pg.select_option('#dg-modo', 'basica'); pg.wait_for_timeout(200)
    pg.fill('#dg-n', '3'); pg.dispatch_event('#dg-n', 'change')
    pg.click('#dg-lote-ir'); pg.wait_for_selector('#dg-lote-res table, #dg-lote-res .kpis', timeout=60000)
    print(pg.inner_text('#dg-lote-res')[:400].replace('\n', ' | '))
    pg.wait_for_timeout(300)
    ok(pg.locator('#dg-nav .kpis').count() == 1, 'navegação: métricas da última execução')
    pg.screenshot(path=out + '/diag2.png', full_page=True)
    b.close()
print('erros:', erros)
