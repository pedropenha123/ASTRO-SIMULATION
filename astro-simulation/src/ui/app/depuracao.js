/* ===== Interface de depuração: usada pelos testes automáticos e para inspecionar o projeto no console (window.OficinaOBR). ===== */
import { PISTAS } from '../../dominio/pista/pistas.js';
import { sanear } from '../../dominio/projeto.js';
import { perfilBico } from '../../dominio/robo/bico.js';
import { analisar } from '../../dominio/robo/geometria.js';
import { clonar } from '../../nucleo/matematica.js';
import { Diag } from '../../servicos/analise/ensaios.js';
import { Registro } from '../../servicos/analise/armazenamento.js';
import { verificarEletrica } from '../../servicos/eletronica/verificacao.js';
import { gerarSpike } from '../../servicos/spike/gerador.js';
import { estado, salvarLocal } from './estado.js';
import { abaAtual, abrirAba, aoMudar } from './navegacao.js';
import { MODULOS, TELAS } from './telas.js';

window.OficinaOBR = {
  get estado() { return estado; },
  get abaAtual() { return abaAtual; },
  TELAS, MODULOS, Registro, Diag, PISTAS, gerarSpike, verificarEletrica, sanear, clonar, aoMudar, abrirAba, salvarLocal, perfilBico, analisar,
};
