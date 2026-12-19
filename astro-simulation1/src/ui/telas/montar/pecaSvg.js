/* ===== Montar: desenho (SVG) de cada tipo de peça na prancheta. ===== */

export function formaPeca(p) {
  const { w, l } = p;
  const r = (x, y, lw, lh, cor, rx = 0.2) => `<rect x="${x}" y="${y}" width="${lw}" height="${lh}" rx="${rx}" fill="${cor}"/>`;
  const t = (txt, tam = 1, y = 0) => `<text y="${y}" font-size="${tam}">${txt}</text>`;
  switch (p.tipo) {
    case 'roda': case 'esteira': {
      let s = r(-w / 2, -l / 2, w, l, p.cor, p.tipo === 'roda' ? 0.6 : w / 2);
      for (let y = -l / 2 + 1; y < l / 2 - 0.5; y += 1.1) s += r(-w / 2, y, w, 0.18, '#6b747c', 0);
      return s;
    }
    case 'boba': return `<circle r="${w / 2}" fill="${p.cor}"/><circle r="${w / 5}" fill="#fff"/>`;
    case 'linha': case 'cor': return r(-w / 2, -l / 2, w, l, p.cor);
    case 'ultra': return r(-w / 2, -l / 2, w, l, p.cor) + (p.modelo === 'lego'
      ? `<circle cx="${-w * 0.27}" cy="-0.15" r=".75" fill="#dfe5ea" stroke="#55606a" stroke-width=".2"/><circle cx="${w * 0.27}" cy="-0.15" r=".75" fill="#dfe5ea" stroke="#55606a" stroke-width=".2"/>`
      : `<circle cx="0" cy="-0.1" r=".45" fill="#dfe5ea" stroke="#55606a" stroke-width=".15"/>`);
    case 'garra': return `<g opacity=".6">` + r(-w * 0.3, l / 2 - 1.6, w * 0.6, 1.6, '#3a4147') + r(-w / 2, -l / 2, 0.9, l - 1.2, p.cor) + r(w / 2 - 0.9, -l / 2, 0.9, l - 1.2, p.cor) + r(-w / 2, -l / 2, w * 0.28, 0.8, p.cor) + r(w / 2 - w * 0.28, -l / 2, w * 0.28, 0.8, p.cor) + '</g>';
    case 'alca': return `<g opacity=".8">${r(-w / 2, -l / 2, w, l, p.cor, 0.5)}</g>`;
    case 'cil': return `<ellipse rx="${w / 2}" ry="${l / 2}" fill="${p.cor}"/>`;
    case 'hub': return r(-w / 2, -l / 2, w, l, p.cor, 0.7) + r(-1.5, -1.5 - l * 0.12, 3, 3, '#2b3036', 0.3) + `<text y="${l * 0.3}" font-size="0.8" style="fill:#2b3036">SPIKE</text>`;
    case 'tracer': {
      let s = r(-w / 2, -l / 2, w, l, p.cor, 0.15);
      for (let c = 0; c < 10; c++) s += `<circle cx="${(c / 9 - 0.5) * w * 0.9}" cy="0" r=".28" fill="#cfe0ff"/>`;
      return s;
    }
    case 'bico': return `<polygon points="${-w / 2},${l / 2} ${-p.ponta / 2},${-l / 2} ${p.ponta / 2},${-l / 2} ${w / 2},${l / 2}" fill="${p.cor}" stroke="#15191d" stroke-width=".15" stroke-linejoin="round"/>`;
    default: return r(-w / 2, -l / 2, w, l, p.cor);
  }
}
