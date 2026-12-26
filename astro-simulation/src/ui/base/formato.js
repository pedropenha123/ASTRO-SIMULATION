/* ===== Formatação de números, tempo e datas em português do Brasil. ===== */

export const br = (n, casas = 1) => n.toFixed(casas).replace('.', ',');

export const fmt = (n, c = 1) => n === null || n === undefined || !Number.isFinite(+n) ? '—' : br(+n, c);

export const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export const quando = iso => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

export const corSerie = i => 'var(--s' + (i % 5 + 1) + ')';
