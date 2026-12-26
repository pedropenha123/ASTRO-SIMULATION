/* ===== Sala de aula: liga os controladores da sala ao projeto aberto, ao armazenamento do navegador e ao banco do Claude. ===== */
import { normalizarFisica } from '../../../dominio/configuracao/fisica.js';
import { normalizarRegras } from '../../../dominio/configuracao/regras.js';
import { clonar } from '../../../nucleo/matematica.js';
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { SalaAluno } from '../../../servicos/sala/aluno.js';
import { SalaProfessor } from '../../../servicos/sala/professor.js';
import { deslocamentoDoRelogio } from '../../../servicos/sala/relogio.js';
import { abrirTransporteOnline } from '../../../servicos/sala/transporte-online.js';
import { criarTransporteArquivo } from '../../../servicos/sala/transporte-arquivo.js';
import { resumoDoTeste } from '../../../servicos/sala/vistoria.js';
import { estado, programaAtual } from '../../app/estado.js';
import { aoMudar } from '../../app/navegacao.js';
import { TELAS } from '../../app/telas.js';

const armazenar = {
  ler(k) { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento: a sala continua, só não volta depois de recarregar */ } },
  apagar(k) { try { localStorage.removeItem(k); } catch (e) { /* ignora */ } },
};

export const Ligacao = { online: null, profOnline: null, profArquivo: null, aluno: null, aoMudar: () => {}, deslocamento: 0 };

/* o projeto do aluno como a vistoria o enxerga */
const lerDossie = declaracoes => ({
  robo: estado.robo, programa: programaAtual(), fonteProg: estado.fonteProg, academia: estado.academia, declaracoes,
  testes: Registro.carregar().filter(r => r.origem === 'simulado' && r.robo && r.robo.snap && r.programa && r.programa.assinatura).map(resumoDoTeste),
});

/* aplica a pista, as regras e a física do desafio e devolve o que havia antes */
function aplicar(desafio) {
  const anterior = { pista: clonar(estado.pista), regras: clonar(estado.regras), fisica: clonar(estado.fisica) };
  estado.pista = clonar(desafio.pista); estado.regras = normalizarRegras(desafio.regras); estado.fisica = normalizarFisica({ modo: desafio.fisica });
  TELAS.pista.sincronizar(); aoMudar('pista');
  return anterior;
}

function restaurar(anterior) {
  estado.pista = anterior.pista; estado.regras = anterior.regras; estado.fisica = anterior.fisica;
  TELAS.pista.sincronizar(); aoMudar('pista');
}

export async function iniciarLigacao(aoMudarSala) {
  Ligacao.aoMudar = aoMudarSala;
  Ligacao.online = await abrirTransporteOnline(window.claude).catch(() => null);
  Ligacao.deslocamento = Ligacao.online ? await deslocamentoDoRelogio() : 0;
  const comum = { armazenar, aoMudar: aoMudarSala };
  if (Ligacao.online) Ligacao.profOnline = new SalaProfessor({ ...comum, transporte: Ligacao.online });
  Ligacao.profArquivo = new SalaProfessor({ ...comum, transporte: criarTransporteArquivo() });
  Ligacao.aluno = new SalaAluno({ ...comum, transporte: Ligacao.online, deslocamento: Ligacao.deslocamento, lerDossie, aplicar, restaurar });
  Ligacao.aluno.retomar();
  for (const p of [Ligacao.profOnline, Ligacao.profArquivo]) if (p) await p.retomar().catch(() => false);
  aoMudarSala();
}

/* a sala do professor que está aberta agora, se houver */
export const professorAtivo = () => [Ligacao.profOnline, Ligacao.profArquivo].find(p => p && p.sala) || null;
