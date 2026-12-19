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
- `robo/`: peças e modelos de motor, chassis prontos, bico (perfil lateral e chanfros), geometria do robô montado (casco, apoios, alcance dos sensores, ângulo de rampa), portas do hub e checklist de montagem.
- `pista/`: ladrilhos, pistas prontas, rota ideal, consultas (distância até a linha, cor do piso, relevo, colisão com retângulos).
- `programa/`: definição dos blocos, programas de exemplo e a verificação que confere se o programa combina com os sensores do robô.
- `configuracao/`: parâmetros da física e regras de pontuação, com seus limites e o `normalizar...` de cada um.
- `projeto.js`: o projeto novo e a validação (`sanear`) de um projeto lido de arquivo ou do armazenamento local.

**`simulacao/`**: a classe `Sim` (`sim.js`) guarda o estado do robô e executa o passo de física. Os métodos dela estão separados por assunto e entram na classe em `sim.js`:
`sensores.js` (luz, cor, posição da linha, distância, giroscópio), `interprete.js` (executa blocos e programas em JavaScript), `pontuacao.js` (pontos, chegada, falhas), `gravacao.js` (eventos e amostras), `garra.js` (garra e vítimas). `programa-js.js` compila o JavaScript do usuário com proteção contra laços sem fim.

**`servicos/`**
- `analise/`: gravação e armazenamento das execuções, métricas, problemas de navegação e os ensaios de diagnóstico.
- `codigo/`: analisador de código (blocos, JavaScript, Python) e sugestões de melhoria.
- `eletronica/`: verificação elétrica (portas, canais I²C, coerência com o código gerado).
- `spike/`: gerador do código Python do hub SPIKE Prime e lista de ligações e compras.
- `fabricacao/`: arquivo STL do chassi e molde plano.
- `ensino/`: desafios prontos e sua avaliação, exercícios com testes automáticos, modelos de JavaScript, referência da API.
- `assistente/`: base de conceitos e o diagnóstico do projeto por regras.

**`ui/`**
- `base/dom.js`: `$`, `el`, `sv` (criar elementos HTML e SVG). `base/componentes.js`: cartão, indicador, tabela, seletor, editor de código. `base/graficos.js`: gráficos em SVG. `base/arena.js`: desenho da arena e do robô em canvas, usado por várias telas.
- `app/estado.js`: o projeto aberto (`estado`), salvamento local, avisos. `app/navegacao.js`: menu, troca de abas e `aoMudar`. `app/arquivos.js`: copiar e salvar arquivos. `app/telas.js`: os registros `MODULOS` e `TELAS`. `app/principal.js`: início do aplicativo.
- `telas/<nome>/index.js`: uma tela por pasta (Montar, Programar, Pista, Competição, Replay, Editor de desafios, Sensores, Eletrônica, Academia, Analisador de código, Diagnóstico, Desempenho, Assistente, Código SPIKE).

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
- Nada sai do navegador. A única exceção é o botão opcional "Perguntar ao Claude" do Assistente, que só existe dentro do Claude e envia um resumo do projeto.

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
- Programas em Python são analisados e gerados, mas não executados no navegador.
