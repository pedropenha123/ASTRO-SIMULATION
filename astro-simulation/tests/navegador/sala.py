import sys, json, re
from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
raiz = Path(__file__).resolve().parents[2]
url = (raiz / 'dist' / 'Astro Simulation.html').as_uri()
banco = (raiz / 'tests' / 'auxiliares' / 'banco-falso.js').read_text()
out = os.environ.get('SAIDA_TESTES') or tempfile.mkdtemp(prefix='astro-simulation-')
erros = []
def ok(c, msg):
    print(('ok   ' if c else 'FALHA ') + msg)
    if not c: erros.append(msg)

# cada página tem o próprio localStorage (prefixo), menos o banco falso, que as páginas do mesmo navegador compartilham
PREFIXO = """(function () { const P = '%s:', mant = k => k === 'fakedb';
  const g = Storage.prototype.getItem, s = Storage.prototype.setItem, r = Storage.prototype.removeItem;
  Storage.prototype.getItem = function (k) { return g.call(this, mant(k) ? k : P + k); };
  Storage.prototype.setItem = function (k, v) { return s.call(this, mant(k) ? k : P + k, v); };
  Storage.prototype.removeItem = function (k) { return r.call(this, mant(k) ? k : P + k); }; })();"""
STUB = """(function () { const f = BancoFalso.criarBancoFalso(BancoFalso.armazemLocalStorage('fakedb'), { nivel: '%s', uid: %s });
  window.__salvos = [];
  window.claude = { use: async n => n === 'db' ? f.db : n === 'user' ? f.user : n === 'downloads' ? { save: async o => { window.__salvos.push(o); } } : null }; })();"""

def pagina(ctx, pref, nivel, uid, largura=1440, altura=900):
    pg = ctx.new_page()
    pg.set_viewport_size({'width': largura, 'height': altura})
    pg.on('pageerror', lambda e: erros.append(pref + ' pageerror: ' + str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append(pref + ' console: ' + m.text))
    pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    pg.add_init_script(PREFIXO % pref)
    pg.add_init_script(banco)
    pg.add_init_script(STUB % (nivel, json.dumps(uid)))
    pg.goto(url); pg.wait_for_timeout(500)
    return pg

def abrir_sala_tab(pg, papel):
    pg.evaluate("OficinaOBR.abrirAba('sala')"); pg.wait_for_selector('#papel-' + papel)
    if pg.get_attribute('#papel-' + papel, 'aria-pressed') != 'true': pg.click('#papel-' + papel)
    pg.wait_for_timeout(200)

def rodar_teste(pg):
    pg.evaluate("OficinaOBR.abrirAba('competicao')"); pg.wait_for_selector('#comp-rapida')
    pg.fill('#comp-rodadas', '1'); pg.dispatch_event('#comp-rodadas', 'change')
    pg.click('#comp-rapida')
    pg.wait_for_selector('#comp-relatorio table', timeout=90000)
    pg.wait_for_timeout(300)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context()
    prof = pagina(ctx, 'P', 'admin', 'prof')
    ana = pagina(ctx, 'A', 'interact', 'u_ana', 1440, 900)
    bia = pagina(ctx, 'B', 'interact', 'u_bia', 390, 800)

    # ---------- professor abre a sala ----------
    abrir_sala_tab(prof, 'professor')
    ok(prof.locator('#sp-abrir').count() == 1 and prof.locator('#sp-tipo option[value=online]:not([disabled])').count() == 1, 'professor: formulário com a opção ao vivo habilitada')
    ok(prof.locator('[id^=sp-nivel-]').count() == 18, 'professor: um seletor de nível por item da vistoria (%d)' % prof.locator('[id^=sp-nivel-]').count())
    prof.fill('#sp-titulo', 'Volta com resgate'); prof.fill('#sp-desc', 'Complete a volta sem sair da linha.')
    prof.fill('#sp-prazo', '30'); prof.fill('#sp-rodada', '60')
    prof.select_option('#sp-regras', 'treino')
    prof.click('#sp-abrir'); prof.wait_for_selector('#sp-pin')
    pin = re.sub(r'\D', '', prof.inner_text('#sp-pin'))
    ok(len(pin) == 6, 'professor: a sala abre com PIN de 6 números (%s)' % pin)
    ok(prof.is_disabled('#sp-encerrar') and not prof.is_disabled('#sp-iniciar'), 'professor: pode iniciar, ainda não encerrar')
    prof.screenshot(path=out + '/sala-professor-espera.png')

    # ---------- alunos entram ----------
    abrir_sala_tab(ana, 'aluno')
    ok(ana.locator('#sa-pin').count() == 1 and ana.locator('#faixa-sala').is_hidden(), 'aluno: tela de entrada e sem faixa')
    ana.fill('#sa-pin', pin[:3] + ' ' + pin[3:]); ana.fill('#sa-nome', 'Ana'); ana.click('#sa-entrar')
    ana.wait_for_selector('#sa-espera')
    ok(ana.locator('#faixa-sala').is_visible() and 'aguardando' in ana.inner_text('#faixa-sala').lower(), 'aluno: faixa mostra que aguarda o professor')
    # PIN errado
    abrir_sala_tab(bia, 'aluno')
    bia.fill('#sa-pin', '999999'); bia.fill('#sa-nome', 'Bia'); bia.click('#sa-entrar'); bia.wait_for_timeout(300)
    ok('Não encontrei a sala' in bia.inner_text('#sa-erro'), 'aluno: PIN errado mostra erro claro')
    bia.fill('#sa-pin', pin); bia.click('#sa-entrar'); bia.wait_for_selector('#sa-espera')
    prof.wait_for_function("document.querySelectorAll('#sp-turma tbody tr').length === 2")
    ok(prof.inner_text('#sp-turma tbody tr:nth-child(1)').startswith('Ana') and 'na sala' in prof.inner_text('#sp-turma tbody').lower(), 'professor: vê Ana e Bia na sala, em ordem alfabética')
    estavaPista = ana.evaluate("OficinaOBR.estado.pista.nome")

    # ---------- início ----------
    prof.click('#sp-iniciar')
    ana.wait_for_selector('#sa-entregar'); bia.wait_for_selector('#sa-entregar')
    ok(ana.evaluate("OficinaOBR.estado.pista.nome") == 'Sala: Volta com resgate' and ana.evaluate("OficinaOBR.estado.regras.tempoMax") == 60, 'aluno: a pista e a duração da rodada do desafio foram aplicadas')
    ok(re.match(r'^(29|30):\d\d$', ana.inner_text('#fx-tempo')) is not None, 'aluno: faixa mostra a contagem regressiva de 30 min (%s)' % ana.inner_text('#fx-tempo'))
    t1 = ana.inner_text('#fx-tempo'); ana.wait_for_timeout(2200)
    ok(ana.inner_text('#fx-tempo') != t1, 'a contagem regressiva anda')
    ok(prof.inner_text('#sp-tempo') != '', 'professor: vê o tempo restante da turma')
    ok(ana.locator('#sa-vistoria .vist-item[data-item=teste][data-status=falta]').count() == 1 and ana.locator('#sa-vistoria .vist-item[data-item=alca][data-status=ok]').count() == 1, 'aluno: a vistoria mostra a alça ok e o teste faltando')
    ana.screenshot(path=out + '/sala-aluno-ativa.png')

    # ---------- entrega com itens faltando: aviso na tela ----------
    ana.click('#sa-entregar'); ana.wait_for_selector('#aviso-vistoria')
    txt = ana.inner_text('#aviso-vistoria')
    ok('faltam itens da vistoria obr' in txt.lower() and 'teste na pista do desafio' in txt.lower() and 'um único interruptor' in txt.lower(), 'aviso na tela lista o que falta (teste e botão de partida)')
    ok(ana.locator('#av-forcar').count() == 1, 'aviso: dá para entregar mesmo assim (modo avisar)')
    ana.screenshot(path=out + '/sala-aviso-vistoria.png')
    ana.keyboard.press('Escape'); ana.wait_for_timeout(200)
    ok(ana.locator('#aviso-vistoria').count() == 0, 'Esc fecha o aviso')
    ok('fazendo' in prof.inner_text('#sp-turma tbody').lower(), 'professor: nada foi entregue, os alunos aparecem como fazendo')

    # ---------- o aluno corrige: teste na pista, declarações ----------
    rodar_teste(ana)
    ana.evaluate("OficinaOBR.abrirAba('sala')"); ana.wait_for_selector('#sa-vistoria')
    ok(ana.locator('#sa-vistoria .vist-item[data-item=teste][data-status=ok]').count() == 1, 'depois de rodar na pista do desafio, o teste conta na vistoria')
    for cx in ana.locator('#sa-vistoria input[data-decl]').all(): cx.check()
    ana.wait_for_timeout(200)
    ok(ana.locator('#sa-vist-resumo.ok').count() == 1 and 'vistoria ok' in ana.inner_text('#faixa-sala').lower(), 'declarando os itens: vistoria sem pendências, faixa fica verde')
    # mudar o robô invalida o teste
    ana.evaluate("OficinaOBR.estado.robo.rpm = 100; OficinaOBR.aoMudar && OficinaOBR.aoMudar('robo')")
    ana.evaluate("OficinaOBR.abrirAba('montar')"); ana.evaluate("OficinaOBR.abrirAba('sala')"); ana.wait_for_timeout(300)
    ok(ana.locator('#sa-vistoria .vist-item[data-item=teste][data-status=falta]').count() == 1, 'mudar o robô depois do teste faz o teste faltar de novo')
    ana.evaluate("OficinaOBR.estado.robo.rpm = %d" % 185)
    ana.evaluate("OficinaOBR.abrirAba('montar')"); ana.evaluate("OficinaOBR.abrirAba('sala')"); ana.wait_for_timeout(300)
    ok(ana.locator('#sa-vistoria .vist-item[data-item=teste][data-status=ok]').count() == 1, 'voltando o robô ao que era, o teste vale de novo')
    ana.click('#fx-entregar'); ana.wait_for_selector('#sa-enviada')
    ok(ana.locator('#aviso-vistoria').count() == 0 and 'vistoria completa' in ana.inner_text('#v-sala').lower(), 'Ana entrega pela faixa, sem aviso, com a vistoria completa')
    try:
        prof.wait_for_function("document.querySelector('#sp-turma tbody tr') && document.querySelector('#sp-turma tbody tr').innerText.toLowerCase().includes('aprovada')", timeout=8000)
        ok(True, 'professor vê a entrega de Ana como aprovada')
    except Exception:
        ok(False, 'professor vê a entrega de Ana como aprovada: ' + prof.inner_text('#sp-turma').replace('\n', ' | '))
        prof.click('#sp-turma tbody tr:nth-child(1)'); prof.wait_for_timeout(500)
        print(prof.inner_text('#sp-detalhe')[:1500])

    # ---------- Bia entrega mesmo assim, com pendências ----------
    bia.click('#sa-entregar'); bia.wait_for_selector('#aviso-vistoria')
    bia.screenshot(path=out + '/sala-aviso-celular.png')
    ok(bia.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), 'celular: o aviso não gera rolagem horizontal')
    bia.click('#av-forcar'); bia.wait_for_selector('#sa-enviada')
    prof.wait_for_function("[...document.querySelectorAll('#sp-turma tbody tr')].some(r => r.innerText.startsWith('Bia') && r.innerText.toLowerCase().includes('faltam'))")
    ok(True, 'professor vê a entrega de Bia com itens faltando')
    prof.click('#sp-turma tbody tr:nth-child(2)'); prof.wait_for_selector('#sp-detalhe .vist-item')
    ok(prof.locator('#sp-detalhe .vist-item[data-status=falta]').count() >= 5, 'professor: o detalhe mostra os itens que faltaram a Bia')
    prof.screenshot(path=out + '/sala-professor-turma.png', full_page=True)
    ok(prof.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), 'professor: sem rolagem horizontal')

    # ---------- planilha e projeto do aluno ----------
    prof.click('#sp-csv'); prof.wait_for_timeout(300)
    csv = prof.evaluate("window.__salvos.find(s => s.filename.endsWith('.csv')).data")
    linhas = csv.strip().split('\n')
    ok(len(linhas) == 3 and linhas[1].startswith('Ana,entregue') and linhas[2].startswith('Bia,entregue') and ',sim,' in linhas[1], 'CSV da turma: cabeçalho e uma linha por aluno ' + repr(csv[:200]))
    prof.click('#sp-turma tbody tr:nth-child(1)'); prof.wait_for_selector('#sp-projeto'); prof.click('#sp-projeto'); prof.wait_for_timeout(300)
    proj = json.loads(prof.evaluate("window.__salvos.find(s => s.filename.startsWith('projeto_')).data"))
    ok(proj['pista']['nome'] == 'Sala: Volta com resgate' and len(proj['robo']['pecas']) > 5, 'projeto do aluno baixa no formato de "Abrir projeto"')

    # ---------- recarregar mantém a sala ----------
    ana.reload(); ana.wait_for_timeout(1200)
    ok(ana.locator('#faixa-sala').is_visible() and 'entregue' in ana.inner_text('#faixa-sala').lower(), 'aluno recarrega a página e continua na sala, com a entrega registrada')
    prof.reload(); prof.wait_for_timeout(1200); abrir_sala_tab(prof, 'professor')
    ok(prof.locator('#sp-pin').count() == 1 and re.sub(r'\D', '', prof.inner_text('#sp-pin')) == pin, 'professor recarrega e volta para a mesma sala')

    # ---------- encerrar ----------
    prof.click('#sp-encerrar')
    bia.wait_for_function("document.querySelector('#faixa-sala').innerText.toLowerCase().includes('encerrou')")
    ok(True, 'o encerramento chega ao aluno')
    abrir_sala_tab(bia, 'aluno'); bia.wait_for_selector('#sa-encerrada')
    bia.click('#sa-sair'); bia.wait_for_timeout(300)
    ok(bia.evaluate("OficinaOBR.estado.pista.nome") == estavaPista and bia.locator('#faixa-sala').is_hidden(), 'aluno sai da sala: a pista de antes volta e a faixa some')
    ana.screenshot(path=out + '/sala-aluno-entregue.png')

    # ---------- tema escuro ----------
    prof.emulate_media(color_scheme='dark'); prof.wait_for_timeout(200)
    prof.screenshot(path=out + '/sala-professor-escuro.png', full_page=True)

    # ---------- por arquivo (sem conta): páginas sem o Claude ----------
    ctxP = b.new_context(accept_downloads=True); ctxA = b.new_context(accept_downloads=True)
    def solta(ctx_, v=(1440, 900)):
        pg = ctx_.new_page(); pg.set_viewport_size({'width': v[0], 'height': v[1]})
        pg.on('pageerror', lambda e: erros.append('arq pageerror: ' + str(e)))
        pg.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and erros.append('arq console: ' + m.text))
        pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
        pg.goto(url); pg.wait_for_timeout(500); return pg
    pa = solta(ctxP); al = solta(ctxA)
    abrir_sala_tab(pa, 'professor')
    ok(pa.locator('#sp-tipo option[value=online]').is_disabled() and 'por arquivo' in pa.inner_text('#sp-nota-tipo'), 'sem Claude: só a sala por arquivo, com a explicação')
    pa.fill('#sp-titulo', 'Prova em casa'); pa.fill('#sp-prazo', '20'); pa.click('#sp-abrir'); pa.wait_for_selector('#sp-codigo')
    pa.wait_for_function("document.querySelector('#sp-codigo').value.startsWith('ASTRO')")
    codigo = pa.input_value('#sp-codigo'); pinA = re.sub(r'\D', '', pa.inner_text('#sp-pin'))
    ok(pa.is_disabled('#sp-iniciar') if pa.locator('#sp-iniciar').count() else True, 'por arquivo: não há botão de início central')
    abrir_sala_tab(al, 'aluno')
    ok(al.is_disabled('#sa-entrar') and al.is_disabled('#sa-pin'), 'aluno sem Claude: entrada ao vivo desabilitada')
    al.fill('#sa-codigo', 'texto qualquer'); al.fill('#sa-nome2', 'Eva'); al.click('#sa-entrar-codigo'); al.wait_for_timeout(300)
    ok('não é um código' in al.inner_text('#sa-erro2'), 'código inválido: erro claro')
    al.fill('#sa-codigo', codigo); al.click('#sa-entrar-codigo'); al.wait_for_selector('#sa-comecar')
    ok('começar desafio' in al.inner_text('#faixa-sala').lower(), 'faixa convida a começar')
    al.click('#sa-comecar'); al.wait_for_selector('#sa-entregar')
    ok(al.evaluate("OficinaOBR.estado.pista.nome") == 'Sala: Prova em casa', 'por arquivo: o desafio é aplicado ao começar')
    rodar_teste(al)
    al.evaluate("OficinaOBR.abrirAba('sala')"); al.wait_for_selector('#sa-vistoria')
    for cx in al.locator('#sa-vistoria input[data-decl]').all(): cx.check()
    al.click('#sa-entregar'); al.wait_for_selector('#sa-baixar')
    with al.expect_download() as d: al.click('#sa-baixar')
    arq = out + '/entrega-eva.json'; d.value.save_as(arq)
    ent = json.load(open(arq))
    ok(ent['formato'] == 'astro-entrega' and ent['aluno'] == 'Eva' and ent['pin'] == pinA and ent['vistoria']['aprovado'], 'por arquivo: o aluno baixa a entrega com a vistoria aprovada')
    pa.set_input_files('#sp-importar', arq); pa.wait_for_function("document.querySelector('#sp-turma tbody tr')")
    ok('Eva' in pa.inner_text('#sp-turma') and 'aprovada' in pa.inner_text('#sp-turma').lower(), 'por arquivo: o professor importa e vê a vistoria aprovada')
    ok('importada' in pa.inner_text('#sp-msgs'), 'por arquivo: mensagem confirma a importação')
    pa.set_input_files('#sp-importar', arq); pa.wait_for_timeout(500)
    ok(pa.locator('#sp-turma tbody tr').count() == 1, 'importar a mesma entrega de novo não duplica o aluno')
    # entrega de outra sala
    ent2 = dict(ent); ent2['pin'] = '111111'; open(out + '/entrega-outra.json', 'w').write(json.dumps(ent2))
    pa.set_input_files('#sp-importar', out + '/entrega-outra.json'); pa.wait_for_timeout(500)
    ok('outra sala' in pa.inner_text('#sp-msgs'), 'entrega de outra sala é recusada com explicação')
    pa.reload(); pa.wait_for_timeout(1000); abrir_sala_tab(pa, 'professor')
    ok(pa.locator('#sp-turma tbody tr').count() == 1, 'por arquivo: as entregas importadas continuam depois de recarregar')
    pa.screenshot(path=out + '/sala-professor-arquivo.png', full_page=True)
    b.close()

print('erros:', erros)
sys.exit(1 if erros else 0)
