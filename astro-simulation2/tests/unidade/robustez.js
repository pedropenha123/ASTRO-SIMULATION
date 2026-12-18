// repete o percurso OBR com ruído e com variações do robô
const { CHASSIS, PISTAS, exemplo } = require('./contexto.mjs').core, { Sim, clonar, peca } = require('./contexto.mjs');
const tenta = (nome, mexe, ex='obr', pista='obr', qual) => { let ok=0, f={}; for (let i=0;i<20;i++){ const r=CHASSIS[qual||'resgate'].fazer(); mexe(r); const s=new Sim(r, clonar(PISTAS[pista]), exemplo(ex, r)); s.ruido=true;
 while(!s.fim && !s.falha && s.t<120) s.step(0.005); if(s.fim==='chegada') ok++; else { const k=(s.falha||s.fim)+' @'+s.rota.passos[s.idx].t+s.idx; f[k]=(f[k]||0)+1; } } console.log(nome, ok+'/20', JSON.stringify(f)); };
tenta('padrao', r=>{});
tenta('rpm130', r=>{r.rpm=130});
tenta('rpm200', r=>{r.rpm=200});
tenta('curvas', r=>{}, 'obr', 'curvas');
tenta('rampas', r=>{}, 'obr', 'rampas');
tenta('bico chanfrado', r=>{}, 'obr', 'obr', 'bico');
tenta('bico chanf. rampas', r=>{}, 'obr', 'rampas', 'bico');
tenta('4 rodas', r=>{ r.pecas.push(...[[-7.2,-4],[7.2,-4]].map(([x,y])=>peca('roda',x,y))) });

