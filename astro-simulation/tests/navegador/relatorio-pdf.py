import sys, subprocess
from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
url = (Path(__file__).resolve().parents[2] / 'dist' / 'Astro Simulation.html').as_uri()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)

def texto_pdf(caminho):
    r = subprocess.run(['pdftotext', '-layout', caminho, '-'], capture_output=True, text=True)
    return ' '.join(r.stdout.split())

def checar(caminho, nome):
    dados = Path(caminho).read_bytes()
    ok(dados[:5] == b'%PDF-' and dados.rstrip().endswith(b'%%EOF') and len(dados) > 4000, '%s: arquivo PDF de %d bytes' % (nome, len(dados)))
    q = subprocess.run(['qpdf', '--check', caminho], capture_output=True, text=True)
    ok(q.returncode == 0 and 'No syntax or stream encoding errors' in q.stdout, '%s: qpdf aceita' % nome)
    return texto_pdf(caminho)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    pg = ctx.new_page()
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

    rodar_prova('obr', 'p:curvas')
    rodar_prova('simples', 'p:curvas')

    # dado real importado por CSV
    csv = Path(out) / 'reais.csv'
    csv.write_text('data,prova,tempo_s,pontos,falhas,observacao\n2026-12-12,Treino na mesa,95.2,150,1,bateria baixa\n', encoding='utf-8')
    pg.click('.abas button[data-aba=desempenho]'); pg.wait_for_timeout(500)
    pg.set_input_files('#dp-arq', str(csv)); pg.wait_for_timeout(500)

    # ---- relatório de desempenho: tudo
    ok(pg.locator('#dp-pdf').count() == 1, 'botão "Relatório em PDF" na aba Desempenho')
    with pg.expect_download() as d:
        pg.click('#dp-pdf')
    dl = d.value
    ok(dl.suggested_filename.endswith('.pdf') and dl.suggested_filename.startswith('relatorio_desempenho_'), 'nome do arquivo: ' + dl.suggested_filename)
    f1 = out + '/relatorio-tudo.pdf'; dl.save_as(f1)
    t = checar(f1, 'desempenho (tudo)')
    ok('Relatório de desempenho' in t and 'Dados simulados' in t and 'Provas reais' in t, 'seções simulado e real')
    ok('Treino na mesa' in t and 'bateria baixa' in t, 'a prova real importada aparece')
    ok('Execução em destaque' not in t, 'sem linha aberta, não há execução em destaque')
    ok('Curvas e gaps' in t and 'Por pista' in t and 'Por programa' in t, 'tabelas por pista e por programa')
    ok('Programa em blocos (versão 1)' in t and 'Programa em blocos (versão 2)' in t, 'dois programas em blocos diferentes aparecem como versões 1 e 2')

    # ---- só simulado, com uma execução em destaque
    pg.select_option('#dp-origem', 'simulado'); pg.wait_for_timeout(300)
    pg.locator('#dp-corpo tbody tr[data-id]').first.click(); pg.wait_for_timeout(300)
    with pg.expect_download() as d:
        pg.click('#dp-pdf')
    f2 = out + '/relatorio-simulado.pdf'; d.value.save_as(f2)
    t = checar(f2, 'desempenho (só simulado, com destaque)')
    ok('Origem: só simulado' in t, 'o filtro aparece no cabeçalho')
    ok('Nenhum resultado real' in t and 'Treino na mesa' not in t, 'sem real quando o filtro é só simulado')
    ok('Execução em destaque' in t and 'Observações do analisador' in t, 'linha aberta entra como execução em destaque')

    # ---- filtro sem resultado
    pg.select_option('#dp-origem', 'real'); pg.select_option('#dp-contexto', 'pista'); pg.wait_for_timeout(300)
    n = pg.evaluate("document.querySelectorAll('#dp-corpo tbody tr[data-id]').length")
    if n == 0:
        pg.click('#dp-pdf'); pg.wait_for_timeout(300)
        ok('não há execuções' in pg.inner_text('body').lower(), 'filtro vazio avisa em vez de gerar PDF vazio')
    pg.select_option('#dp-origem', 'todas'); pg.select_option('#dp-contexto', 'todos'); pg.wait_for_timeout(300)

    # ---- comparação lado a lado em PDF
    cb = pg.locator('#dp-corpo input[type=checkbox]')
    cb.nth(0).click(); cb.nth(1).click(); pg.wait_for_timeout(300)
    pg.click('#dp-lado'); pg.wait_for_timeout(800)
    ok(pg.locator('#rl-pdf').count() == 1, 'botão "Exportar comparação (PDF)" no replay lado a lado')
    with pg.expect_download() as d:
        pg.click('#rl-pdf')
    f3 = out + '/comparacao.pdf'; d.value.save_as(f3)
    t = checar(f3, 'comparação')
    ok('Comparação de duas execuções' in t and 'O que mudou entre as duas' in t and 'Trajetórias sobrepostas' in t, 'seções da comparação')
    ok('Página 1 de' in t, 'rodapé com número de página')

    # ---- dentro do Claude (capacidade "downloads"): o PDF vai como bytes, não como texto
    pg2 = ctx.new_page()
    pg2.add_init_script("""
      window.__salvos = [];
      window.claude = { use: async nome => nome === 'downloads' ? { save: async o => { window.__salvos.push({ filename: o.filename, tipo: Object.prototype.toString.call(o.data), tam: o.data.length, inicio: String.fromCharCode(...Array.from(o.data.slice(0, 5))) }); } } : null };
    """)
    pg2.on('pageerror', lambda e: erros.append('pageerror (claude): ' + str(e)))
    pg2.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg2.goto(url); pg2.wait_for_timeout(600)
    pg2.evaluate("OficinaOBR.abrirAba('desempenho')"); pg2.wait_for_timeout(300)
    ok(pg2.locator('#dp-pdf').count() == 1, 'dentro do Claude: botão do PDF existe')
    pg2.click('#dp-pdf'); pg2.wait_for_timeout(600)
    salvos = pg2.evaluate("window.__salvos")
    print(salvos)
    ok(len(salvos) == 1 and salvos[0]['filename'].endswith('.pdf') and salvos[0]['tipo'] == '[object Uint8Array]' and salvos[0]['inicio'] == '%PDF-' and salvos[0]['tam'] > 4000, 'dentro do Claude: o PDF vai para downloads.save como bytes (Uint8Array)')
    pg2.evaluate("(() => { const l = OficinaOBR.Registro.carregar().filter(r => r.origem !== 'real'); OficinaOBR.TELAS.replay.abrirComparacao(l[l.length - 2].id, l[l.length - 1].id); })()"); pg2.wait_for_timeout(700)
    pg2.click('#rl-pdf'); pg2.wait_for_timeout(600)
    salvos = pg2.evaluate("window.__salvos")
    ok(len(salvos) == 2 and salvos[1]['filename'] == 'comparacao_replay.pdf' and salvos[1]['inicio'] == '%PDF-', 'dentro do Claude: a comparação também sai como PDF')
    b.close()
print('erros:', erros)
sys.exit(1 if erros else 0)
