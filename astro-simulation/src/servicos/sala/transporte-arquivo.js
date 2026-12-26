/* ===== Transporte por arquivo: sem conta e sem internet. O professor passa o código do desafio e importa as entregas. ===== */

const chaveDe = nome => String(nome).trim().toLowerCase().replace(/\s+/g, ' ');

export function criarTransporteArquivo() {
  const entregas = new Map();     // chave do aluno -> entrega mais recente
  const ouvintes = new Set();
  const linhas = () => [...entregas.entries()].map(([id, e]) => ({ id, nome: e.aluno, situacao: 'entregue', entregueEm: Date.parse(e.entregueEm) || 0, pendencias: e.vistoria ? e.vistoria.faltamObrigatorios : null }));
  const avisar = () => ouvintes.forEach(f => f(linhas()));
  return {
    nome: 'arquivo', aoVivo: false,
    /* o professor guarda as entregas importadas no navegador; recupera ao abrir de novo */
    carregar(lista) { entregas.clear(); for (const e of lista || []) entregas.set(chaveDe(e.aluno), e); avisar(); },
    todas: () => [...entregas.values()],
    /* uma entrega nova do mesmo aluno substitui a antiga só se for mais recente */
    importar(entrega) {
      const k = chaveDe(entrega.aluno), antiga = entregas.get(k);
      if (antiga && Date.parse(antiga.entregueEm) > Date.parse(entrega.entregueEm)) return { ignorada: true, substituiu: false, id: k };
      entregas.set(k, entrega); avisar();
      return { ignorada: false, substituiu: !!antiga, id: k };
    },
    remover(id) { entregas.delete(id); avisar(); },
    ouvirAlunos(pin, aoReceber) { ouvintes.add(aoReceber); aoReceber(linhas()); return () => ouvintes.delete(aoReceber); },
    lerEntrega: async id => entregas.get(id) || null,
    abrirSala: async () => {}, atualizarSala: async () => {},
  };
}
