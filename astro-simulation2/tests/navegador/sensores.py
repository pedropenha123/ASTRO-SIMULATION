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
    pg.click('.abas button[data-aba=sensores]'); pg.wait_for_timeout(500)
    ok(pg.locator('#sn-arena').count() == 1, 'sensores: bancada')
    pg.click('#sn-play'); pg.mouse.move(700, 400)
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(2500); pg.keyboard.up('ArrowUp'); pg.wait_for_timeout(300)
    enc = pg.evaluate("OficinaOBR.TELAS.sensores.sim().enc[0]")
    ok(enc > 200, 'robô andou com o teclado (encoder %s°)' % round(enc))
    x = pg.evaluate("OficinaOBR.TELAS.sensores.sim().x")
    ok(x > 30, 'posição x avançou: %s' % round(x))
    txt = pg.inner_text('#sn-paineis')
    ok('SENSORES DE LINHA' in txt and 'ULTRASSÔNICO' in txt and 'GIROSCÓPIO' in txt, 'painéis de sensor')
    ok(pg.locator('#sn-estat table tbody tr').count() >= 8, 'tabela de estatísticas')
    pg.click('#sn-pose-obst'); pg.wait_for_timeout(300)
    pg.click('#sn-play')  # pausa
    pg.screenshot(path=out + '/sens1.png', full_page=True)
    d = pg.evaluate("OficinaOBR.TELAS.sensores.sim().dist('frente')")
    print('ultrassônico diante do obstáculo:', d)
    # modo programa
    pg.select_option('#sn-fonte', 'programa'); pg.wait_for_timeout(200)
    pg.click('.abas button[data-aba=programar]'); pg.select_option('#exemplos', 'obr'); pg.wait_for_timeout(200)
    pg.click('.abas button[data-aba=sensores]'); pg.wait_for_timeout(300)
    pg.select_option('#sn-fonte', 'programa'); pg.select_option('#sn-vel', '2')
    pg.click('#sn-play'); pg.wait_for_timeout(5000)
    t = pg.evaluate("OficinaOBR.TELAS.sensores.sim().t")
    ok(t > 4, 'programa rodou na pista (t=%s)' % round(t, 1))
    pg.screenshot(path=out + '/sens2.png', full_page=True)
    b.close()
print('erros:', erros)
