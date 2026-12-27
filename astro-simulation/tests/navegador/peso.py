"""Peso do robô: campos em Montar, soma, peso medido, conferência da WRO e o que acontece ao trocar de chassi."""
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
    pg = b.new_page(viewport={'width': 1360, 'height': 1000})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.evaluate("OficinaOBR.TELAS.montar.usarChassi('basico')")
    pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(300)
    ok(pg.locator('#peso-caixa summary').inner_text().lower().startswith('peso do robô'), 'Montar tem a caixa "Peso do robô"')
    ok(pg.evaluate("!document.querySelector('#peso-caixa').open"), 'a caixa começa fechada')
    pg.locator('#peso-caixa summary').click(); pg.wait_for_timeout(150)
    ok(pg.locator('#peso-resumo').inner_text().startswith('Nenhum peso informado'), 'sem dados: diz que nenhum peso foi informado')
    ok(pg.locator('#peso-hub').count() == 1 and pg.locator('#peso-roda').count() == 1 and pg.locator('#peso-chassi').count() == 1, 'há campo para chassi, hub e roda')
    ok(pg.locator('#peso-ultra').count() == 0, 'não há campo para peça que o robô não tem')
    for k, v in [('chassi', '80'), ('roda', '60'), ('boba', '10'), ('linha', '5'), ('hub', '250')]:
        pg.locator('#peso-' + k).fill(v); pg.locator('#peso-' + k).press('Tab'); pg.wait_for_timeout(80)
    ok(pg.evaluate("document.querySelector('#peso-caixa').open"), 'a caixa continua aberta depois de digitar')
    ok('470 g' in pg.locator('#peso-resumo').inner_text(), 'soma 470 g')
    ok(pg.evaluate("OficinaOBR.estado.robo.pesos.hub") == 250, 'o peso fica guardado no robô')
    ok('470 g (soma)' in pg.locator('#peso-caixa summary').inner_text().lower(), 'título mostra a soma')
    pg.screenshot(path=out + '/montar-peso.png')
    # conferência na aba de competições
    pg.evaluate("OficinaOBR.abrirAba('competicoes')"); pg.wait_for_selector('#comp-corpo .cartao'); pg.wait_for_timeout(200)
    txt = pg.locator('#comp-corpo').inner_text()
    ok('1.500 g' in txt and '470 g (soma)' in txt and 'abaixo do limite pela soma' in txt.lower(), 'WRO: mostra o limite de 1.500 g, a soma e pede para pesar')
    pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(200)
    pg.locator('#peso-medido').fill('1620'); pg.locator('#peso-medido').press('Tab'); pg.wait_for_timeout(100)
    pg.evaluate("OficinaOBR.abrirAba('competicoes')"); pg.wait_for_selector('#comp-corpo .cartao'); pg.wait_for_timeout(200)
    txt = pg.locator('#comp-corpo').inner_text()
    ok('1.620 g (medido)' in txt and 'passa do limite' in txt.lower(), 'WRO: peso medido de 1.620 g passa do limite')
    pg.screenshot(path=out + '/competicoes-peso.png', full_page=True)
    # trocar o chassi mantém os pesos por peça, mas não o peso medido
    pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(200)
    pg.evaluate("OficinaOBR.TELAS.montar.usarChassi('compacto')"); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.robo.pesos.hub") == 250 and pg.evaluate("OficinaOBR.estado.robo.pesoMedidoG") is None, 'trocar de chassi mantém os pesos por peça e esquece o peso medido')
    pg.evaluate("OficinaOBR.TELAS.montar.desfazer()"); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.robo.pesoMedidoG") == 1620, 'desfazer volta o peso medido')
    # esvaziar um campo remove o peso
    pg.locator('#peso-medido').fill(''); pg.locator('#peso-medido').press('Tab'); pg.wait_for_timeout(100)
    ok(pg.evaluate("'pesoMedidoG' in OficinaOBR.estado.robo") is False, 'campo vazio remove o peso medido')
    # recarregar mantém
    pg.evaluate("OficinaOBR.salvarLocal()"); pg.reload(); pg.wait_for_timeout(500)
    ok(pg.evaluate("OficinaOBR.estado.robo.pesos && OficinaOBR.estado.robo.pesos.hub") == 250, 'depois de recarregar os pesos continuam')
    # celular
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(300)
    ok(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), 'celular 390 px: sem rolagem horizontal')
    b.close()
print('erros:', json.dumps(erros))
