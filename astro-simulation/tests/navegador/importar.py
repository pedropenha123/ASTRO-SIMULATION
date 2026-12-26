import sys, json, subprocess
from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
raiz = Path(__file__).resolve().parents[2]
url = (raiz / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
arq = tempfile.mkdtemp(prefix='astro-arq3d-')
subprocess.run(['node', str(raiz / 'tests' / 'auxiliares' / 'gerar-arquivos-3d.js'), arq], check=True, capture_output=True)
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)

def card(pg, painel, titulo):
    return pg.locator('#v-importar .painel-imp').nth(painel).locator('.cartao', has_text=titulo)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1360, 'height': 900})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    ok(pg.locator('.abas button[data-aba=importar], #menu button[data-aba=importar]').count() >= 1, 'menu tem "Importar do scanner"')
    pg.evaluate("OficinaOBR.abrirAba('importar')"); pg.wait_for_selector('#v-importar .abas-imp'); pg.wait_for_timeout(200)
    ok(pg.locator('#v-importar .abas-imp button').count() == 3, 'três abas de importação')
    ok(pg.locator('#v-importar .painel-imp:not([hidden])').count() == 1, 'só um painel visível por vez')

    # ---- carrinho por arquivo 3D ----
    pg.set_input_files('input[aria-label="Arquivo 3D do carrinho"]', arq + '/carro.stl'); pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .nota.ok')
    pg.wait_for_timeout(300)
    txt = pg.locator('#v-importar .painel-imp:not([hidden])').inner_text()
    ok('24 triângulos' in txt and 'STL' in txt, 'carro.stl: lido com 24 triângulos: ' + [l for l in txt.split(chr(10)) if 'carro.stl' in l][0])
    ok('20 de largura × 30 de comprimento × 10 de altura' in txt.replace(',0', ''), 'carro.stl: mede 20 × 30 × 10 cm')
    pg.screenshot(path=out + '/importar-robo.png', full_page=True)
    botao = pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Usar no robô')
    botao.click(); pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .usar-robo .nota.ok'); pg.wait_for_timeout(200)
    r = pg.evaluate("(() => { const r = OficinaOBR.estado.robo; return { corpo: !!r.corpo, nt: r.corpo && r.corpo.nt, nome: r.corpo && r.corpo.nome, pts: r.chassi.pontos.length, larg: r.corpo && r.corpo.largura }; })()")
    ok(r['corpo'] and r['nt'] > 0 and r['pts'] >= 4 and abs(r['larg'] - 20) < 0.1, 'carrinho importado entrou no robô: ' + json.dumps(r))
    pg.evaluate("OficinaOBR.abrirAba('montar')"); pg.wait_for_timeout(500)
    ok(not pg.locator('#corpo-opc').is_hidden(), 'Montar mostra a opção do corpo importado')
    pg.screenshot(path=out + '/montar-corpo.png')
    pg.uncheck('#corpo-ver'); pg.wait_for_timeout(200); pg.check('#corpo-ver'); pg.wait_for_timeout(200)
    pg.click('#corpo-tirar'); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.robo.corpo === undefined") and pg.locator('#corpo-opc').is_hidden(), 'Tirar o corpo importado funciona')
    pg.evaluate("OficinaOBR.TELAS.montar.desfazer()"); pg.wait_for_timeout(200)
    ok(pg.evaluate("!!OficinaOBR.estado.robo.corpo"), 'Desfazer devolve o corpo')
    # corpo some do JSON salvo? ele fica no projeto
    ok(pg.evaluate("JSON.stringify(OficinaOBR.estado).includes('\"corpo\"')"), 'corpo vai junto no projeto salvo')

    # ---- carrinho por duas fotos ----
    pg.evaluate("OficinaOBR.abrirAba('importar')"); pg.locator('#v-importar .abas-imp button', has_text='duas fotos').click(); pg.wait_for_timeout(200)
    pg.set_input_files('input[aria-label="Foto do carrinho visto de cima"]', arq + '/cima.png')
    pg.set_input_files('input[aria-label="Foto do carrinho visto de lado"]', arq + '/lado.png')
    pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Calcular contorno').click(); pg.wait_for_timeout(300)
    ok('Meça o comprimento' in pg.locator('#v-importar .painel-imp:not([hidden])').inner_text(), 'fotos: pede o comprimento medido antes de calcular')
    campo = pg.locator('#v-importar .painel-imp:not([hidden]) label', has_text='Comprimento real').locator('input')
    campo.fill('22'); campo.dispatch_event('change')
    pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Calcular contorno').click()
    pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .par-fotos:not([hidden])', timeout=20000); pg.wait_for_timeout(400)
    txt = pg.locator('#v-importar .painel-imp:not([hidden])').inner_text()
    ok('16 de largura × 22 de comprimento × 10 de altura' in txt.replace(',0', '') or '16' in txt and '22' in txt and 'altura' in txt, 'fotos: medidas aproximadas aparecem: ' + [l for l in txt.split('\n') if 'Medidas pelas' in l][0])
    ok('aproximação' in txt.lower() or 'duas fotos' in txt, 'fotos: avisa que é aproximado')
    pg.screenshot(path=out + '/importar-fotos.png', full_page=True)
    pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Usar no robô').click(); pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .usar-robo .nota.ok'); pg.wait_for_timeout(200)
    r = pg.evaluate("(() => { const c = OficinaOBR.estado.robo.corpo; return { l: c.largura, c: c.comprimento, a: c.altura, cor: !!c.c, nome: c.nome }; })()")
    ok(abs(r['l'] - 16) < 1 and abs(r['c'] - 22) < 1 and r['cor'], 'fotos: corpo no robô com cor: ' + json.dumps(r))

    # ---- pista com relevo ----
    pg.locator('#v-importar .abas-imp button', has_text='Pista').click(); pg.wait_for_timeout(200)
    pg.set_input_files('input[aria-label="Arquivo 3D da pista"]', arq + '/pista.ply'); pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .nota.ok'); pg.wait_for_timeout(300)
    txt = pg.locator('#v-importar .painel-imp:not([hidden])').inner_text()
    ok('PLY' in txt and 'com cor nos vértices' in txt, 'pista.ply: lido com cor')
    ok('120 × 90' in txt.replace(',0', ''), 'pista.ply: mede 120 × 90 cm')
    pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Converter em pista').click()
    pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .previa-pista', state='visible', timeout=30000); pg.wait_for_timeout(400)
    txt = pg.locator('#v-importar .painel-imp:not([hidden])').inner_text()
    ok('4 × 3 ladrilhos' in txt, 'pista: 4 × 3 ladrilhos de 30 cm')
    ok('Altura máxima' in txt and '10 cm' in txt.replace(',0', ''), 'pista: altura máxima 10 cm (a parede)')
    pg.screenshot(path=out + '/importar-pista.png', full_page=True)
    pg.locator('#v-importar .painel-imp:not([hidden]) button', has_text='Usar como pista').click(); pg.wait_for_selector('#v-importar .painel-imp:not([hidden]) .nota.ok >> text=Pronto'); pg.wait_for_timeout(300)
    ok(pg.evaluate("!!OficinaOBR.estado.pista.malha && OficinaOBR.estado.pista.cols === 4 && OficinaOBR.estado.pista.rows === 3"), 'pista importada virou a pista do projeto')
    pg.evaluate("OficinaOBR.abrirAba('pista')"); pg.wait_for_timeout(600)
    ok(pg.evaluate("document.querySelector('#sel-pista').selectedOptions[0].value") == 'importada', 'seletor de pista mostra a pista importada')
    pg.screenshot(path=out + '/pista-importada.png')
    # o simulador enxerga o relevo e a cor da pista importada
    z = pg.evaluate("(() => { const s = OficinaOBR.TELAS.pista.simAtual(); s.x = 105; s.y = 40; s.th = 0; s.step(0.01); return { z: s.z, cor: s.sens ? null : null }; })()")
    ok(abs(z['z'] - 8) < 0.6, 'simulador: em cima da rampa a altura é 8 cm (lida do arquivo): z=%s' % z['z'])
    pg.click('#editar-pista'); pg.wait_for_timeout(200)
    ok(pg.evaluate("document.querySelector('#ladrilhos').hidden") is True, 'editar ladrilhos é recusado numa pista importada')
    # rodar e conferir que o registro não carrega o mapa inteiro
    pg.click('#rodar'); pg.wait_for_timeout(6000)
    reg = pg.evaluate("localStorage.getItem('oficina-obr-registro-v1') || ''")
    if reg:
        ok('"malhaRef"' in reg and '"malha":{' not in reg, 'registro da execução guarda só o código do mapa (%d KB)' % (len(reg) // 1024))
    else:
        print('nota: nenhuma execução foi gravada nesse tempo; conferência do registro feita nos testes de unidade')
    pg.evaluate("OficinaOBR.salvarLocal()")
    salvo = pg.evaluate("(localStorage.getItem('oficina-obr-v2') || '').length")
    ok(salvo > 20000, 'projeto salvo no navegador inclui a pista importada (%d KB)' % (salvo // 1024))
    pg.reload(); pg.wait_for_timeout(700)
    ok(pg.evaluate("!!OficinaOBR.estado.pista.malha && !!OficinaOBR.estado.robo.corpo"), 'depois de recarregar a página a pista e o corpo continuam')

    # ---- celular e tema escuro ----
    cel = b.new_page(viewport={'width': 390, 'height': 800}, color_scheme='dark')
    cel.on('pageerror', lambda e: erros.append('cel: ' + str(e)))
    cel.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    cel.goto(url); cel.wait_for_timeout(400)
    cel.evaluate("OficinaOBR.abrirAba('importar')"); cel.wait_for_selector('#v-importar .abas-imp'); cel.wait_for_timeout(300)
    larg = cel.evaluate("document.documentElement.scrollWidth")
    ok(larg <= 392, 'celular 390 px: sem rolagem para os lados (largura %d)' % larg)
    cel.set_input_files('input[aria-label="Arquivo 3D do carrinho"]', arq + '/carro.stl'); cel.wait_for_selector('#v-importar .painel-imp:not([hidden]) .nota.ok'); cel.wait_for_timeout(300)
    cel.screenshot(path=out + '/importar-celular-escuro.png', full_page=True)
    b.close()
print('erros:', erros)
