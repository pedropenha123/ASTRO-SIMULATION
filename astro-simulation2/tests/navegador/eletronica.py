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
    pg.click('.abas button[data-aba=eletronica]'); pg.wait_for_timeout(400)
    ok(pg.locator('.esq-el').count() == 1, 'eletrônica: esquema')
    print(pg.inner_text('#v-eletronica .diag')[:600].replace('\n', ' | '))
    pg.screenshot(path=out + '/eletr1.png', full_page=True)
    # liga o motor esquerdo e o direito na mesma porta -> erro
    pg.click('g[data-chave=MOTOR_E]'); pg.click('g[data-porta=F]'); pg.wait_for_timeout(200)
    ok(pg.evaluate("OficinaOBR.estado.robo.ligacoes.MOTOR_E") == 'F', 'ligação MOTOR_E -> F gravada no robô')
    pg.select_option('#el-porta-MOTOR_D', 'F'); pg.wait_for_timeout(200)
    t = pg.inner_text('#v-eletronica .diag')
    ok('Conflito na porta F' in t, 'conflito de porta detectado')
    pg.screenshot(path=out + '/eletr2.png', full_page=True)
    # o código gerado segue as portas
    cod = pg.evaluate("OficinaOBR.gerarSpike(OficinaOBR.estado.robo, OficinaOBR.estado.programa).split('\\n').filter(l => l.startsWith('MOTOR_')).join(' / ')")
    print('código:', cod)
    ok('MOTOR_E = port.F' in cod, 'código SPIKE usa a porta escolhida')
    ok('Código SPIKE gerado' .upper() in pg.inner_text('#v-eletronica').upper(), 'cartão de coerência')
    pg.click('#el-auto'); pg.wait_for_timeout(200)
    t = pg.inner_text('#v-eletronica .diag')
    ok('Conflito' not in t, 'automático remove o conflito')
    # robô com portas demais: copia sensores LEGO
    r = pg.evaluate("""(() => { const r = OficinaOBR.clonar(OficinaOBR.estado.robo); for (const p of r.pecas) if (p.tipo==='linha'||p.tipo==='cor'||p.tipo==='ultra') p.modelo='lego'; return OficinaOBR.verificarEletrica(r, OficinaOBR.estado.programa).itens.map(i=>i.nivel+': '+i.titulo) })()""")
    print(r)
    ok(any('Portas demais' in x for x in r), 'portas demais com tudo LEGO')
    b.close()
print('erros:', erros)
