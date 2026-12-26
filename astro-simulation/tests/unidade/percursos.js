const t = require('./contexto.mjs');
const lista = [['resgate','volta','prop',{voltas:2}],['resgate','volta','simples',{voltas:2}],['basico','volta','simples',{voltas:2}],
 ['compacto','volta','prop',{voltas:2}],['quatro','volta','prop',{voltas:2}],['esteiras','volta','prop',{voltas:2}],
 ['resgate','curvas','obr'],['resgate','obr','obr'],['resgate','obr','obr',{ruido:true}],['resgate','rampas','prop'],['resgate','rampas','obr'],
 ['quatro','rampas','prop'],['esteiras','rampas','prop'],['basico','rampas','simples'],['compacto','rampas','prop']];
for (const a of lista) console.log(t.run(...a));
console.log(t.core.avisosPista(t.rota('rampas')), t.core.avisosPista(t.rota('obr')));
