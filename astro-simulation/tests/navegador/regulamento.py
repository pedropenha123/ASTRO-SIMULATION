import sys, json, os, tempfile
from playwright.sync_api import sync_playwright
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
    pg.click('.abas button[data-aba=programar]'); pg.wait_for_timeout(200)
    pg.select_option('#exemplos', 'obr'); pg.wait_for_timeout(300)
    pg.click('.abas button[data-aba=competicao]') if pg.locator('.abas button[data-aba=competicao]').is_visible() else pg.evaluate("OficinaOBR.abrirAba('competicao')")
    pg.wait_for_timeout(300)

    ok('regras "obr 2026" seguem o manual' in pg.inner_text('#v-competicao').lower(), 'a tela mostra a edição do regulamento (OBR 2026)')
    texto = pg.inner_text('#comp-confere')
    ok('Manual de Regras e Instruções' in texto and 'julho de 2026' in texto and 'obr.robocup.org.br' in texto, 'a conferência cita o documento, a data e o endereço')
    ok(pg.locator('#comp-confere tbody tr').count() >= 20, 'a conferência lista os itens do manual: %d' % pg.locator('#comp-confere tbody tr').count())

    # preset OBR 2026
    pg.select_option('#comp-regras', 'obr2026'); pg.wait_for_timeout(400)
    ok(pg.input_value('#comp-rodadas') == '3' and pg.is_checked('#comp-checkpoints') and pg.is_checked('#comp-multResgate') and pg.is_checked('#comp-descartarMenor'), 'preset OBR 2026 liga rodadas, checkpoints, multiplicadores e descarte')
    kp = pg.inner_text('#comp-confere .kpis').replace('\n', ' ').lower()
    ok('diferentes do manual 0' in kp, 'com o preset OBR 2026 nenhum item fica diferente do manual: ' + kp)

    # mudar uma regra atualiza a conferência e vira "Personalizado"
    pg.fill('#comp-tempoMax', '480'); pg.dispatch_event('#comp-tempoMax', 'change'); pg.wait_for_timeout(200)
    linha = pg.locator('#comp-confere tbody tr', has_text='Duração da rodada').inner_text().lower()
    ok('diferente do manual' in linha and '480' in linha, 'tempo de 480 s aparece como diferente do manual')
    ok(pg.input_value('#comp-regras') == 'custom', 'mudar um valor troca o preset para Personalizado')
    pg.select_option('#comp-regras', 'obr2026'); pg.wait_for_timeout(300)
    ok(pg.input_value('#comp-tempoMax') == '300', 'voltar ao preset restaura 300 s')

    # prova de 3 rodadas na pista da OBR: o total descarta a menor
    pg.select_option('#comp-prova', 'p:obr'); pg.wait_for_timeout(300)
    pg.select_option('#comp-regras', 'obr2026'); pg.wait_for_timeout(200)
    pg.click('#comp-rapida')
    pg.wait_for_function("document.querySelectorAll('#comp-relatorio table.tab tbody tr').length >= 3", timeout=240000); pg.wait_for_timeout(300)
    linhas = pg.locator('#comp-relatorio table.tab tbody tr')
    pontos = [int(linhas.nth(i).locator('td').nth(2).inner_text()) for i in range(3)]
    rel = pg.inner_text('#comp-relatorio')
    ok('Total (sem a menor)' in rel, 'o relatório usa "Total (sem a menor)" com 3 rodadas')
    esperado = sum(pontos) - min(pontos)
    ok(('%d pts' % esperado) in rel.replace('\n', ' '), 'total = soma das 3 rodadas menos a menor: %s -> %d' % (pontos, esperado))
    ok(all(x > 180 for x in pontos), 'com checkpoints o percurso OBR passa de 180 pontos: %s' % pontos)
    ok('checkpoints' in rel.lower(), 'o gráfico de origem dos pontos mostra os checkpoints')
    pg.screenshot(path=os.path.join(out, 'regulamento-competicao.png'), full_page=True)
    b.close()
print('erros:', erros)
sys.exit(1 if erros else 0)
