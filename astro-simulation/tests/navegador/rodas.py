"""Reconhecer rodas no carrinho importado: cartão com as rodas achadas, botão de aplicar, desfazer e o caso das fotos."""
import json, os, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
raiz = Path(__file__).resolve().parents[2]
url = (raiz / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
arq = tempfile.mkdtemp(prefix='astro-arq3d-')
subprocess.run(['node', str(raiz / 'tests' / 'auxiliares' / 'gerar-arquivos-3d.js'), arq], check=True, capture_output=True)
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)
painel = '#v-importar .painel-imp:not([hidden])'

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1360, 'height': 1000})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.evaluate("OficinaOBR.TELAS.montar.usarChassi('basico')")
    pg.evaluate("OficinaOBR.abrirAba('importar')"); pg.wait_for_selector('#v-importar .abas-imp'); pg.wait_for_timeout(200)
    pg.set_input_files('input[aria-label="Arquivo 3D do carrinho"]', arq + '/carro-rodas.stl'); pg.wait_for_selector(painel + ' .nota.ok'); pg.wait_for_timeout(300)
    pg.locator(painel + ' button', has_text='Usar no robô').click()
    pg.wait_for_selector(painel + ' .rodas-achadas table', timeout=20000); pg.wait_for_timeout(200)
    txt = pg.locator(painel + ' .rodas-achadas').inner_text()
    ok('rodas achadas no modelo' in txt.lower(), 'mostra o cartão "Rodas achadas no modelo"')
    ok(pg.locator(painel + ' .rodas-achadas tbody tr').count() == 2, 'duas rodas na tabela')
    ok('esquerda' in txt and 'direita' in txt and 'alta' in txt.lower(), 'uma roda de cada lado, com confiança alta')
    ok('Bola de apoio' in txt, 'avisa da bola de apoio')
    ok('Motores e sensores não são reconhecidos' in txt, 'diz o que não é reconhecido')
    pg.locator(painel + ' .usar-robo').screenshot(path=out + '/importar-rodas.png')
    pg.locator(painel + ' .rodas-achadas button', has_text='Colocar estas rodas').click(); pg.wait_for_timeout(300)
    r = pg.evaluate("(() => { const ps = OficinaOBR.estado.robo.pecas; return { rodas: ps.filter(p => p.tipo === 'roda').map(p => [p.x, p.y, p.l, p.w]), bobas: ps.filter(p => p.tipo === 'boba').map(p => [p.x, p.y, p.l]), hub: ps.filter(p => p.tipo === 'hub').length, anda: OficinaOBR.analisar(OficinaOBR.estado.robo).anda }; })()")
    ok(len(r['rodas']) == 2 and all(abs(q[2] - 5.6) < 0.5 and abs(q[3] - 2) < 0.5 for q in r['rodas']), 'robô ficou com 2 rodas de 5,6 × 2 cm: ' + json.dumps(r['rodas']))
    ok(r['rodas'][0][0] * r['rodas'][1][0] < 0 and abs(abs(r['rodas'][0][0]) - 6.6) < 0.4, 'uma roda de cada lado, a 6,6 cm do centro')
    ok(len(r['bobas']) == 1 and abs(r['bobas'][0][2] - 2.4) < 0.5 and r['bobas'][0][0] == 0, 'bola de apoio no meio, de 2,4 cm')
    ok(r['hub'] == 1 and r['anda'], 'hub continua e o robô anda')
    ok('entraram em Montar' in pg.locator(painel + ' .rodas-achadas').inner_text(), 'mostra a confirmação')
    pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(500)
    pg.screenshot(path=out + '/montar-rodas.png')
    pg.evaluate("OficinaOBR.TELAS.montar.desfazer()"); pg.wait_for_timeout(200)
    d = pg.evaluate("OficinaOBR.estado.robo.pecas.filter(p => p.tipo === 'roda').map(p => [p.x, p.y])")
    ok(len(d) == 2 and sorted(q[0] for q in d) == [-6.7, 6.7] and all(q[1] == 2 for q in d), 'desfazer volta as rodas que o robô tinha antes: ' + json.dumps(d))
    # carro sem rodas: mensagem honesta
    pg.evaluate("OficinaOBR.abrirAba('importar')"); pg.wait_for_timeout(200)
    pg.set_input_files('input[aria-label="Arquivo 3D do carrinho"]', arq + '/carro.stl'); pg.wait_for_selector(painel + ' .nota.ok'); pg.wait_for_timeout(300)
    pg.locator(painel + ' button', has_text='Usar no robô').click()
    pg.wait_for_selector(painel + ' .rodas-achadas', timeout=20000); pg.wait_for_timeout(200)
    txt = pg.locator(painel + ' .rodas-achadas').inner_text()
    ok('Não achei rodas' in txt and pg.locator(painel + ' .rodas-achadas button').count() == 0, 'caixa sem rodas: avisa e não oferece botão')
    # fotos: não procura rodas
    pg.locator('#v-importar .abas-imp button', has_text='duas fotos').click(); pg.wait_for_timeout(200)
    pg.set_input_files('input[aria-label="Foto do carrinho visto de cima"]', arq + '/cima.png')
    pg.set_input_files('input[aria-label="Foto do carrinho visto de lado"]', arq + '/lado.png')
    campo = pg.locator(painel + ' label', has_text='Comprimento real').locator('input')
    campo.fill('22'); campo.dispatch_event('change')
    pg.locator(painel + ' button', has_text='Calcular contorno').click()
    pg.wait_for_selector(painel + ' .par-fotos:not([hidden])', timeout=20000); pg.wait_for_timeout(300)
    pg.locator(painel + ' button', has_text='Usar no robô').click(); pg.wait_for_selector(painel + ' .usar-robo .nota.ok'); pg.wait_for_timeout(200)
    ok(pg.locator(painel + ' .rodas-achadas').count() == 0 and 'a partir de fotos' in pg.locator(painel + ' .usar-robo').inner_text(), 'fotos: não procura rodas e explica')
    b.close()
print('erros:', json.dumps(erros))
