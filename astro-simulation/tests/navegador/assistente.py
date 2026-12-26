from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
url = (Path(__file__).resolve().parents[2] / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, m, x=''):
    print(('ok   ' if c else 'FALHA ') + m + (('  ' + str(x)) if x else ''))
    if not c: erros.append(m)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(500)
    pg.click('.abas button[data-aba=assistente]'); pg.wait_for_timeout(300)
    ok(pg.locator('#as-resumo').is_visible(), 'diagnóstico do projeto aparece')
    ok(pg.locator('#v-assistente .kpi').count() == 3, 'três indicadores (erros, atenção, informações)')
    ok(pg.locator('.as-achados li').count() >= 1, 'há ao menos um achado listado', pg.locator('.as-achados li').count())
    ok('Ainda não há execuções' in pg.inner_text('#v-assistente'), 'sem execuções: o diagnóstico avisa')
    ok(pg.locator('#as-ia').count() == 0, 'sem Claude por perto, o botão de IA não existe')
    ok(pg.locator('#as-conceitos li').count() >= 15, 'lista de conceitos', pg.locator('#as-conceitos li').count())

    # chips e conversa
    pg.click('.as-chip:has-text("Analise meu robô")'); pg.wait_for_timeout(200)
    ok(pg.locator('#as-chat .msg.eu').count() == 1 and pg.locator('#as-chat .msg.bot').count() == 1, 'chip envia pergunta e recebe resposta')
    ok('regras do simulador' in pg.inner_text('#as-chat .msg.bot'), 'resposta marcada como "por regras, sem IA"')
    pg.fill('#as-pergunta', 'Como ajusto o PID?'); pg.press('#as-pergunta', 'Enter'); pg.wait_for_timeout(200)
    ok(pg.locator('#as-chat .msg.bot').count() == 2 and 'PID' in pg.inner_text('#as-chat .msg.bot >> nth=1'), 'Enter envia a pergunta e responde sobre PID')
    ok(pg.input_value('#as-pergunta') == '', 'campo limpo depois de enviar')
    pg.click('#as-conceitos button[data-topico=gap]'); pg.wait_for_timeout(200)
    ok(pg.locator('#as-chat .topico[data-topico=gap]').count() == 1, 'clicar num conceito mostra o conceito')
    pg.click('#as-chat .topico[data-topico=gap] .linha-botoes button >> nth=0'); pg.wait_for_timeout(300)
    ok(pg.evaluate('OficinaOBR.abaAtual') == 'pista', 'botão "Abrir Pista" do conceito navega', pg.evaluate('OficinaOBR.abaAtual'))
    pg.click('.abas button[data-aba=assistente]'); pg.wait_for_timeout(200)
    ok(pg.locator('#as-chat .msg').count() == 5, 'a conversa continua ao voltar para a aba', pg.locator('#as-chat .msg').count())
    pg.click('#as-limpar'); ok(pg.locator('#as-chat .msg').count() == 0, 'limpar conversa')

    # execução simulada recente entra no diagnóstico e na análise
    pg.evaluate("OficinaOBR.Registro.adicionar(OficinaOBR.Diag.um(OficinaOBR.clonar(OficinaOBR.estado.robo), OficinaOBR.clonar(OficinaOBR.PISTAS.curvas), OficinaOBR.estado.programa, 1, { ruido: false, rotulo: 'teste' }))")
    pg.click('#as-atualizar'); pg.wait_for_timeout(300)
    ok('Ainda não há execuções' not in pg.inner_text('#v-assistente'), 'com execução gravada, o diagnóstico passa a analisá-la')
    pg.click('.as-chip:has-text("Analise minha última execução")'); pg.wait_for_timeout(200)
    txt = pg.inner_text('#as-chat .msg.bot')
    ok('Última execução' in txt, 'análise da última execução', txt[:100].replace('\n', ' '))
    if pg.locator('#as-chat .as-replay').count():
        pg.click('#as-chat .as-replay >> nth=0'); pg.wait_for_timeout(300)
        ok(pg.evaluate('OficinaOBR.abaAtual') == 'replay', 'achado da execução abre o Replay')
        pg.click('.abas button[data-aba=assistente]'); pg.wait_for_timeout(200)

    # exportar o diagnóstico
    with pg.expect_download() as d: pg.click('#as-exportar')
    arq = out + '/diagnostico.txt'; d.value.save_as(arq)
    t = open(arq, encoding='utf-8').read()
    ok(t.startswith('Astro Simulation | Astrogenius Robotics Team') and 'DIAGNÓSTICO DO PROJETO' in t and 'ÚLTIMAS EXECUÇÕES SIMULADAS' in t, 'exportação em texto', len(t))
    pg.screenshot(path=out + '/assistente.png', full_page=False)

    # celular e tema escuro
    cel = b.new_page(viewport={'width': 390, 'height': 800}, color_scheme='dark')
    cel.on('pageerror', lambda e: erros.append('cel: ' + str(e)))
    cel.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    cel.goto(url); cel.wait_for_timeout(400)
    cel.click('.abas button[data-aba=assistente]') if cel.locator('.abas button[data-aba=assistente]').is_visible() else cel.evaluate('OficinaOBR.abrirAba("assistente")')
    cel.wait_for_timeout(300)
    cel.click('.as-chip >> nth=1'); cel.wait_for_timeout(200)
    larg = cel.evaluate('document.documentElement.scrollWidth')
    ok(larg <= 391, 'celular: sem rolagem horizontal', larg)
    cel.screenshot(path=out + '/assistente-cel.png', full_page=False)
    b.close()
print('saída em', out)
print('erros:', erros)
