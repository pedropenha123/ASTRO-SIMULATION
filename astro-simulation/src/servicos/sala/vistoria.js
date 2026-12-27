/* ===== Vistoria: confere o robô, o programa e os testes de um aluno e diz o que falta. ===== */
import { LARGURA_PADRAO_CM } from '../../dominio/sala/desafio.js';
import { ITENS_VISTORIA } from '../../dominio/sala/vistoria-itens.js';
import { avisosPrograma } from '../../dominio/programa/verificacao.js';
import { analisar } from '../../dominio/robo/geometria.js';
import { mapaPortas } from '../../dominio/robo/portas.js';
import { assinarPrograma } from '../analise/registro.js';

export const assinaturaDoPrograma = prog => assinarPrograma(prog.py || prog.js || prog);
/* o peso que o aluno digita não muda como o robô anda: fica fora da assinatura, senão os testes da sala perderiam a validade */
export const assinaturaDoRobo = robo => { const { pesos, pesoMedidoG, ...resto } = robo; return assinarPrograma(resto); };

const vazio = prog => prog.py !== undefined ? !String(prog.py).trim() : prog.js !== undefined ? !String(prog.js).trim() : !(prog.main && prog.main.length);

/* resumo de uma execução guardada, no formato que viaja na entrega (sem a trilha) */
export function resumoDoTeste(rec) {
  const r = rec.resultado;
  return { quando: rec.quando, pista: rec.pista.nome, assinaturaPrograma: rec.programa.assinatura, assinaturaRobo: rec.robo.snap ? assinaturaDoRobo(rec.robo.snap) : '',
    fim: r.fim || '', falha: r.falha || '', pontos: r.pontos, pontosMax: r.pontosMax || 0, tempo: r.tempo, falhas: r.falhas, concluiu: !!(r.fim && !r.falha) };
}

/* dossie: { robo, programa ({main...} ou {js} ou {py}), testes (resumos), declaracoes { id: true }, desafio }
   Devolve a lista de itens ligados no desafio, com status 'ok', 'falta' ou 'na' (não se aplica). */
export function vistoriar(dossie, desafio) {
  const { robo, programa, declaracoes = {} } = dossie;
  const cfg = desafio.vistoria, a = analisar(robo), tem = t => robo.pecas.some(p => p.tipo === t);
  const largMax = cfg.largMaxCm || LARGURA_PADRAO_CM;
  const meus = (dossie.testes || []).filter(t => t.pista === desafio.pista.nome && t.assinaturaPrograma === assinaturaDoPrograma(programa) && t.assinaturaRobo === assinaturaDoRobo(robo));
  const melhor = meus.reduce((m, t) => Math.max(m, t.pontos), 0);
  const sim = (ok, bom, ruim) => ({ status: ok ? 'ok' : 'falta', detalhe: ok ? bom : ruim });
  const declarou = id => sim(!!declaracoes[id], 'Declarado pelo aluno.', 'Ainda não declarado.');
  const avisos = vazio(programa) ? [] : avisosPrograma(robo, programa.py !== undefined || programa.js !== undefined ? { main: [], funcs: [] } : programa);
  const portas = mapaPortas(robo).total;
  const verifica = {
    alca: () => sim(tem('alca'), 'Há uma alça no robô.', 'Não há alça no robô.'),
    tracer: () => sim(!tem('tracer'), 'O robô não usa o Line Tracer.', 'O robô usa o MATRIX Line Tracer.'),
    laser: () => robo.pecas.some(p => p.tipo === 'ultra' && p.modelo === 'matrix') ? declarou('laser') : { status: 'na', detalhe: 'O robô não usa sensor a laser.' },
    hub: () => sim(tem('hub'), 'Hub encontrado.', 'Não há hub SPIKE no robô.'),
    anda: () => sim(a.anda, 'Há motor dos dois lados.', 'Falta motor em um dos lados.'),
    portas: () => sim(portas <= 6, portas + ' de 6 portas.', portas + ' portas em uso, o hub tem 6.'),
    programa: () => sim(!vazio(programa), 'Há programa.', 'O programa está vazio.'),
    combina: () => vazio(programa) ? { status: 'falta', detalhe: 'Sem programa para conferir.' } : sim(!avisos.length, 'Sem avisos de sensores.', avisos.join(' ')),
    teste: () => sim(meus.length > 0, meus.length + ' teste(s) com o robô e o programa atuais.', 'Nenhum teste na pista do desafio com o robô e o programa atuais.'),
    concluiu: () => sim(meus.some(t => t.concluiu), 'Há teste concluído.', 'Nenhum teste atual terminou sem travar.'),
    largura: () => sim(a.largura <= largMax + 1e-9, 'Largura de ' + a.largura.toFixed(1) + ' cm (limite ' + largMax + ' cm).', 'Largura de ' + a.largura.toFixed(1) + ' cm, o limite é ' + largMax + ' cm.'),
    pontos: () => cfg.pontosMin > 0 ? sim(melhor >= cfg.pontosMin, 'Melhor teste: ' + melhor + ' pontos.', 'Melhor teste atual: ' + melhor + ' de ' + cfg.pontosMin + ' pontos.') : { status: 'na', detalhe: 'O professor não definiu pontuação mínima.' },
  };
  const itens = [];
  for (const it of ITENS_VISTORIA) {
    const nivel = cfg.itens[it.id];
    if (!nivel || nivel === 'desligado') continue;
    const r = (verifica[it.id] || (() => declarou(it.id)))();
    const rotulo = it.id === 'largura' ? 'Largura de até ' + largMax + ' cm' : it.id === 'pontos' ? 'Pontuação mínima de ' + cfg.pontosMin + ' no teste' : it.rotulo;
    itens.push({ id: it.id, rotulo, grupo: it.grupo, tipo: it.tipo, nivel, ref: it.ref, dica: it.dica, status: r.status, detalhe: r.detalhe });
  }
  const faltam = n => itens.filter(i => i.status === 'falta' && i.nivel === n);
  return { itens, faltamObrigatorios: faltam('obrigatorio').length, faltamRecomendados: faltam('recomendado').length, aprovado: faltam('obrigatorio').length === 0, melhorPontos: melhor, testesAtuais: meus.length };
}

/* frase curta para o aviso na tela */
export function resumoFaltas(v) {
  const o = v.faltamObrigatorios, r = v.faltamRecomendados;
  if (!o && !r) return 'Vistoria sem pendências.';
  return [o ? o + (o === 1 ? ' item obrigatório faltando' : ' itens obrigatórios faltando') : '', r ? r + (r === 1 ? ' recomendado faltando' : ' recomendados faltando') : ''].filter(Boolean).join(' e ') + '.';
}
