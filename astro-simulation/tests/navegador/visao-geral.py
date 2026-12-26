import sys, json
from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
url = (Path(__file__).resolve().parents[2] / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1360, 'height': 820})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.screenshot(path=out + '/montar.png')
    pg.click('.abas button[data-aba=programar]'); pg.wait_for_timeout(300)
    pg.select_option('#exemplos', 'obr'); pg.wait_for_timeout(300)
    pg.click('.abas button[data-aba=pista]'); pg.wait_for_timeout(300)
    pg.select_option('#velocidade', '4'); pg.click('#rodar'); pg.wait_for_timeout(4000)
    pg.screenshot(path=out + '/programar.png')
    pg.wait_for_timeout(12000)
    print('placar:', pg.inner_text('#placar').replace('\n', ' '))
    print('cartaz:', pg.inner_text('#cartaz').replace('\n', ' '))
    pg.click('.abas button[data-aba=arduino]'); pg.wait_for_timeout(200)
    pg.screenshot(path=out + '/arduino.png')
    cel = b.new_page(viewport={'width': 390, 'height': 800}, color_scheme='dark')
    cel.on('pageerror', lambda e: erros.append('cel: ' + str(e)))
    cel.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    cel.goto(url); cel.wait_for_timeout(400)
    for aba in ['montar', 'programar', 'pista']:
        cel.click('.abas button[data-aba=%s]' % aba); cel.wait_for_timeout(300)
        print(aba, 'largura da página', cel.evaluate('document.documentElement.scrollWidth'))
        cel.screenshot(path=out + '/cel-%s.png' % aba)
    b.close()
print('erros:', erros)
