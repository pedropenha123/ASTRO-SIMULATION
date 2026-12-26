/* ===== Tratamento de texto. ===== */

/* Tudo aqui é calculado por regras escritas no programa, a partir dos dados do projeto. Não há IA neste arquivo. */
export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
