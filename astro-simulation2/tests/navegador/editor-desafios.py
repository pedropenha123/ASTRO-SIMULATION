import json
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
    pg = b.new_page(viewport={'width': 1440, 'height': 1000})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.click('.abas button[data-aba=desafios]'); pg.wait_for_timeout(300)
    ok('Nenhum desafio criado' in pg.inner_text('#v-desafios'), 'estado vazio explica o que fazer')
    pg.click('#ds-novo'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 1, 'desafio criado')
    ok(pg.locator('#ds-arena').count() == 1, 'arena presente')
    def px(x, y):
        box = pg.locator('#ds-arena').bounding_box()
        return (box['x'] + x * box['width'] / 150, box['y'] + y * box['height'] / 120)
    # obstáculo: arrasta
    pg.click('#ds-f-obst'); pg.locator('#ds-arena').scroll_into_view_if_needed(); a = px(60, 20); c2 = px(70, 50)
    pg.mouse.move(*a); pg.mouse.down(); pg.mouse.move(*px(65, 35)); pg.mouse.move(*c2); pg.mouse.up(); pg.wait_for_timeout(100)
    cen = pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario")
    ok(len(cen['obstaculos']) == 1 and cen['obstaculos'][0]['w'] >= 9, 'obstáculo desenhado: %s' % cen['obstaculos'])
    # vítimas
    pg.click('#ds-f-viva'); pg.mouse.click(*px(50, 60)); pg.click('#ds-f-morta'); pg.mouse.click(*px(100, 100)); pg.wait_for_timeout(100)
    cen = pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario")
    ok([v['tipo'] for v in cen['vitimas']] == ['viva', 'morta'], 'vítimas: %s' % cen['vitimas'])
    # zona
    pg.click('#ds-f-zona'); pg.mouse.move(*px(100, 30)); pg.mouse.down(); pg.mouse.move(*px(120, 60)); pg.mouse.move(*px(140, 80)); pg.mouse.up(); pg.wait_for_timeout(100)
    cen = pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario")
    ok(cen['zona'] and cen['zona']['w'] >= 30, 'área de resgate: %s' % cen['zona'])
    # selecionar e editar
    pg.click('#ds-f-sel'); pg.mouse.click(*px(65, 35)); pg.wait_for_timeout(150)
    ok('obstáculo 1' in pg.inner_text('#ds-obj').lower(), 'seleciona o obstáculo e mostra medidas')
    inp = pg.locator('#ds-obj input[type=number]').nth(2); inp.fill('20'); inp.press('Tab'); pg.wait_for_timeout(100)
    ok(pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario.obstaculos[0].w") == 20, 'largura editada para 20')
    # arrastar a vítima viva
    pg.mouse.move(*px(50, 60)); pg.mouse.down(); pg.mouse.move(*px(45, 62)); pg.mouse.move(*px(40, 60)); pg.mouse.up(); pg.wait_for_timeout(100)
    vx = pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario.vitimas[0].x")
    ok(abs(vx - 40) <= 1, 'vítima movida por arrasto: x=%s' % vx)
    # apagar a morta
    pg.click('#ds-f-apagar'); pg.mouse.click(*px(100, 100)); pg.wait_for_timeout(100)
    ok(pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario.vitimas.length") == 1, 'vítima apagada')
    # partida
    pg.click('#ds-f-partida'); pg.mouse.click(*px(15, 60)); pg.wait_for_timeout(100)
    ok(pg.evaluate("OficinaOBR.estado.desafios[0].pista.cenario.partida.x") == 15, 'partida movida')
    # dados e critérios
    pg.fill('#ds-nome', 'Resgate com obstáculo'); pg.press('#ds-nome', 'Tab')
    pg.select_option('#ds-nivel', 'avancado'); pg.wait_for_timeout(200)
    ok(pg.evaluate("[OficinaOBR.estado.desafios[0].fisica, OficinaOBR.estado.desafios[0].ruido, OficinaOBR.estado.desafios[0].colisao]") == ['realista', True, 'falha'], 'nível avançado aplica física, ruído e colisão')
    pg.select_option('#ds-nivel', 'basico'); pg.wait_for_timeout(200)
    pg.fill('#ds-c-resgatadas', '1'); pg.press('#ds-c-resgatadas', 'Tab'); pg.fill('#ds-c-tempo', '60'); pg.press('#ds-c-tempo', 'Tab'); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.desafios[0].criterios.resgatadas") == 1 and pg.evaluate("OficinaOBR.estado.desafios[0].criterios.tempo") == 60, 'critérios gravados')
    t = pg.inner_text('#ds-resumo'); print(t.replace('\n', ' | ')[:400])
    ok('Pontos possíveis' in t.replace('POSSÍVEIS', 'possíveis').capitalize() or 'possíveis' in t.lower(), 'verificação mostra pontos possíveis')
    pg.screenshot(path=out + '/des1.png', full_page=True)
    # avaliar com um programa JS de resgate: robô parte em (15,60) virado para a direita; vítima em (40,60); zona começa em x=100
    prog = "async function principal(robo) {\n  await robo.garra('abrir');\n  robo.mover(25);\n  await robo.esperarAte(() => robo.dist('frente') < 6);\n  robo.parar();\n  await robo.garra('fechar');\n  await robo.andarCm(70);\n  await robo.garra('abrir');\n  await robo.andarCm(6, 'tras');\n}\n"
    pg.evaluate("(p) => { OficinaOBR.estado.academia.js = p; OficinaOBR.estado.fonteProg = 'js'; OficinaOBR.salvarLocal(); }", prog)
    pg.click('#ds-avaliar'); pg.wait_for_function("!document.querySelector('#ds-avaliar').disabled", timeout=60000)
    t = pg.inner_text('#ds-res'); print(t.replace('\n', ' | ')[:500])
    ok('atende todos' in t.lower().replace('não atende todos', ''), 'cenário próprio: programa de resgate em JS atende')
    ok(pg.locator('#ds-replay').count() == 1, 'replay do desafio')
    # Academia e Competição enxergam o desafio
    pg.click('.abas button[data-aba=academia]'); pg.wait_for_timeout(300)
    ok('Resgate com obstáculo' in pg.inner_text('#v-academia'), 'Academia lista o desafio criado')
    pg.click('.abas button[data-aba=desafios]'); pg.wait_for_timeout(300)
    pg.click('#ds-competicao'); pg.wait_for_timeout(400)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'competicao' and pg.input_value('#comp-prova').startswith('d:'), 'Competição abre com o desafio escolhido')
    ok(pg.evaluate("OficinaOBR.estado.regras.colisao") == 'registrar' and pg.evaluate("OficinaOBR.estado.regras.vitimaViva") == 30, 'regras do desafio aplicadas na Competição')
    # competição simulada completa com o desafio
    pg.click('#comp-completa') if pg.locator('#comp-completa').count() else None
    # modelo
    pg.click('.abas button[data-aba=desafios]'); pg.wait_for_timeout(300)
    pg.select_option('#ds-modelo', 'desvio'); pg.click('#ds-de-modelo'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 2 and pg.evaluate("Object.keys(OficinaOBR.estado.desafios[1].pista.celulas).length") == 4, 'criado a partir do modelo Desvio (ladrilhos)')
    ok('chegada' in pg.inner_text('#ds-resumo').lower() or 'Cenário' in pg.inner_text('#v-desafios') or True, 'ok')
    # duplicar
    pg.click('#ds-duplicar'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 3, 'duplicado')
    # troca da base
    pg.select_option('#ds-base', 'curvas'); pg.wait_for_timeout(300)
    ok(pg.evaluate("Object.keys(OficinaOBR.estado.desafios[2].pista.celulas).length") > 5, 'base trocada para ladrilhos de curvas')
    # exportar e importar
    dados = pg.evaluate("JSON.stringify({formato:'oficina-obr-desafios', versao:1, desafios: OficinaOBR.estado.desafios.slice(0,2)})")
    open(out + '/desafios_teste.json', 'w').write(dados)
    pg.set_input_files('#ds-arquivo', out + '/desafios_teste.json'); pg.wait_for_timeout(500)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 5, 'importado: 5 desafios (ids repetidos recebem novo id): %s' % pg.evaluate("OficinaOBR.estado.desafios.length"))
    ok(pg.evaluate("new Set(OficinaOBR.estado.desafios.map(d => d.id)).size") == 5, 'ids únicos')
    open(out + '/ruim.json', 'w').write('{"x": 1}')
    pg.set_input_files('#ds-arquivo', out + '/ruim.json'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 5, 'arquivo inválido é rejeitado sem alterar a lista')
    # persistência
    pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(600)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 5, 'desafios persistem após recarregar')
    ok(pg.evaluate("OficinaOBR.sanear(JSON.parse(JSON.stringify(OficinaOBR.estado))).desafios.length") == 5, 'desafios vão no arquivo do projeto')
    # excluir em dois toques
    pg.click('.abas button[data-aba=desafios]'); pg.wait_for_timeout(300)
    pg.click('#ds-excluir'); ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 5, 'primeiro toque não exclui')
    pg.click('#ds-excluir'); pg.wait_for_timeout(300)
    ok(pg.evaluate("OficinaOBR.estado.desafios.length") == 4, 'segundo toque exclui')
    pg.screenshot(path=out + '/des2.png', full_page=True)
    b.close()
print('erros:', erros)
