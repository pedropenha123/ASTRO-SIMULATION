/* ===== Relógio da sala: diferença entre o relógio do aparelho e o do servidor, para a contagem regressiva bater entre aparelhos. ===== */

/* Lê o cabeçalho Date de uma resposta do mesmo endereço e devolve quantos ms somar ao relógio local. Sem resposta, devolve 0. */
export async function deslocamentoDoRelogio(buscar = globalThis.fetch, agora = Date.now) {
  try {
    if (!buscar || (globalThis.location && !/^https?:$/.test(globalThis.location.protocol))) return 0;
    const t0 = agora();
    const r = await buscar(globalThis.location ? globalThis.location.href : '', { method: 'HEAD', cache: 'no-store' });
    const t1 = agora();
    const d = r && r.headers && r.headers.get && r.headers.get('date');
    const servidor = d ? Date.parse(d) : NaN;
    if (!Number.isFinite(servidor)) return 0;
    const desvio = servidor + 500 - (t0 + t1) / 2;      // o cabeçalho tem precisão de 1 s: vale o meio do segundo
    return Math.abs(desvio) < 1500 ? 0 : Math.round(desvio);   // diferença de até 1,5 s é só a imprecisão do cabeçalho
  } catch (e) { return 0; }
}

export const restanteMs = (fimPrevisto, deslocamento = 0, agora = Date.now) => Math.max(0, fimPrevisto - (agora() + deslocamento));

export function formatarRestante(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), q = s % 60;
  const dois = n => String(n).padStart(2, '0');
  return (h ? h + ':' + dois(m) : String(m)) + ':' + dois(q);
}
