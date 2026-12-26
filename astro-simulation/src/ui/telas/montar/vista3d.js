/* ===== Vista 3D do robô (WebGL). ===== */
import { malhaBico } from '../../../dominio/robo/bico.js';
import { lerCorpo } from '../../../dominio/robo/corpo.js';
import { zBase } from '../../../dominio/robo/pecas.js';
import { limitar } from '../../../nucleo/matematica.js';
import { triangular } from '../../../nucleo/poligonos.js';

export function criar3D(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 m;varying vec3 v;void main(){float d=max(dot(n,normalize(vec3(.35,.85,.4))),0.0);v=c*(0.62+0.46*d);gl_Position=m*vec4(p,1.0);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 v;uniform float k;void main(){gl_FragColor=vec4(v*k,1.0);}'));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = ['p', 'n', 'c'].map(n => gl.getAttribLocation(prog, n));
  const um = gl.getUniformLocation(prog, 'm'), uk = gl.getUniformLocation(prog, 'k');
  const bufT = gl.createBuffer(), bufL = gl.createBuffer();
  let nT = 0, nL = 0, raio = 14, yaw = 0.7, pitch = 0.62, zoom = 1, corpoVisivel = true, ultimo = null;

  let T = [], L = [];
  const P = (x, y, z) => [x, z, -y];            // x direita, y frente, z altura
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const vert = (arr, p, n, c) => arr.push(...p, ...n, ...c);
  const tri = (a, b, d, n, c) => { vert(T, a, n, c); vert(T, b, n, c); vert(T, d, n, c); };
  const aresta = (a, b, c) => { vert(L, a, [0, 1, 0], c); vert(L, b, [0, 1, 0], c); };

  function prisma(poli, z0, z1, cor) {
    const c = rgb(cor), t = triangular(poli);
    for (const [a, b, d] of t.tri) {
      tri(P(a[0], a[1], z1), P(b[0], b[1], z1), P(d[0], d[1], z1), [0, 1, 0], c);
      tri(P(a[0], a[1], z0), P(b[0], b[1], z0), P(d[0], d[1], z0), [0, -1, 0], c);
    }
    t.pontos.forEach((a, i) => {
      const b = t.pontos[(i + 1) % t.pontos.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      const n = [dy / m, 0, dx / m];
      const A = P(a[0], a[1], z0), B = P(b[0], b[1], z0), C = P(b[0], b[1], z1), D = P(a[0], a[1], z1);
      tri(A, B, C, n, c); tri(A, C, D, n, c);
      aresta(A, B, c); aresta(D, C, c);
      if (t.pontos.length < 12) aresta(A, D, c);
    });
  }
  /* corpo importado (arquivo 3D ou fotos): triângulos com normal própria e a cor de cada vértice (cinza se o arquivo não tem cor) */
  function corpoImportado(corpo) {
    const d = lerCorpo(corpo), cinza = [0.66, 0.7, 0.74], cor = k => d.c ? [d.c[k * 3] / 255, d.c[k * 3 + 1] / 255, d.c[k * 3 + 2] / 255] : cinza;
    for (let t = 0; t < d.i.length; t += 3) {
      const [a, b, e] = [d.i[t], d.i[t + 1], d.i[t + 2]], A = P(d.v[a * 3], d.v[a * 3 + 1], d.v[a * 3 + 2]), B = P(d.v[b * 3], d.v[b * 3 + 1], d.v[b * 3 + 2]), D = P(d.v[e * 3], d.v[e * 3 + 1], d.v[e * 3 + 2]);
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, nn = n.map(x => x / l);
      vert(T, A, nn, cor(a)); vert(T, B, nn, cor(b)); vert(T, D, nn, cor(e));
    }
  }
  /* cilindro deitado: eixo 'x' (roda) ou 'y' (olho do ultrassônico) */
  function cilindro(eixo, x, y, z, r, comp, cor, n = 20) {
    const c = rgb(cor);
    const pt = (a, s) => eixo === 'x' ? P(x + s * comp / 2, y + r * Math.cos(a), z + r * Math.sin(a)) : P(x + r * Math.cos(a), y + s * comp / 2, z + r * Math.sin(a));
    const normal = a => eixo === 'x' ? [0, Math.sin(a), -Math.cos(a)] : [Math.cos(a), Math.sin(a), 0];
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI, b = (i + 1) / n * 2 * Math.PI;
      tri(pt(a, -1), pt(b, -1), pt(b, 1), normal((a + b) / 2), c); tri(pt(a, -1), pt(b, 1), pt(a, 1), normal((a + b) / 2), c);
      for (const s of [-1, 1]) {
        const centro = eixo === 'x' ? P(x + s * comp / 2, y, z) : P(x, y + s * comp / 2, z);
        tri(centro, pt(a, s), pt(b, s), eixo === 'x' ? [s, 0, 0] : [0, 0, -s], c);
        aresta(pt(a, s), pt(b, s), c);
      }
    }
  }

  function desenharPeca(robo, p) {
    const z = zBase(robo, p), a = (p.rot || 0) * Math.PI / 180;
    const loc2 = (dx, dy) => [p.x + dx * Math.cos(a) + dy * Math.sin(a), p.y - dx * Math.sin(a) + dy * Math.cos(a)];
    const caixa = (dx, dy, w, l, z0, h, cor) => prisma([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => loc2(dx + i * w / 2, dy + j * l / 2)), z0, z0 + h, cor);
    const disco = (dx, dy, r, z0, h, cor, n = 16) => prisma(Array.from({ length: n }, (_, i) => loc2(dx + r * Math.cos(i / n * 6.2832), dy + r * Math.sin(i / n * 6.2832))), z0, z0 + h, cor);
    const topo = robo.chassi.z;
    switch (p.tipo) {
      case 'roda': {
        const r = p.l / 2;
        cilindro('x', p.x, p.y, z + r, r, p.w, p.cor);
        cilindro('x', p.x + Math.sign(p.x || 1) * 0.15, p.y, z + r, r * 0.5, p.w, '#f2b705', 12);
        caixa(-Math.sign(p.x || 1) * (p.w / 2 + 1.3), 0, 2.4, 3.6, z + r - 1.1, 2.2, '#e0a800');
        break;
      }
      case 'esteira': {
        const r = p.h / 2, meio = p.l / 2 - r;
        caixa(0, 0, p.w, 2 * meio, z, p.h, p.cor);
        for (const s of [-1, 1]) { cilindro('x', p.x, p.y + s * meio, z + r, r, p.w, p.cor); cilindro('x', p.x + Math.sign(p.x || 1) * 0.15, p.y + s * meio, z + r, r * 0.5, p.w, '#8d969e', 10); }
        break;
      }
      case 'boba': disco(0, 0, p.w / 2, z, Math.min(0.9, p.h / 2), '#cfd6dc'); disco(0, 0, p.w / 3, z + 0.9, Math.max(0.2, topo - z - 0.9), p.cor); break;
      case 'linha': case 'cor':
        caixa(0, 0, p.w, p.l, z, p.h, p.cor);
        caixa(0, -p.l / 4, 0.35, 0.35, z + p.h, Math.max(0.1, topo - z - p.h), '#9aa4ad');
        disco(0, p.l / 5, 0.35, z - 0.25, 0.25, p.tipo === 'cor' ? '#ffffff' : '#101010', 8);
        break;
      case 'ultra': {
        caixa(0, 0, p.w, 0.4, z, p.h, p.cor);
        for (const s of p.modelo === 'lego' ? [-1, 1] : [0]) {
          const [x, y] = loc2(s * p.w * 0.26, 0.7);
          const rot = Math.round((((p.rot % 360) + 360) % 360) / 90) % 2 ? 'x' : 'y';
          cilindro(rot, x, y, z + p.h / 2, p.modelo === 'lego' ? 0.8 : 0.5, 1, '#c9d1d8', 14);
        }
        break;
      }
      case 'garra':
        caixa(0, -p.l / 2 + 0.8, p.w * 0.6, 1.6, z, p.h, '#2e3338');
        for (const s of [-1, 1]) { caixa(s * p.w * 0.42, 0.6, 0.8, p.l - 1.2, z, 0.8, p.cor); caixa(s * p.w * 0.3, p.l / 2 - 0.4, p.w * 0.24, 0.8, z, 0.8, p.cor); }
        break;
      case 'hub':
        caixa(0, 0, p.w, p.l, z, p.h, p.cor); caixa(0, -p.l * 0.1, 3, 3, z + p.h, 0.15, '#2b3036');
        for (const s of [-1, 1]) for (const dy of [-2.6, 0, 2.6]) caixa(s * (p.w / 2 - 0.05), dy, 0.2, 0.9, z + 0.9, 1, '#2b3036');
        break;
      case 'tracer':
        caixa(0, 0, p.w, p.l, z, p.h, p.cor);
        for (const s of [-1, 1]) caixa(s * p.w * 0.4, 0, 0.4, 0.4, z + p.h, Math.max(0.1, topo - z - p.h), '#9aa4ad');
        for (let c = 0; c < 10; c++) disco((c / 9 - 0.5) * p.w * 0.9, 0, 0.28, z - 0.2, 0.2, '#e8f0ff', 8);
        break;
      case 'bico': {
        const cor = rgb(p.cor), m = malhaBico(robo, p), mp = q => P(q[0], q[1], q[2]);
        const sub = (u, v) => u.map((x, k) => x - v[k]);
        for (const [a, b, d] of m.tris) {
          const A = mp(a), B = mp(b), D = mp(d), u = sub(B, A), w = sub(D, A);
          const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
          tri(A, B, D, n.map(x => x / l), cor);
        }
        for (const [a, b] of m.arestas) aresta(mp(a), mp(b), cor);
        break;
      }
      case 'alca': for (const s of [-1, 1]) caixa(s * (p.w / 2 - 0.4), 0, 0.8, p.l, z, p.h - 0.8, p.cor); caixa(0, 0, p.w, p.l, z + p.h - 0.8, 0.8, p.cor); break;
      case 'cil': prisma(Array.from({ length: 22 }, (_, i) => loc2(p.w / 2 * Math.cos(i / 22 * 6.2832), p.l / 2 * Math.sin(i / 22 * 6.2832))), z, z + p.h, p.cor); break;
      default: caixa(0, 0, p.w, p.l, z, p.h, p.cor);
    }
  }

  const mult = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) o[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return o; };
  function camera(asp) {
    const f = 1 / Math.tan(0.35), d = raio * 3.0 * zoom / Math.min(1, asp * 0.9), near = 1, far = 600;
    const proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), alvo = 3;
    const rx = [cy, 0, -sy], up = [-sp * sy, cp, -sp * cy], fw = [cp * sy, sp, cp * cy];
    const eye = [fw[0] * d, alvo + fw[1] * d, fw[2] * d];
    const dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const view = new Float32Array([rx[0], up[0], fw[0], 0, rx[1], up[1], fw[1], 0, rx[2], up[2], fw[2], 0, -dot(rx), -dot(up), -dot(fw), 1]);
    return mult(proj, view);
  }

  function desenhar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(um, false, camera(w / h));
    const ligar = b => { gl.bindBuffer(gl.ARRAY_BUFFER, b); loc.forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, i * 12); }); };
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    ligar(bufT); gl.uniform1f(uk, 1); gl.drawArrays(gl.TRIANGLES, 0, nT);
    ligar(bufL); gl.uniform1f(uk, 0.55); gl.drawArrays(gl.LINES, 0, nL);
  }

  let arrasto = null;
  canvas.addEventListener('pointerdown', e => { arrasto = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!arrasto) return;
    yaw -= (e.clientX - arrasto[0]) * 0.01;
    pitch = limitar(pitch + (e.clientY - arrasto[1]) * 0.01, -0.2, 1.5);
    arrasto = [e.clientX, e.clientY];
    desenhar();
  });
  canvas.addEventListener('pointerup', () => { arrasto = null; });
  canvas.addEventListener('pointercancel', () => { arrasto = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = limitar(zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.5, 2.2); desenhar(); }, { passive: false });

  return {
    desenhar,
    /* mostra ou esconde o corpo importado (para ver as peças por dentro) */
    corpo(visivel) { corpoVisivel = visivel; if (ultimo) this.atualizar(ultimo); },
    atualizar(robo) {
      T = []; L = [];
      const cinza = [0.62, 0.66, 0.7];
      for (let i = -20; i <= 20; i += 4) { aresta(P(i, -20, 0), P(i, 20, 0), cinza); aresta(P(-20, i, 0), P(20, i, 0), cinza); }
      ultimo = robo;
      if (robo.corpo && corpoVisivel) corpoImportado(robo.corpo);
      else prisma(robo.chassi.pontos, robo.chassi.z, robo.chassi.z + robo.chassi.esp, robo.chassi.cor);
      for (const p of robo.pecas) desenharPeca(robo, p);
      raio = Math.max(11, ...robo.chassi.pontos.map(p => Math.hypot(p[0], p[1])), ...robo.pecas.map(p => Math.hypot(p.x, p.y) + 2), robo.corpo ? Math.hypot(robo.corpo.largura, robo.corpo.comprimento) / 2 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufT); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufL); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.STATIC_DRAW);
      nT = T.length / 9; nL = L.length / 9;
      desenhar();
    },
  };
}
