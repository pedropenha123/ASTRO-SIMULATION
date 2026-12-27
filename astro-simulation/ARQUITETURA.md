# Arquitetura do Astro Simulation

O Astro Simulation (Astrogenius Robotics Team) é uma aplicação web que roda inteira no navegador (HTML, CSS e JavaScript puros, sem servidor). O código-fonte está dividido em módulos pequenos, cada um com uma responsabilidade, e o `build` junta tudo em **um único arquivo HTML** que pode ser aberto sem internet ou publicado como página.

Este documento explica como o código está organizado, quais são as regras entre as partes e como acrescentar coisas novas. O mapa arquivo por arquivo está em [`MAPA-DO-CODIGO.md`](MAPA-DO-CODIGO.md).

## Visão geral

```
astro-simulation/
├── src/                     código-fonte (módulos ES, um assunto por arquivo)
│   ├── nucleo/              utilitários sem relação com robótica, e o nome do programa e da equipe (identidade.js)
│   ├── dominio/             o que o programa "sabe": robô, pista, programa em blocos, projeto
│   ├── simulacao/           o motor que faz o robô andar
│   ├── servicos/            funções que usam o domínio e o motor: análise, geração de código, ensino
│   ├── ui/                  telas
│   │   ├── base/            peças de interface compartilhadas (DOM, componentes, gráficos, arena)
│   │   ├── app/             estado do projeto, menu, arquivos e início do aplicativo
│   │   └── telas/<nome>/    uma pasta por tela
│   ├── ativos/              imagens (logo da equipe); o build embute no HTML
│   ├── estilos/             CSS dividido por assunto (a ordem está em estilos/ordem.txt)
│   └── index.html           estrutura da página
├── ferramentas/             construir, verificar a arquitetura, gerar o mapa do código
├── tests/
│   ├── unidade/             testes sem navegador (simulação, análise, geração de código)
│   └── navegador/           testes de tela com Playwright (Python)
└── dist/                    arquivos gerados (não editar)
```

## As camadas e a regra de dependência

Cada camada só pode importar das que estão **acima** dela nesta lista. Nunca o contrário.

| Camada | Pasta | Pode importar de | Não pode |
|---|---|---|---|
| 1. Núcleo | `nucleo/` | nada | qualquer outra camada |
| 2. Domínio | `dominio/` | núcleo | simulação, serviços, telas |
| 3. Simulação | `simulacao/` | núcleo, domínio | serviços, telas |
| 4. Serviços | `servicos/` | núcleo, domínio, simulação | telas |
| 5. Telas | `ui/` | todas as anteriores | — (mas veja as regras entre telas) |

Por que assim: o núcleo, o domínio, a simulação e os serviços **não usam o DOM** (nada de `document`). Por isso rodam no Node, e os testes de unidade os importam direto. Se um arquivo dessas camadas precisar de algo da tela, o desenho está errado: a tela deve passar o dado de entrada.

Regras dentro de `ui/`:

- `ui/base` não importa de `ui/app` nem de `ui/telas`.
- `ui/app` não importa de `ui/telas`, com uma exceção: `ui/app/principal.js` é a casca que carrega todas as telas.
- **Uma tela nunca importa outra tela.** Quando uma tela precisa chamar outra (por exemplo, abrir uma execução no Replay), ela usa o registro `TELAS` (veja abaixo). Isso evita dependências circulares.
- Uma tela pode ter vários arquivos na própria pasta.

Essas regras são conferidas automaticamente por `node ferramentas/verificar.mjs`, que também aponta importações circulares, nomes usados sem declarar e arquivos grandes demais.

## O que cada camada contém

**`nucleo/`**: constantes (tamanho do ladrilho, largura da linha), matemática (`limitar`, `clonar`, estatística, gerador de números aleatórios com semente), polígonos, texto e identificadores. `identidade.js` guarda o nome do programa (Astro Simulation) e da equipe (Astrogenius Robotics Team); a tela, o código gerado, os relatórios e o build leem de lá.

**`dominio/`**: os dados e as regras do que o usuário monta.
- `robo/`: peças e modelos de motor, chassis prontos, bico (perfil lateral e chanfros), geometria do robô montado (casco, apoios, alcance dos sensores, ângulo de rampa), portas do hub e checklist de montagem. `peso.js` guarda a soma dos pesos informados por tipo de peça (`robo.pesos`) e o peso medido (`robo.pesoMedidoG`) e diz o que vale contra um limite em gramas (`pesoContraLimite`); nenhum peso vem de fábrica. `corpo.js` define o corpo importado (`robo.corpo`: malha só para mostrar, centrada, no máximo 50 mil vértices e 60 cm de lado) e `aplicarCorpo`, que também pode trocar o contorno do chassi.
- `competicoes/`: `catalogo.js` com WRO, FLL, RoboCupJunior e OBR: documento, versão e data de leitura, tempo da rodada, limites do robô, arena e a lista do que o simulador faz (`sim`, `parcial`, `nao`).
- `pista/`: ladrilhos, pistas prontas, rota ideal, consultas (distância até a linha, cor do piso, relevo, colisão com retângulos). `malha.js` define a pista importada (`pista.malha`: grade de cores em RLE e grade de alturas a cada 2 cm, em base64); quando existe, `consulta.js` responde pela malha em vez dos ladrilhos.
- `programa/`: definição dos blocos, programas de exemplo e a verificação que confere se o programa combina com os sensores do robô.
- `configuracao/`: parâmetros da física e regras de pontuação, com seus limites e o `normalizar...` de cada um. `regulamento.js` guarda o que o manual da OBR 2026 diz (edição, fonte e itens) e `conferir(regras)` diz, item por item, o que bate, o que difere, o que o simulador não simula e o que está a confirmar.
- `projeto.js`: o projeto novo e a validação (`sanear`) de um projeto lido de arquivo ou do armazenamento local. `saneCenarioDeSala` reaproveita o `sanear` para validar só pista, regras e física de um desafio da sala.
- `sala/`: as regras da sala de aula, sem tela e sem rede. `pin.js` (PIN de 6 dígitos que nunca começa com 0), `desafio.js` (`normalizarDesafio`: título, prazo de 1 a 480 min, rodada de 30 a 1800 s, pista, regras, física e configuração da vistoria) e `vistoria-itens.js` (os 18 itens, com nível padrão, referência ao manual e dica).

**`simulacao/`**: a classe `Sim` (`sim.js`) guarda o estado do robô e executa o passo de física. Os métodos dela estão separados por assunto e entram na classe em `sim.js`:
`sensores.js` (luz, cor, posição da linha, distância, giroscópio), `interprete.js` (executa blocos e programas em JavaScript), `pontuacao.js` (pontos, chegada, falhas), `gravacao.js` (eventos e amostras), `garra.js` (garra e vítimas). `python/` executa um subconjunto de Python: `lexico.js` (tokens e `ErroPython`), `expressoes.js` e `sintaxe.js` (analisador), `valores.js` e `padroes.js` (modelo de valores, operações e funções embutidas), `avaliador.js` e `comandos.js` (interpretador por geradores, um passo por tick do simulador), `hub.js` (módulos `hub`, `motor`, `color_sensor`, `distance_sensor`, `runloop`... ligados ao robô simulado) e `index.js` (`verificarPython` e `executarPython`). O programa escolhido vem de `fonteProg` ('blocos', 'js' ou 'py') em `dominio/projeto.js`. `programa-js.js` compila o JavaScript do usuário com proteção contra laços sem fim.

**`servicos/`**
- `analise/`: gravação e armazenamento das execuções (`anexos.js` guarda as malhas importadas à parte, por conteúdo, e as execuções gravadas só levam a referência `malhaRef`/`corpoRef`), métricas, problemas de navegação e os ensaios de diagnóstico. `reproducao.js` refaz uma execução gravada num instante qualquer (interpolação e vítimas), `comparacao.js` compara duas execuções (diferenças de configuração, medidas, onde as trajetórias se separam) e `estatisticas.js` tem as contas do histórico.
- `relatorio/`: relatórios em PDF. `pdf.js` é um escritor de PDF mínimo (páginas A4, fontes padrão, linhas e retângulos, sem bibliotecas), `documento.js` faz o texto, as tabelas e os gráficos com quebra de página, e `desempenho-pdf.js` e `comparacao-pdf.js` montam cada relatório.
- `importacao/`: leitura de arquivos 3D e de fotos, sem tela. `stl.js`, `obj.js`, `ply.js` e `glb.js` leem cada formato para uma malha comum `{v, i, c}`; `formato.js` escolhe o leitor pelo conteúdo; `orientacao.js` sugere eixo e unidade (nunca polegadas por palpite) e `simplificar.js` reduz a malha. `pista-de-malha.js` transforma a malha em pista (cores, relevo, paredes e ponto de partida), `robo-de-malha.js` em corpo do robô, `rodas-na-malha.js` procura rodas em disco e a bola de apoio pela silhueta de lado (um arco embaixo da silhueta, rasterizada a 0,1 cm) e `aplicarRodas` troca as rodas do robô pelas achadas, `foto-contorno.js` tira a silhueta de uma foto e `duas-vistas.js` cruza as silhuetas de cima e de lado numa malha aproximada.
- `competicoes/`: `conferencia.js` confere o robô com os limites da competição escolhida, aplica só o tempo da rodada nas regras e cria a arena vazia da mesa.
- `codigo/`: analisador de código (blocos, JavaScript, Python) e sugestões de melhoria.
- `eletronica/`: verificação elétrica (portas, canais I²C, coerência com o código gerado).
- `spike/`: gerador do código Python do hub SPIKE Prime e lista de ligações e compras.
- `fabricacao/`: arquivo STL do chassi e molde plano.
- `ensino/`: desafios prontos e sua avaliação, exercícios com testes automáticos, modelos de JavaScript e de Python, referência da API.
- `assistente/`: base de conceitos e o diagnóstico do projeto por regras.
- `sala/`: o que a sala de aula faz com os dados. `vistoria.js` confere robô, programa e testes contra o desafio (`vistoriar`) e resume o que falta (`resumoFaltas`); os testes só valem se a assinatura do programa e do robô for a mesma de quando rodaram. `entrega.js` monta, lê e confere o arquivo de entrega (selo FNV, só contra edição acidental). `codigo.js` gera e lê o código do desafio (`ASTRO1.` + JSON comprimido em base64url). `relogio.js` calcula o tempo restante com o deslocamento do relógio. `professor.js` (`SalaProfessor`) e `aluno.js` (`SalaAluno`) guardam o estado de cada lado e falam com um **transporte** com a mesma interface: `transporte-online.js` usa o banco do link publicado (`window.claude.use('db')`) e `transporte-arquivo.js` troca arquivos. Nenhum dos dois conhece a tela.

**`ui/`**
- `base/dom.js`: `$`, `el`, `sv` (criar elementos HTML e SVG). `base/componentes.js`: cartão, indicador, tabela, seletor, editor de código. `base/graficos.js`: gráficos em SVG. `base/arena.js`: desenho da arena e do robô em canvas, usado por várias telas (`arena-malha.js` desenha a pista importada). `base/vista-malha.js`: visualizador WebGL genérico de malha, com órbita, usado na tela Importar. `telas/montar/peso.js`: a caixa "Peso do robô" de Montar (digitar um peso só atualiza os totais, sem refazer os campos).
- `app/estado.js`: o projeto aberto (`estado`), salvamento local, avisos. `app/navegacao.js`: menu, troca de abas e `aoMudar`. `app/arquivos.js`: copiar e salvar arquivos. `app/telas.js`: os registros `MODULOS` e `TELAS`. `app/principal.js`: início do aplicativo.
- `telas/<nome>/index.js`: uma tela por pasta (Montar, Programar, Pista, Competição, Outras competições, Importar do scanner, Replay, Editor de desafios, Sala de aula, Sensores, Eletrônica, Academia, Analisador de código, Diagnóstico, Desempenho, Assistente, Código SPIKE).
- `telas/sala/`: `index.js` (escolha professor/aluno, troca de fase e relógio de 1 s), `ligacao.js` (liga as telas ao projeto aberto: lê o dossiê, aplica e restaura pista, regras e física do desafio), `professor.js`, `aluno.js`, `faixa.js` (faixa fixa no alto com o tempo e quantos itens obrigatórios faltam), `aviso.js` (janela "Faltam itens da vistoria OBR") e `vistoria-vista.js` (lista de itens).

## Como as telas se comunicam

Há um só projeto aberto por vez, em `estado` (`ui/app/estado.js`). As telas **leem** `estado` direto. Quem troca o projeto inteiro usa `definirEstado()`.

Depois de qualquer mudança no robô, no programa ou na pista, a tela chama `aoMudar('robo' | 'programa' | 'pista')` (`ui/app/navegacao.js`). Ele salva no armazenamento local, recria a simulação e avisa a tela aberta no momento.

Duas tabelas de registro ligam as telas sem que elas se importem:

- `MODULOS[id]` é o **ciclo de vida** da tela: `iniciar`, `abrir`, `fechar`, `atualizar(oque)` e `projetoAberto`. O menu e o `aoMudar` chamam esses métodos.
- `TELAS[id]` é a **interface pública** da tela para as outras: por exemplo, `TELAS.replay.abrirExecucao(id, t)`, `TELAS.academia.abrirEm('js', linha)`, `TELAS.desempenho.avisarNovo()`. Cada tela publica só o que as outras precisam.

## Dados e armazenamento

- Projeto: `{ robo, programa, pista, fisica, regras, fonteProg, academia: { js, py, exercicios }, desafios }`. Salvo no navegador em `oficina-obr-v2` e exportável como arquivo JSON. Todo projeto lido passa por `sanear()`, que descarta o que for inválido.
- Execuções simuladas: `oficina-obr-registro-v1`. Cada execução guarda resultado, métricas, amostras a 10 Hz e eventos. Execuções de robô real só entram por importação de CSV e ficam marcadas como `real`.
- Nomes internos antigos foram mantidos de propósito para não perder projetos já salvos: as chaves `oficina-obr-v2` e `oficina-obr-registro-v1`, os formatos de arquivo `oficina-obr-registro` e `oficina-obr-desafios` e o objeto de depuração `window.OficinaOBR`.
- Sala de aula: o estado de cada lado fica em `astro-simulation-sala-professor-v1` e `astro-simulation-sala-aluno-v1`, e o papel escolhido em `astro-simulation-sala-papel`. Ficam em chaves separadas porque `sanear()` descarta campos desconhecidos do projeto. Ao entrar numa sala, a pista, as regras e a física do aluno são guardadas e voltam ao sair.
- Importação 3D: as malhas importadas ficam no projeto (`pista.malha`, `robo.corpo`) e uma cópia por conteúdo em `oficina-obr-anexos-v1` (guarda as 4 mais recentes). As execuções gravadas e a entrega da sala não carregam a malha: o registro leva só a referência e a entrega da sala leva a pista mas não o corpo do robô.
- Nada sai do navegador, com duas exceções: o botão opcional "Perguntar ao Claude" do Assistente (só dentro do Claude, envia um resumo do projeto) e a sala de aula no modo ao vivo, que grava no banco do link publicado o nome que o aluno digitou, o estado da vistoria e a entrega. O modo por arquivo não envia nada.

## Construir, verificar e testar

```
npm install          # só para o build e os testes de tela (esbuild e Playwright)
npm run verificar    # confere camadas, ciclos, nomes sem declarar e tamanho dos arquivos
npm run construir    # gera dist/astro-simulation.html (para publicar) e dist/Astro Simulation.html (para abrir offline)
npm run testar       # testes de unidade (Node, sem navegador)
npm run testar:tudo  # unidade + telas (precisa de Python 3 com Playwright e do build feito)
npm run mapa         # atualiza MAPA-DO-CODIGO.md
npm run pronto       # verificar + construir + testar:tudo
```

O programa empacotado não tem dependências: o `esbuild` só junta os módulos em um arquivo. As fontes do Google são carregadas se houver internet, e o programa funciona sem elas.

No navegador, `window.OficinaOBR` expõe o estado e alguns serviços para os testes de tela e para inspeção no console (`ui/app/depuracao.js`).

## Como acrescentar coisas

- **Chassi pronto:** `dominio/robo/chassis.js`.
- **Tipo de peça ou modelo de motor:** `dominio/robo/pecas.js` (e o desenho em `ui/telas/montar`).
- **Pista ou ladrilho:** `dominio/pista/ladrilhos.js`, `formas.js` e `pistas.js`; o desenho está em `ui/base/arena.js`.
- **Bloco de programação:** definição em `dominio/programa/blocos.js`, execução em `simulacao/interprete.js`, geração de Python em `servicos/spike/gerador.js`, análise em `servicos/codigo/blocos.js`.
- **Desafio pronto:** `servicos/ensino/desafios.js` (com a solução de referência nos testes).
- **Conceito do assistente:** `servicos/assistente/topicos.js`.
- **Tela nova:**
  1. Crie `ui/telas/<nome>/index.js` e uma `<section class="vista mod" id="v-<nome>">` em `src/index.html`.
  2. Dentro do arquivo, registre `MODULOS.<nome> = { iniciar, abrir, atualizar, projetoAberto }` e, se outras telas precisarem chamá-la, `TELAS.<nome> = { ... }`.
  3. Importe o arquivo em `ui/app/principal.js` e acrescente a aba em `MENU` e `ICONES` (`ui/app/navegacao.js`).
  4. Rode `npm run verificar`.

## Decisões e limites conhecidos

- A divisão do código antigo foi feita por script, mapeando cada função para o seu arquivo novo. Depois dela, todos os resultados dos testes de simulação ficaram idênticos aos de antes, número por número.
- As telas maiores (`montar`, `desafios`, `blocos`) foram divididas em arquivos dentro da própria pasta: o estado continua na tela e é passado aos módulos de apoio em um objeto (`ctx`) ou por funções. Nenhuma tela passa de 400 linhas; `montar/index.js` (cerca de 370) ainda é a maior e a próxima candidata se crescer.
- O simulador é um modelo. Pontuações e tempos do simulador não são os da OBR oficial; as regras são configuráveis.
- Python: o simulador executa um subconjunto (sem `with`, `yield`, decoradores, conjuntos e `**kwargs`; `int` e `float` não se distinguem; `await` não vale à direita de `and`/`or` nem em condicional ou compreensão). O que roda e o que não roda está na Academia (`servicos/ensino/python.js`). Os valores dos sensores vêm do robô simulado, e as constantes de calibração (8 e 90 na reflexão) repetem as do código gerado. Passar no simulador não prova que o código funciona no hub.
- Importação 3D: a malha do robô é só visual, a física usa o contorno do chassi e as peças. A pista importada é uma grade (cor e altura a cada 2 cm), no máximo 14 × 14 ladrilhos; ela não é editável em Pista. Os leitores aceitam binário e texto onde o formato permite, não leem texturas de OBJ+MTL e só leem cor de PLY (por vértice) e de GLB (textura embutida). As fotos usam projeção ortogonal e um comprimento medido pelo usuário. Nada disso foi testado com scans ou fotos reais.
- Peso: os pesos por peça valem por tipo (todas as rodas pesam igual) e sobrevivem à troca de chassi; o peso medido não. Os dois campos ficam fora da assinatura do robô usada na vistoria da sala (`assinaturaDoRobo`), para digitar um peso não invalidar os testes. O peso não entra na física.
- Rodas na malha: o arco só é procurado com a roda encostando no chão (o z mínimo do modelo é 0) e só para arquivos 3D; a malha de fotos é um casco de voxels e não tem o detalhe. A largura sai dos vértices do aro de baixo, então uma malha sem vértices ali não rende roda (o programa avisa).
- Página do GitHub Pages: `ferramentas/pagina.mjs` constrói e copia `dist/astro-simulation.html` para `<pasta>/index.html` (padrão `../docs`, ao lado da pasta do projeto). `tests/navegador/pagina.py` serve essa pasta por http numa subpasta e abre as telas.
- Sala ao vivo: o documento do banco tem teto de 256 KiB. `cabeNoDocumento` em `servicos/sala/transporte-online.js` recusa, com aviso, o que passa de 235 KB. Uma pista importada ruidosa pode passar disso e deve usar a sala por arquivo.
- Outras competições: os números do catálogo vêm de leitura automática de texto dos documentos oficiais em 24/12/2026. Itens não lidos ou não simulados aparecem como `nao` ou `parcial` no catálogo, nunca como se fossem cobertos.
- Regras da OBR: o preset "OBR 2026" segue o manual Regional/Estadual lido em 19/12/2026. Quatro itens não são simulados, dois estão a confirmar, e só existe uma área de resgate.
- Replay lado a lado e PDF: as duas execuções andam no mesmo relógio e a mais curta fica parada no fim. A última amostra de uma gravação é o estado final (`Sim.step` força uma amostra quando a execução termina). O PDF não redesenha a linha preta da pista nem leva o logo; só as 6 execuções mais recentes guardam trilha (limite do armazenamento local).
- Sala de aula, modo ao vivo: depende da capacidade `db` do link publicado. As regras (`REGRAS_DB` em `servicos/sala/transporte-online.js`) devem ser iguais às declaradas na publicação: `turma` (lê quem vê, escreve admin), `alunos` (lê e escreve admin) e `alunos/{self}` (lê e escreve quem interage). Professor = Editor ou dono; aluno = Colaborador. O aluno não lê o documento dos colegas nem escreve na sala. Quem só vê o link não escreve. Sem identidade ou sem `window.claude`, o modo ao vivo fica indisponível e o por arquivo continua funcionando. O teste usa um banco falso (`tests/auxiliares/banco-falso.js`) que imita essas regras; elas nunca foram testadas com compartilhamento real.
- Sala de aula, relógio: o prazo vem de `fimPrevisto`. O deslocamento do relógio é medido pelo cabeçalho `Date` de uma requisição HEAD, só em http(s), e deslocamentos abaixo de 1,5 s são ignorados. Entrega automática no prazo conta como no prazo; entrega depois do prazo é aceita até o professor encerrar a sala e fica marcada como atrasada.
- Sala de aula, vistoria: itens que o simulador consegue medir (alça, hub, motores, portas, programa, teste na pista do desafio, conclusão, largura, pontos) são calculados; os demais são declarações do aluno que o professor confere no robô. O manual não define tamanho nem peso máximos, então a largura é limite do professor (25 cm por padrão, o da porta da sala de resgate). O modo "bloquear" impede a entrega com item obrigatório faltando; o modo "avisar" mostra a janela e deixa entregar mesmo assim.
