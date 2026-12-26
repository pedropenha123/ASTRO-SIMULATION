/* ===== Pistas prontas. ===== */

export const mapa = (lista) => Object.fromEntries(lista.map(([c, r, t, rot]) => [c + ',' + r, { t, rot }]));

export const PISTAS = {
  volta: { nome: 'Treino: volta simples', cols: 4, rows: 3, celulas: mapa([
    [0, 0, 'curva', 0], [1, 0, 'reta', 1], [2, 0, 'curvaS', 1], [3, 0, 'curva', 1], [0, 1, 'partida', 0], [3, 1, 'reta', 0],
    [0, 2, 'curva', 3], [1, 2, 'reta', 1], [2, 2, 'reta', 1], [3, 2, 'curva', 2]]) },
  curvas: { nome: 'Curvas e gaps', cols: 5, rows: 4, celulas: mapa([
    [0, 3, 'partida', 0], [0, 2, 'gap', 0], [0, 1, 'curvaS', 0], [0, 0, 'curva', 0], [1, 0, 'zigzag', 1], [2, 0, 'canto', 1],
    [2, 1, 'gap', 0], [2, 2, 'canto', 3], [3, 2, 'curva', 2], [3, 1, 'reta', 0], [3, 0, 'curva', 0], [4, 0, 'curva', 1],
    [4, 1, 'zigzag', 0], [4, 2, 'gap', 0], [4, 3, 'chegada', 2]]) },
  obr: { nome: 'Percurso estilo OBR', cols: 6, rows: 5, celulas: mapa([
    [0, 4, 'partida', 0], [0, 3, 'reta', 0], [0, 2, 'gap', 0], [0, 1, 'verdeD', 0], [1, 1, 'zigzag', 1], [2, 1, 'verdeDepois', 1], [3, 1, 'beco', 1],
    [2, 2, 'reta', 0], [2, 3, 'reta', 0], [2, 4, 'curva', 3], [3, 4, 'lombada', 1], [4, 4, 'curva', 2], [4, 3, 'gap', 0], [4, 2, 'obstaculo', 0],
    [4, 1, 'reta', 0], [4, 0, 'curva', 0], [5, 0, 'curva', 1], [5, 1, 'rampaSobe', 2], [5, 2, 'planalto', 2], [5, 3, 'rampaDesce', 2], [5, 4, 'chegada', 2]]) },
  rampas: { nome: 'Rampas: subida, topo e descida', cols: 4, rows: 4, celulas: mapa([
    [0, 3, 'partida', 0], [0, 2, 'rampaSobe', 0], [0, 1, 'planalto', 0], [0, 0, 'planaltoCurva', 0], [1, 0, 'planalto', 1], [2, 0, 'planaltoCurva', 1],
    [2, 1, 'rampaDesce', 2], [2, 2, 'gap', 2], [2, 3, 'chegada', 2]]) },
};

PISTAS.resgate = { nome: 'Sala de resgate: vítimas e área', cols: 4, rows: 3, celulas: {}, cenario: {
  partida: { x: 14, y: 45, graus: 90 }, paredes: true, obstaculos: [{ x: 62, y: 8, w: 8, h: 24 }],
  vitimas: [{ x: 48, y: 28, tipo: 'viva' }, { x: 52, y: 66, tipo: 'viva' }, { x: 78, y: 48, tipo: 'morta' }], zona: { x: 92, y: 18, w: 28, h: 54 } } };

for (const k in PISTAS) PISTAS[k].angulo = 20;
