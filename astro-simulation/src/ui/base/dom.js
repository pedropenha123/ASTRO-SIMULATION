/* ===== Criação de elementos DOM e SVG. ===== */

export const $ = s => document.querySelector(s);

export function el(tag, attrs, ...filhos) {
  const n = document.createElement(tag);
  for (const k in attrs || {}) {
    if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), attrs[k]);
    else if (k === 'class') n.className = attrs[k];
    else n.setAttribute(k, attrs[k]);
  }
  n.append(...filhos.filter(f => f !== null && f !== undefined));
  return n;
}

// id da aba -> objeto do módulo (registrado pelos arquivos ui-*.js)
const NS_SVG = 'http://www.w3.org/2000/svg';

export function sv(tag, attrs, ...filhos) {
  const n = document.createElementNS(NS_SVG, tag);
  for (const k in attrs || {}) if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
  for (const f of filhos) if (f !== null && f !== undefined) n.append(f);
  return n;
}
