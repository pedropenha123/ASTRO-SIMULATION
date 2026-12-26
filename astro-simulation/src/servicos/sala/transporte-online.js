/* ===== Transporte ao vivo: a sala no banco de dados do artefato (capacidade `db`). ===== */

/* Regras de acesso que o artefato precisa declarar ao ser atualizado (uma vez, quando o link for criado ou atualizado):
   - turma/<PIN>: o professor (Editor ou dono) escreve, todos leem.
   - alunos/<id>: cada aluno (Colaborador) escreve só o próprio documento e o que está abaixo dele; só o professor lê todos. */
export const REGRAS_DB = [
  { path: 'turma', read: 'view', write: 'admin' },
  { path: 'alunos', read: 'admin', write: 'admin' },
  { path: 'alunos/{self}', read: 'interact', write: 'interact' },
];

export class ErroSala extends Error {
  constructor(codigo, mensagem) { super(mensagem); this.codigo = codigo; }
}

/* traduz um erro do banco para uma frase que o aluno ou o professor entendem */
export function erroDoBanco(e) {
  const c = e && e.code;
  if (c === 'invalid_argument') return new ErroSala('sem_permissao', 'Sem permissão para usar a sala. Peça ao professor para dar acesso de Colaborador a você no menu Compartilhar.');
  if (c === 'quota_exceeded' || c === 'resource_exhausted') return new ErroSala('limite', 'O banco da sala está cheio ou ocupado. Tente de novo em instantes.');
  if (c === 'revoked' || c === 'unavailable') return new ErroSala('sem_conexao', 'A sala ao vivo não está acessível agora. Confira a internet.');
  return e instanceof ErroSala ? e : new ErroSala('erro', 'Não foi possível falar com a sala: ' + ((e && e.message) || 'erro desconhecido') + '.');
}

const proteger = async f => { try { return await f(); } catch (e) { throw erroDoBanco(e); } };

/* cada documento do banco aceita até 256 KiB; uma pista importada do scanner pode passar disso */
const LIMITE_DOC = 235 * 1024;
function cabeNoDocumento(dados, oQue) {
  const kb = Math.round(JSON.stringify(dados).length / 1024);
  if (kb * 1024 > LIMITE_DOC) throw new ErroSala('grande', oQue + ' ficou com ' + kb + ' KB e o banco da sala aceita no máximo 256 KB por documento. Se for por causa de uma pista importada do scanner, abra a sala por arquivo ou escolha uma pista menor.');
}

export function criarTransporteOnline(db, user) {
  const turma = pin => db.doc('turma/' + pin);
  const aluno = id => db.doc('alunos/' + id);
  return {
    nome: 'online', aoVivo: true,
    identidade: () => user.id(),
    abrirSala: sala => proteger(() => { cabeNoDocumento(sala, 'O desafio'); return turma(sala.pin).set(sala); }),
    lerSala: pin => proteger(async () => { const s = await turma(pin).get(); return s.exists ? s.data() : null; }),
    atualizarSala: (pin, mudanca) => proteger(() => turma(pin).update(mudanca)),
    ouvirSala: (pin, aoReceber, aoFalhar) => turma(pin).onSnapshot(s => aoReceber(s.exists ? s.data() : null), e => aoFalhar && aoFalhar(erroDoBanco(e))),
    ouvirAlunos: (pin, aoReceber, aoFalhar) => db.collection('alunos').where('pin', '==', pin)
      .onSnapshot(q => aoReceber(q.docs.map(d => Object.assign({ id: d.id }, d.data()))), e => aoFalhar && aoFalhar(erroDoBanco(e))),
    entrar: (id, dados) => proteger(() => aluno(id).set(dados)),
    atualizarAluno: (id, mudanca) => proteger(() => aluno(id).update(mudanca)),
    enviarEntrega: (id, pin, entrega) => proteger(() => { cabeNoDocumento(entrega, 'A entrega'); return aluno(id).collection('entregas').doc(pin).set(entrega); }),
    lerEntrega: (id, pin) => proteger(async () => { const s = await aluno(id).collection('entregas').doc(pin).get(); return s.exists ? s.data() : null; }),
  };
}

/* usa o banco do artefato quando existe (só no link do Astro Simulation, com a conta logada). Devolve null se não houver. */
export async function abrirTransporteOnline(claude) {
  if (!claude || !claude.use) return null;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  return db && user ? criarTransporteOnline(db, user) : null;
}
