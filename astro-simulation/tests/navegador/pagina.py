"""A página do GitHub Pages: gera com ferramentas/pagina.mjs, serve por http numa subpasta (como o Pages faz) e abre."""
import json, os, subprocess, tempfile, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
raiz = Path(__file__).resolve().parents[2]
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)

site = Path(tempfile.mkdtemp(prefix='pages-'))
pasta = site / 'ASTRO-SIMULATION'
r = subprocess.run(['node', str(raiz / 'ferramentas' / 'pagina.mjs'), str(pasta)], capture_output=True, text=True)
ok(r.returncode == 0, 'pagina.mjs roda sem erro')
ok((pasta / 'index.html').exists() and (pasta / '.nojekyll').exists(), 'gera index.html e .nojekyll')
ok((pasta / 'index.html').read_bytes() == (raiz / 'dist' / 'astro-simulation.html').read_bytes(), 'index.html é o build atual')

class Quieto(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quieto, directory=str(site)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%d/ASTRO-SIMULATION/' % srv.server_address[1]

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1360, 'height': 900})
    pg.on('pageerror', lambda e: erros.append('pageerror: ' + str(e)))
    falhas = []
    pg.on('requestfailed', lambda q: falhas.append(q.url))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.goto(url); pg.wait_for_timeout(600)
    ok('Astro Simulation' in pg.title(), 'abre por http na subpasta com o título certo')
    ok(pg.evaluate("typeof OficinaOBR") == 'object', 'o programa inicia')
    for aba in ['montar', 'pista', 'competicao', 'importar', 'competicoes', 'sala']:
        pg.evaluate("OficinaOBR.abrirAba('%s')" % aba); pg.wait_for_timeout(150)
        ok(pg.evaluate("document.querySelector('#v-%s') && !document.querySelector('#v-%s').hidden" % (aba, aba)), 'abre a aba ' + aba)
    # a sala por arquivo funciona sem o banco do Claude
    pg.evaluate("OficinaOBR.abrirAba('sala')"); pg.wait_for_timeout(300)
    txt = pg.locator('#v-sala').inner_text().lower()
    ok('arquivo' in txt, 'sala: o modo por arquivo aparece')
    pg.screenshot(path=out + '/pagina-pages.png')
    so_fontes = [u for u in falhas if 'fonts.googleapis.com' not in u]
    ok(not so_fontes, 'nenhum pedido falhou além das fontes bloqueadas no teste: ' + ', '.join(so_fontes[:3]))
    b.close()
srv.shutdown()
print('erros:', json.dumps(erros))
