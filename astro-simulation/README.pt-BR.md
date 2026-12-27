# Astro Simulation

[English](README.md) · **Português**

Plataforma de montagem, programação, simulação e análise de robôs para a Olimpíada Brasileira de Robótica (OBR), feita pela **Astrogenius Robotics Team** para o hub LEGO SPIKE Prime e sensores MATRIX. Roda inteira no navegador, sem servidor e sem instalar nada.

> **Simulação não é a prova.** Tudo o que o programa mostra vem de um modelo de simulação. Dados de robô real só entram quando você importa um CSV, e aparecem sempre com selo próprio. Os pontos e tempos do simulador são configuráveis e **não são o regulamento oficial da OBR**. Este projeto não tem ligação com a organização da OBR.

## O que dá para fazer

| Grupo | Módulo | O que faz |
|---|---|---|
| Projeto | **Montar** | Edita o robô em 2D e 3D: chassis prontos, formato do chassi, peças, bicos chanfrados com o perfil de lado editável, vista de lado com rampa de teste, vistoria das regras de construção e uma caixa de peso (soma dos pesos que você informa por peça e o peso medido na balança). |
| | **Programar e testar** | Programação em blocos arrastáveis, com exemplos, desfazer e avisos quando o programa pede um sensor que o robô não tem. |
| | **Pista** | Simulador 2D com ladrilhos, rampas, lombadas, obstáculos, gaps e marcadores verdes, e editor de pista. |
| | **Importar do scanner** | Traz um carro ou uma pista em 3D para o projeto. O carro vem de um arquivo de scanner (STL, OBJ, PLY ou GLB) ou de duas fotos (de cima e de lado); a pista vem de um arquivo 3D com relevo. Mostra as medidas e os avisos antes de aplicar. A pista importada vale no simulador com relevo e, se o arquivo tiver cor, com a linha e os marcadores. No carro por arquivo, o programa procura as rodas (e a bola de apoio) pela silhueta de lado e oferece um botão para pô-las em Montar. |
| | **Código SPIKE** | Gera o programa em Python para o app SPIKE 3, a tabela de portas, a lista de peças, o modelo 3D (STL) e o molde do chassi (SVG). |
| Simulação | **Competição** | Prova completa com cronômetro, pontuação, penalidades e várias rodadas, com regras configuráveis, o preset "OBR 2026" e uma tabela que confere cada regra com o manual. |
| | **Replay** | Reproduz uma execução gravada: posição, motores, sensores, bloco em execução e eventos. Também põe duas execuções lado a lado no mesmo relógio, com as trajetórias sobrepostas, o ponto onde elas se separam e o que mudou entre elas (robô, programa, física, regras). |
| | **Outras competições** | Resume o que a WRO RoboMission, a FLL Challenge e a RoboCupJunior Rescue Line pedem, com o documento, a versão e a data de leitura. Confere o robô com os limites de cada uma, aplica o tempo da rodada e cria uma arena vazia do tamanho da mesa (WRO e FLL). Diz item por item o que o simulador faz e o que não faz. |
| | **Editor de desafios** | Cria desafios com cenário, obstáculos, vítimas, física, ruído e critérios de aprovação. |
| Turma | **Sala de aula** | O professor abre uma sala com um PIN de 6 dígitos e propõe um desafio com prazo de entrega e tempo de rodada no simulador. Os alunos entram com o PIN, fazem o desafio e entregam. Antes de entregar, a vistoria da OBR confere o robô e o programa e mostra na tela o que está faltando. O professor vê a tabela dos alunos (sem ranking), exporta CSV e baixa o projeto de cada um. Funciona ao vivo pelo link publicado ou por arquivo, quando não dá para abrir o link. |
| Laboratórios | **Sensores** | Bancada para ver o que cada sensor lê, em tempo real, com ou sem ruído. |
| | **Eletrônica** | Esquema de ligações do hub e verificação por regras gerais (portas, endereços I²C repetidos). |
| Estudo | **Academia** | Desafios, exercícios de lógica e de navegação, em blocos, JavaScript e Python, com teste no simulador. O guia de Python mostra o que roda e o que não roda no simulador. |
| | **Analisador de código** | Aponta erros, avisos e sugestões em blocos, JavaScript e Python. |
| Análise | **Diagnóstico e física** | Ensaios do robô montado com o motor de física escolhido. |
| | **Desempenho** | Histórico das execuções, comparação entre elas, importação de provas reais em CSV e relatório em PDF (dados simulados e reais em seções separadas). |
| Ajuda | **Assistente técnico** | Diagnóstico do projeto e explicação de conceitos de robótica, por regras escritas no programa. Só dentro do Claude há o botão opcional "Perguntar ao Claude". |

## Como usar

1. Rode `npm install` e `npm run construir` (veja abaixo) ou peça o arquivo pronto à equipe.
2. Abra `dist/Astro Simulation.html` no navegador. Funciona sem internet.
3. O projeto fica salvo no próprio navegador. Use **Salvar projeto** para baixar um arquivo e **Abrir projeto** para voltar a ele.

### Publicar uma página no GitHub Pages

Para a equipe abrir o programa por um link, sem baixar nada:
1. Na pasta do projeto, rode `npm run pagina`. Ele constrói o programa e escreve `docs/index.html` (e `docs/.nojekyll`) ao lado da pasta do projeto, na raiz do repositório.
2. Envie a pasta `docs` ao GitHub.
3. No GitHub: **Settings**, **Pages**, **Deploy from a branch**, branch `main`, pasta `/docs`, **Save**. O endereço aparece ali em alguns minutos, no formato `https://<usuário>.github.io/<repositório>/`.

Na página do GitHub Pages só funciona a sala de aula por arquivo. A sala ao vivo depende do link do Astro Simulation dentro do Claude. Depois de mudar o programa, rode `npm run pagina` de novo e envie o `docs/index.html` novo.

## Para desenvolver

Precisa do Node 22 ou mais novo (foi testado com o 22). Os testes de tela usam Python com a biblioteca Playwright (`pip install playwright` e `playwright install chromium`).

```
npm install          # esbuild
npm run construir    # gera dist/astro-simulation.html e dist/Astro Simulation.html
npm run verificar    # confere as camadas, ciclos e imports
npm run testar       # testes de simulação e de código, sem navegador
npm run testar:tudo  # inclui os testes de tela no navegador
npm run pronto       # verificar + construir + testar:tudo
```

O código está em módulos pequenos, organizados em cinco camadas (`nucleo`, `dominio`, `simulacao`, `servicos`, `ui`). Cada camada só enxerga as de baixo, e uma ferramenta confere isso. Leia [`ARQUITETURA.md`](ARQUITETURA.md) antes de mexer e consulte [`MAPA-DO-CODIGO.md`](MAPA-DO-CODIGO.md) para achar cada arquivo.

## Limites conhecidos

- O simulador é um modelo. A física foi ajustada para dar resultados coerentes, não foi calibrada com medidas de um robô real.
- O código Python gerado nunca foi testado num hub SPIKE Prime de verdade. O simulador executa um subconjunto de Python (sem `with`, `yield`, decoradores, conjuntos e `**kwargs`; `int` e `float` não se distinguem, então `print(4/2)` mostra `2`). Passar no simulador não prova que o código funciona no hub.
- O preset "OBR 2026" segue o manual Regional/Estadual lido em 19/12/2026 (https://obr.robocup.org.br/documentos-e-manuais/). Quatro itens não são simulados (gangorra, passagem, avanço após a terceira tentativa e desafio surpresa), dois estão marcados "a confirmar" e só existe uma área de resgate. O manual da fase nacional não foi lido.
- Os relatórios em PDF são desenhados pelo próprio programa: a linha preta da pista não é redesenhada nos gráficos de trajetória e o logo não entra no arquivo.
- A verificação elétrica segue regras gerais. Ela não substitui a folha de dados dos sensores.
- Dentro do claude.ai, arquivos `.py` não podem ser baixados e saem como `.txt`.
- **Sala de aula, modo ao vivo.** Usa o banco de dados do link publicado, que só funciona quando cada pessoa abre o link logada no Claude, com o acesso dado pelo dono em Compartilhar (professores como Editor, alunos como Colaborador). Contas do Claude são para maiores de idade, então alunos menores de 18 anos normalmente usarão o modo por arquivo. O modo ao vivo foi testado apenas contra um banco simulado que imita as regras de acesso, não com compartilhamento de verdade.
- **Sala de aula, modo por arquivo.** Não há tempo real: o professor passa o código do desafio, cada aluno devolve um arquivo de entrega e o professor importa os arquivos. O arquivo de entrega tem um selo que só detecta edição acidental. Ele não protege contra fraude.
- **Sala de aula, vistoria.** Os itens da OBR vêm de uma leitura automática do manual Regional/Estadual (2026, Caderno Azul). Os itens que o simulador não enxerga (botão, autonomia, sem fio, proteção, sem kit, laser, autoria própria) são declarados pelo aluno, e o professor confere no robô. O manual não define limite de tamanho nem de peso, então o limite de largura é escolha do professor. O relógio é sincronizado com o servidor quando possível; sem isso, o prazo pode variar um ou dois segundos.
- A sala ainda não tem cooperação entre alunos, e o desafio não tem opção de ruído.
- **Importar do scanner, carro.** O programa não descobre rodas, motores e sensores a partir da malha: a malha vira o corpo do robô e você posiciona as peças em Montar. O contorno do chassi pode ser trocado pelo da malha (até 14 pontos, convexo). A física usa esse contorno e as peças, não a malha inteira. Malhas grandes são simplificadas para mostrar (até 50 mil vértices).
- **Importar do scanner, fotos.** O contorno vem de duas silhuetas (de cima e de lado) e de um comprimento que você mede no robô. Supõe foto reta (projeção ortogonal), fundo de uma cor só e boa iluminação. O resultado é aproximado (interseção de voxels, até 5500 faces) e a cor vem das fotos. Se você informar também a largura do robô, o programa avisa quando as fotos divergem dela em mais de 8%.
- **Importar do scanner, pista.** A cor do piso (linha preta, verde, vermelho) só vem se o arquivo tiver cor por vértice (PLY, OBJ com cor) ou textura embutida (GLB). Sem cor, só entram relevo e paredes. Texturas de OBJ+MTL não são lidas. A pista importada vai até 14 × 14 ladrilhos (420 cm de lado), não pode ser editada em Pista e não aparece nos relatórios em PDF.
- **Sala ao vivo com pista importada.** O banco de dados aceita 256 KB por documento. O programa recusa, com aviso, um desafio ou uma entrega maior que isso. Uma pista importada simples de 3,6 × 2,7 m ocupa cerca de 65 KB. Um scan ruidoso pode passar do limite; nesse caso use a sala por arquivo.
- **Outras competições.** Os números vêm de uma leitura automática de texto dos documentos oficiais em 24/12/2026 (WRO RoboMission General Rules 2026, FLL Challenge Robot Game 2026-27, RoboCupJunior Rescue Line 2027). Confira no manual da sua etapa. Não foram lidos: os limites de tamanho do robô da RoboCupJunior (regras gerais), a área de lançamento e o tapete da FLL e o documento de missões da WRO. A pontuação por missão, as peças que se movem e os objetos sorteados não são simulados. O programa não modela o peso do robô, então esse limite é só informado.
- **Importar do scanner, rodas.** A procura vale só para o carro por arquivo 3D, não para fotos. Acha rodas em forma de disco que encostam no chão (o arco aparece embaixo da silhueta de lado) e uma bola de apoio esférica. Esteiras, rodas levantadas e malhas muito simplificadas não são reconhecidas, e sensores e motores nunca são. O resultado é uma sugestão: confira em Montar antes de simular.
- **Peso do robô.** O programa não traz o peso de nenhuma peça. A soma usa os pesos que você digita, por tipo de peça, e o peso medido na balança vale mais que a soma. Uma soma abaixo do limite nunca é dada como "cabe": o programa pede para pesar. Hoje só a WRO tem limite de peso no catálogo (1,5 kg, regra 5.2.1). O peso não entra na física do simulador.
- Os recursos de importação 3D nunca foram testados com um scan ou com fotos reais, só com arquivos e imagens sintéticos gerados nos testes.

## Roadmap

O roadmap mostra o que já existe e o que a equipe pretende fazer. Os itens não têm data. Marque os feitos conforme avançar.

### Já feito

- [x] Montagem 2D e 3D do robô, chassis prontos, bicos chanfrados editáveis de lado e vista de rampa
- [x] Programação em blocos e geração de código Python para o SPIKE Prime
- [x] Pista com rampas, lombadas, obstáculos, gaps e marcadores verdes, com editor
- [x] Simulador de competição, replay, editor de desafios e histórico de desempenho
- [x] Laboratório de sensores, oficina de eletrônica, diagnóstico e física
- [x] Academia de programação (blocos, JavaScript e Python) e analisador de código
- [x] Assistente técnico por regras, com pergunta opcional ao Claude
- [x] Pontos e penalidades conferidos com o manual da OBR 2026 (Regional/Estadual): preset "OBR 2026" (checkpoints 5/3/1, multiplicadores de vítima, três rodadas com descarte da menor) e tabela de conferência na Competição que diz o que bate, o que difere e o que não é simulado
- [x] Python roda no simulador: um subconjunto da linguagem comanda o robô pelos módulos do SPIKE (motor, sensores, runloop), nas telas Pista, Competição, Diagnóstico, Desafios e Academia
- [x] Replay com duas execuções lado a lado no mesmo relógio, com trajetórias sobrepostas, ponto de separação e lista do que mudou
- [x] Relatório de desempenho e comparação de execuções exportados em PDF, montados sem bibliotecas
- [x] Sala de aula: sala com PIN, desafio com prazo e tempo de rodada, vistoria da OBR com aviso na tela do que falta, tabela do professor com CSV e download do projeto, modo ao vivo e modo por arquivo
- [x] Importar do scanner: carro por arquivo 3D (STL, OBJ, PLY, GLB) ou por duas fotos, pista 3D com relevo e cor no simulador, corpo importado em Montar, anexos guardados fora dos registros de execução
- [x] Outras competições: catálogo da WRO RoboMission, FLL Challenge e RoboCupJunior Rescue Line com fonte e data de leitura, conferência de tamanho do robô, tempo da rodada e arena vazia do tamanho da mesa
- [x] Peso do robô em Montar (soma por tipo de peça e peso medido) e conferência do limite de 1,5 kg da WRO
- [x] Rodas e bola de apoio reconhecidas no carro importado por arquivo 3D, com botão para aplicar em Montar
- [x] Página para o GitHub Pages (`npm run pagina`), testada servida por http numa subpasta
- [x] Pendências rápidas: painel da Pista com o tempo máximo das regras, Academia sem física e ruído repetidos em desafio próprio, revisão no celular e no tema escuro das telas novas e divisão das três telas maiores em arquivos menores
- [x] Arquitetura em cinco camadas, com verificação automática e testes de simulação e de tela

### Próximos passos

- [ ] Testar o código gerado num hub SPIKE Prime real e ajustar os valores de calibração do código (diâmetro da roda, antecipação do giro, sentido dos motores)
- [ ] Ler o manual da fase nacional da OBR, confirmar os dois itens marcados "a confirmar" e simular os quatro que ainda não são simulados
- [ ] Testar o modo ao vivo da Sala de aula com professores e alunos de verdade e ajustar os passos de compartilhamento
- [ ] Sala de aula: cooperação entre alunos (desafios em dupla ou compartilhados) e opção de ruído no desafio
- [ ] Testar a importação 3D com scans e fotos de verdade (celular com app de scanner) e ajustar tolerâncias e avisos
- [ ] Ler as regras gerais da RoboCupJunior, a área de lançamento e o tapete da FLL e os documentos de missão da WRO, e completar a conferência de cada competição

### Depois

- [ ] Calibrar a física com dados reais: comparar a curva simulada com a de um CSV de robô real e ajustar atrito e aceleração
- [ ] Mais pistas de treino inspiradas nas provas e mais desafios e exercícios na Academia
- [ ] Ampliar o subconjunto de Python (`with`, conjuntos, `**kwargs`) e distinguir `int` de `float`
- [ ] Mais peças e modelos de motor e sensor no módulo Montar
- [ ] Missões com peças que se movem (WRO e FLL) e pontuação por missão
- [ ] Ler cor de textura de OBJ+MTL e reconhecer sensores, motores e esteiras na malha importada
- [ ] Pesos de peças conhecidas (hub, motores, sensores) vindos de uma fonte conferida, para não precisar digitar tudo

### Ideias para avaliar

- [ ] Versão instalável para usar offline no celular ou no tablet
- [ ] Interface em inglês e em espanhol
- [ ] Revisão de acessibilidade, com navegação completa pelo teclado

## Como contribuir

1. Faça as mudanças dentro de `src/`, na camada certa (veja "Como acrescentar coisas" em `ARQUITETURA.md`).
2. Rode `npm run pronto`. Os testes de simulação precisam dar os mesmos números de antes, a menos que a mudança seja justamente na simulação.
3. Se criar um arquivo ou uma função nova, rode `npm run mapa` para atualizar o `MAPA-DO-CODIGO.md`.

## Equipe e licença

Feito pela **Astrogenius Robotics Team**. A licença ainda não foi definida: adicione um arquivo `LICENSE` antes de abrir o código a terceiros.
