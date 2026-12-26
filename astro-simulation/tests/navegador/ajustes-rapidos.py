from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
url = (Path(__file__).resolve().parents[2] / 'dist' / 'Astro Simulation.html').as_uri()
erros = []
def ok(c, m, x=''):
    print(('ok   ' if c else 'FALHA ') + m + (('  ' + str(x)) if x else ''))
    if not c: erros.append(m)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 1000})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)

    # painel da Pista usa o tempo máximo das regras
    # em tela larga a pista aparece junto da aba Programar; em tela estreita tem aba própria
    pg.click('.abas button[data-aba=pista]' if pg.locator('.abas button[data-aba=pista]').is_visible() else '.abas button[data-aba=programar]')
    pg.click('#reiniciar'); pg.wait_for_timeout(300)
    t = pg.inner_text('#placar')
    ok('/ 5:00' in t, 'regra padrão: o painel mostra 5:00', t.replace('\n', ' '))
    pg.evaluate("OficinaOBR.estado.regras.tempoMax = 480"); pg.click('#reiniciar'); pg.wait_for_timeout(300)
    t = pg.inner_text('#placar')
    ok('/ 8:00' in t and '/ 5:00' not in t, 'regra de 480 s: o painel mostra 8:00', t.replace('\n', ' '))
    pg.evaluate("OficinaOBR.estado.regras.tempoMax = 90"); pg.click('#reiniciar'); pg.wait_for_timeout(300)
    ok('/ 1:30' in pg.inner_text('#placar'), 'regra de 90 s: o painel mostra 1:30')

    # Academia: desafio próprio não pede física nem ruído
    pg.click('.abas button[data-aba=desafios]'); pg.wait_for_timeout(300)
    pg.click('#ds-novo'); pg.wait_for_timeout(300)
    did = pg.evaluate("OficinaOBR.estado.desafios[0].id")
    pg.click('.abas button[data-aba=academia]'); pg.wait_for_timeout(300)
    pg.click('#ac-des-' + did); pg.wait_for_timeout(200)
    ok(pg.locator('#ac-des-fixos').count() == 1, 'desafio próprio mostra a física e o ruído definidos nele', pg.locator('#ac-des-fixos').inner_text() if pg.locator('#ac-des-fixos').count() else '')
    ok(pg.locator('#ac-des-fisica').count() == 0 and pg.locator('#ac-des-ruido').count() == 0, 'desafio próprio não mostra os campos de física e ruído')
    pg.click('#ac-des-curvas'); pg.wait_for_timeout(200)
    ok(pg.locator('#ac-des-fixos').count() == 0 and pg.locator('#ac-des-fisica').count() == 1 and pg.locator('#ac-des-ruido').count() == 1, 'desafio pronto continua com os campos')

    # celular (390 px): nenhuma tela passa da largura; a Competição abre com uma prova escolhida
    for tema in ('light', 'dark'):
        cel = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme=tema).new_page()
        cel.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
        cel.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        cel.goto(url); cel.wait_for_timeout(400)
        cel.evaluate("OficinaOBR.abrirAba('desafios')"); cel.wait_for_timeout(200); cel.click('#ds-novo'); cel.wait_for_timeout(200)
        largas = []
        for aba in ['montar', 'programar', 'pista', 'arduino', 'competicao', 'replay', 'desafios', 'sensores', 'eletronica', 'academia', 'codigo', 'diagnostico', 'desempenho', 'assistente']:
            cel.evaluate("OficinaOBR.abrirAba('%s')" % aba); cel.wait_for_timeout(250)
            if aba == 'academia':
                for g in ['desafios', 'exercicios', 'js', 'py', 'blocos']:
                    cel.click('#ac-guia-' + g); cel.wait_for_timeout(150)
                    if cel.evaluate('document.documentElement.scrollWidth') > 391: largas.append('academia/' + g)
            w = cel.evaluate('document.documentElement.scrollWidth')
            if w > 391: largas.append('%s (%d px)' % (aba, w))
        ok(not largas, 'celular, tema %s: nenhuma tela com rolagem lateral' % tema, ', '.join(largas))
        cel.evaluate("OficinaOBR.abrirAba('competicao')"); cel.wait_for_timeout(250)
        ok(cel.input_value('#comp-prova') != '', 'celular, tema %s: o campo Prova da Competição não fica em branco' % tema, cel.input_value('#comp-prova'))
        cel.evaluate("OficinaOBR.abrirAba('academia')"); cel.wait_for_timeout(250); cel.click('#ac-guia-blocos'); cel.wait_for_timeout(150)
        ok(cel.evaluate("getComputedStyle(document.querySelector('table.tab.empilha thead')).position") == 'absolute', 'celular, tema %s: tabela de algoritmos vira lista de cartões' % tema)
        cel.close()

    # tamanho do mapa da pista: tablet usa a largura toda; em tela larga "Ampliar mapa" esconde o editor e aumenta o mapa
    larg = lambda q: q.evaluate("document.querySelector('#arena').getBoundingClientRect().width")
    tab = b.new_page(viewport={'width': 1024, 'height': 768}); tab.goto(url); tab.wait_for_timeout(400)
    tab.evaluate("OficinaOBR.abrirAba('pista')"); tab.wait_for_timeout(400)
    ok(larg(tab) > 500, 'tablet (1024 px): o mapa da pista usa a largura disponível', str(round(larg(tab))))
    tab.close()
    gr = b.new_page(viewport={'width': 1440, 'height': 900}); gr.on('pageerror', lambda e: erros.append('pageerror: ' + str(e))); gr.goto(url); gr.wait_for_timeout(400)
    gr.evaluate("OficinaOBR.abrirAba('programar')"); gr.wait_for_timeout(300)
    antes = larg(gr)
    gr.click('#ampliar'); gr.wait_for_timeout(400)
    ok(larg(gr) > antes * 1.25 and not gr.locator('#v-programar').is_visible() and gr.get_attribute('#ampliar', 'aria-pressed') == 'true', 'Ampliar mapa: o mapa cresce e o editor some', '%d -> %d' % (antes, larg(gr)))
    gr.click('#ampliar'); gr.wait_for_timeout(400)
    ok(abs(larg(gr) - antes) < 2 and gr.locator('#v-programar').is_visible(), 'Reduzir mapa: volta ao tamanho e ao editor', str(round(larg(gr))))
    gr.close()
    b.close()
print('erros:', erros)
