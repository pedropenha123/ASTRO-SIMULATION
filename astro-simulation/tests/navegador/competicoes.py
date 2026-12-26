import json, os, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
raiz = Path(__file__).resolve().parents[2]
url = (raiz / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1360, 'height': 900})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    ok(pg.locator('#menu button[data-aba=competicoes], button[data-aba=competicoes]').count() >= 1, 'menu tem "Outras competições"')
    pg.evaluate("OficinaOBR.abrirAba('competicoes')"); pg.wait_for_selector('#comp-corpo .cartao'); pg.wait_for_timeout(200)
    txt = pg.locator('#comp-corpo').inner_text()
    ok('WRO' in txt and '15/01/2026' in txt and 'consultado em 24/12/2026' in txt, 'WRO: mostra a fonte, a versão e a data de leitura')
    ok('seu robô cabe?' in txt.lower() and 'cabe' in txt.lower(), 'WRO: tabela de tamanho do robô')
    ok('pontos por missão' in txt.lower() and 'não simulado' in txt.lower(), 'WRO: avisa que a pontuação por missão não é simulada')
    ok(pg.locator('#comp-corpo a[href^="https://wro-association.org"]').count() == 1, 'WRO: link para o documento oficial')
    pg.screenshot(path=out + '/competicoes-wro.png', full_page=True)
    pg.locator('#comp-corpo button', has_text='Aplicar o tempo da rodada').click(); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.regras.tempoMax") == 120, 'aplicar tempo: regras com 120 s')
    pg.locator('#comp-corpo button', has_text='Criar arena vazia').click(); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.pista.cols") == 8 and pg.evaluate("OficinaOBR.estado.pista.rows") == 4, 'criar arena: 8 × 4 ladrilhos')
    pg.evaluate("OficinaOBR.abrirAba('pista')"); pg.wait_for_timeout(400)
    ok(pg.evaluate("OficinaOBR.estado.pista.nome").startswith('Tapete WRO'), 'aba Pista abre com a arena criada')
    # trocar de competição
    pg.evaluate("OficinaOBR.abrirAba('competicoes')"); pg.wait_for_selector('#comp-corpo .cartao'); pg.wait_for_timeout(200)
    pg.select_option('#comp-escolha', 'fll'); pg.wait_for_timeout(200)
    txt = pg.locator('#comp-corpo').inner_text()
    ok('BIOGLOW' in txt and '305 mm' in txt and '2,5 minutos' in txt, 'FLL: BIOGLOW, 305 mm e 2,5 minutos')
    pg.select_option('#comp-escolha', 'rcj'); pg.wait_for_timeout(200)
    txt = pg.locator('#comp-corpo').inner_text()
    ok('8 minutos' in txt and 'Criar arena vazia' not in txt, 'RoboCupJunior: 8 minutos e sem arena própria')
    pg.select_option('#comp-escolha', 'obr'); pg.wait_for_timeout(200)
    ok('aba Competição' in pg.locator('#comp-corpo').inner_text(), 'OBR: aponta para a conferência da aba Competição')
    # robô grande passa do limite
    pg.evaluate("OficinaOBR.estado.robo.chassi.pontos = [[-14,-16],[14,-16],[14,16],[-14,16]]; OficinaOBR.aoMudar('robo')")
    pg.select_option('#comp-escolha', 'wro'); pg.wait_for_timeout(200)
    ok('passa do limite' in pg.locator('#comp-corpo').inner_text().lower(), 'WRO: robô de 28 × 32 cm aparece como "passa do limite"')
    # celular, tema escuro
    cel = b.new_page(viewport={'width': 390, 'height': 800}, color_scheme='dark')
    cel.on('pageerror', lambda e: erros.append('cel: ' + str(e)))
    cel.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    cel.goto(url); cel.wait_for_timeout(400)
    cel.evaluate("OficinaOBR.abrirAba('competicoes')"); cel.wait_for_selector('#comp-corpo .cartao'); cel.wait_for_timeout(300)
    larg = cel.evaluate("document.documentElement.scrollWidth")
    ok(larg <= 392, 'celular 390 px: sem rolagem lateral (%d)' % larg)
    cel.screenshot(path=out + '/competicoes-celular-escuro.png', full_page=True)
    b.close()
print('erros:', erros)
