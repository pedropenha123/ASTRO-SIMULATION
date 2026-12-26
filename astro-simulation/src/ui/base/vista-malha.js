/* ===== Visualizador 3D de uma malha (WebGL): girar com o dedo ou mouse, aproximar com a rolagem. Serve para conferir o arquivo antes de importar. ===== */
import { extensoes } from '../../servicos/importacao/orientacao.js';
import { simplificarMalha } from '../../servicos/importacao/simplificar.js';
import { limitar } from '../../nucleo/matematica.js';

const VERTICE = 'attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 m;varying vec3 v;void main(){float d=max(dot(n,normalize(vec3(.35,.85,.4))),0.0);v=c*(0.55+0.5*d);gl_Position=m*vec4(p,1.0);}';
const FRAGMENTO = 'precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.0);}';

/* m = { v (x direita, y frente, z cima), i, c|null }. A malha passa por uma versão reduzida só para a tela. */
export function criarVistaMalha(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERTICE)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAGMENTO));
  gl.linkProgram(prog); gl.useProgram(prog);
  const loc = ['p', 'n', 'c'].map(n => gl.getAttribLocation(prog, n)), um = gl.getUniformLocation(prog, 'm'), buf = gl.createBuffer();
  let nv = 0, centro = [0, 0, 0], raio = 10, yaw = 0.7, pitch = 0.6, zoom = 1;

  const mult = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) o[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k]; return o; };
  function camera(asp) {
    const f = 1 / Math.tan(0.35), d = raio * 3 * zoom / Math.min(1, asp * 0.9), near = raio * 0.05, far = raio * 40 + 100;
    const proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rx = [cy, 0, -sy], up = [-sp * sy, cp, -sp * cy], fw = [cp * sy, sp, cp * cy];
    const eye = [centro[0] + fw[0] * d, centro[1] + fw[1] * d, centro[2] + fw[2] * d], dot = a => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    return mult(proj, new Float32Array([rx[0], up[0], fw[0], 0, rx[1], up[1], fw[1], 0, rx[2], up[2], fw[2], 0, -dot(rx), -dot(up), -dot(fw), 1]));
  }

  function desenhar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    if (!nv) return;
    gl.uniformMatrix4fv(um, false, camera(w / h));
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    loc.forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, i * 12); });
    gl.drawArrays(gl.TRIANGLES, 0, nv);
  }

  let arrasto = null;
  canvas.addEventListener('pointerdown', e => { arrasto = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!arrasto) return;
    yaw -= (e.clientX - arrasto[0]) * 0.01; pitch = limitar(pitch + (e.clientY - arrasto[1]) * 0.01, -1.4, 1.5);
    arrasto = [e.clientX, e.clientY]; desenhar();
  });
  canvas.addEventListener('pointerup', () => { arrasto = null; });
  canvas.addEventListener('pointercancel', () => { arrasto = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = limitar(zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.3, 3); desenhar(); }, { passive: false });

  return {
    desenhar,
    /* corPorAltura: sem cor no arquivo, pinta do cinza ao azul conforme a altura (bom para ver o relevo de uma pista) */
    mostrar(m, { corPorAltura = false } = {}) {
      if (!m || !m.i.length) { nv = 0; desenhar(); return; }
      const r = simplificarMalha(m, 45000, 140000), e = extensoes(r.v), nV = r.v.length / 3, nrm = new Float32Array(r.v.length);
      for (let t = 0; t < r.i.length; t += 3) {
        const a = r.i[t] * 3, b = r.i[t + 1] * 3, c = r.i[t + 2] * 3;
        const ux = r.v[b] - r.v[a], uy = r.v[b + 1] - r.v[a + 1], uz = r.v[b + 2] - r.v[a + 2], wx = r.v[c] - r.v[a], wy = r.v[c + 1] - r.v[a + 1], wz = r.v[c + 2] - r.v[a + 2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        for (const k of [a, b, c]) { nrm[k] += nx; nrm[k + 1] += ny; nrm[k + 2] += nz; }
      }
      const out = new Float32Array(r.i.length * 9);
      r.i.forEach((vi, k) => {
        const p = [r.v[vi * 3], r.v[vi * 3 + 1], r.v[vi * 3 + 2]], l = Math.hypot(nrm[vi * 3], nrm[vi * 3 + 1], nrm[vi * 3 + 2]) || 1;
        const z = e.tam[2] > 1e-6 ? (p[2] - e.min[2]) / e.tam[2] : 0;
        const cor = r.c && !corPorAltura ? [r.c[vi * 3] / 255, r.c[vi * 3 + 1] / 255, r.c[vi * 3 + 2] / 255] : corPorAltura ? [0.62 - 0.3 * z, 0.66 - 0.1 * z, 0.7 + 0.2 * z] : [0.66, 0.7, 0.74];
        out.set([p[0], p[2], -p[1], nrm[vi * 3] / l, nrm[vi * 3 + 2] / l, -nrm[vi * 3 + 1] / l, cor[0], cor[1], cor[2]], k * 9);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW);
      nv = r.i.length;
      centro = [(e.min[0] + e.max[0]) / 2, (e.min[2] + e.max[2]) / 2, -(e.min[1] + e.max[1]) / 2];
      raio = Math.max(Math.hypot(e.tam[0], e.tam[1], e.tam[2]) / 2, 1);
      desenhar();
    },
  };
}
