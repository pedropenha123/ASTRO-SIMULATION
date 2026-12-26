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

    def rodar_prova(exemplo, prova):
        pg.click('.abas button[data-aba=programar]'); pg.wait_for_timeout(200)
        pg.select_option('#exemplos', exemplo); pg.wait_for_timeout(300)
        pg.click('.abas button[data-aba=competicao]'); pg.wait_for_timeout(300)
        pg.select_option('#comp-prova', prova)
        pg.fill('#comp-rodadas', '1'); pg.dispatch_event('#comp-rodadas', 'change')
        pg.click('#comp-rapida')
        pg.wait_for_selector('#comp-relatorio table', timeout=60000)
        pg.wait_for_timeout(300)

    # duas execuções na mesma pista com programas diferentes
    rodar_prova('obr', 'p:curvas')
    rodar_prova('simples', 'p:curvas')
    ids = pg.evaluate("OficinaOBR.Registro.carregar().map(r => r.id)")
    ok(len(ids) >= 2, 'duas execuções gravadas (%d)' % len(ids))
    idA, idB = ids[-2], ids[-1]

    # ---- entrada pelo Desempenho: marcar duas e abrir lado a lado
    pg.click('.abas button[data-aba=desempenho]'); pg.wait_for_timeout(500)
    cb = pg.locator('#dp-corpo input[type=checkbox]')
    cb.nth(0).click(); cb.nth(1).click(); pg.wait_for_timeout(300)
    ok(pg.locator('#dp-lado').count() == 1, 'desempenho: botão "lado a lado" com 2 execuções marcadas')
    pg.click('#dp-lado'); pg.wait_for_timeout(700)
    ok(pg.evaluate("OficinaOBR.abaAtual") == 'replay' and pg.locator('#rl-slider').count() == 1, 'abre o replay lado a lado')
    ok(pg.locator('#rl-sobre').count() == 1, 'mesma pista: trajetórias sobrepostas')
    ok(pg.locator('#v-replay canvas.arena-mod').count() == 3, 'três arenas: A, B e a sobreposição')
    pg.screenshot(path=out + '/lado0.png', full_page=True)

    # ---- relógio único
    mx = float(pg.get_attribute('#rl-slider', 'max'))
    print('duração máxima', mx)
    ok(mx > 5, 'o relógio vai até a execução mais longa')
    pg.fill('#rl-slider', '5'); pg.dispatch_event('#rl-slider', 'input'); pg.wait_for_timeout(200)
    pos5 = pg.inner_text('#rl-leit')
    pg.fill('#rl-slider', str(min(20, mx - 1))); pg.dispatch_event('#rl-slider', 'input'); pg.wait_for_timeout(200)
    pos20 = pg.inner_text('#rl-leit')
    ok(pos5 != pos20, 'o estado no instante muda com o relógio')
    linhas = pg.locator('#rl-leit tr').count()
    ok(linhas >= 6, 'tabela do instante tem %d linhas' % linhas)
    ok('Posição' in pos5 and 'Bloco em execução' in pos5 and 'Último evento' in pos5, 'tabela traz posição, bloco e último evento')
    pg.click('#rl-ini'); pg.wait_for_timeout(100)
    ok(pg.inner_text('#rl-tempo').startswith('0,0'), 'início volta a 0,0 s')
    pg.click('#rl-mais'); pg.wait_for_timeout(100)
    ok(pg.inner_text('#rl-tempo').startswith('0,1'), '+0,1 s avança um passo')
    pg.select_option('#rl-vel', '8'); pg.click('#rl-play'); pg.wait_for_timeout(1500)
    t1 = pg.inner_text('#rl-tempo'); print('tempo tocando', t1)
    pg.click('#rl-play'); pg.wait_for_timeout(100)
    ok(not t1.startswith('0,1 '), 'tocando, o relógio anda')
    ok(pg.inner_text('#rl-play').startswith('▶'), 'pausa devolve o botão Reproduzir')

    # ---- onde se separam e o que mudou
    resumo = pg.inner_text('#v-replay').lower()
    ok('separam-se em' in resumo, 'resumo mostra o ponto de separação')
    if pg.locator('#rl-diverge').count():
        pg.click('#rl-diverge'); pg.wait_for_timeout(200)
        txt = pg.inner_text('#rl-diverge-txt'); print(txt)
        ok(float(pg.inner_text('#rl-tempo').split('/')[0].replace(',', '.').strip().split()[0]) > 0, 'ir para a divergência move o relógio')
    ok('conteúdo do programa' in resumo or 'programa' in resumo, 'o que mudou: programa diferente aparece')
    ok('o que mudou entre as duas' in resumo and 'medidas' in resumo and 'eventos por tipo' in resumo, 'seções de diferenças, medidas e eventos')
    ok(pg.locator('#v-replay table.tab >> text=Pontos').count() >= 1, 'tabela de medidas tem Pontos')
    ok(pg.locator('#rl-csv').count() == 1, 'exportar medidas em CSV')

    # ---- gráfico: canais, incluindo a distância entre os robôs
    ok(pg.locator('#rl-graf svg').count() == 1, 'gráfico do canal padrão')
    pg.select_option('#rl-gsel', 'dist'); pg.wait_for_timeout(200)
    ok(pg.locator('#rl-graf svg').count() == 1, 'gráfico da distância entre os robôs')
    pg.select_option('#rl-zoom', 'curta'); pg.wait_for_timeout(200)
    ok(pg.locator('#rl-graf svg').count() == 1, 'gráfico até o fim da execução mais curta')
    pg.select_option('#rl-zoom', 'tudo')
    pg.select_option('#rl-gsel', 'erro'); pg.wait_for_timeout(200)
    ok(pg.locator('#rl-graf svg').count() == 1, 'gráfico do erro de linha com A e B')

    # ---- trocar A e B, listas sem a mesma execução nos dois lados
    va, vb = pg.input_value('#rl-a'), pg.input_value('#rl-b')
    ok(va != vb, 'A e B são execuções diferentes')
    ok(pg.locator('#rl-a option[value="%s"]' % vb).count() == 0 and pg.locator('#rl-b option[value="%s"]' % va).count() == 0, 'a lista de A não traz a execução de B e vice-versa')
    pg.click('#rl-troca'); pg.wait_for_timeout(600)
    ok(pg.input_value('#rl-a') == vb and pg.input_value('#rl-b') == va, 'trocar A e B inverte as execuções')

    # ---- sai e volta mantendo o modo
    pg.evaluate("OficinaOBR.abrirAba('pista')"); pg.wait_for_timeout(300)
    pg.evaluate("OficinaOBR.abrirAba('replay')"); pg.wait_for_timeout(500)
    ok(pg.locator('#rl-sobre').count() == 1, 'ao voltar para a aba o lado a lado continua aberto')
    pg.click('#rl-sair'); pg.wait_for_timeout(500)
    ok(pg.locator('#rp-arena').count() == 1 and pg.locator('#rl-slider').count() == 0, 'voltar ao replay de uma execução')

    # ---- entrada pelo próprio Replay
    ok(pg.locator('#rp-comparar').count() == 1, 'replay simples oferece "comparar com"')
    outras = pg.locator('#rp-comparar option').count() - 1
    ok(outras >= 1, 'há %d execuções para comparar' % outras)
    pg.select_option('#rp-comparar', index=1); pg.wait_for_timeout(600)
    ok(pg.locator('#rl-slider').count() == 1, 'escolher a segunda execução abre o lado a lado')
    pg.screenshot(path=out + '/lado1.png', full_page=True)

    # ---- tema escuro e celular
    pg.evaluate("document.documentElement.dataset.theme = 'dark'"); pg.wait_for_timeout(200)
    pg.screenshot(path=out + '/lado-escuro.png', full_page=True)
    pg.evaluate("delete document.documentElement.dataset.theme")
    pg.set_viewport_size({'width': 390, 'height': 800}); pg.wait_for_timeout(500)
    larg = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    ok(larg[0] <= larg[1] + 1, 'celular 390 px: sem rolagem lateral (%s)' % larg)
    pg.screenshot(path=out + '/lado-celular.png', full_page=True)
    b.close()
print('erros:', erros)
sys.exit(1 if erros else 0)
