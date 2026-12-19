# Astro Simulation

[English](README.md) · **Português**

Plataforma de montagem, programação, simulação e análise de robôs para a Olimpíada Brasileira de Robótica (OBR), feita pela **Astrogenius Robotics Team** para o hub LEGO SPIKE Prime e sensores MATRIX. Roda inteira no navegador, sem servidor e sem instalar nada.

> **Simulação não é a prova.** Tudo o que o programa mostra vem de um modelo de simulação. Dados de robô real só entram quando você importa um CSV, e aparecem sempre com selo próprio. Os pontos e tempos do simulador são configuráveis e **não são o regulamento oficial da OBR**. Este projeto não tem ligação com a organização da OBR.

## O que dá para fazer

| Grupo | Módulo | O que faz |
|---|---|---|
| Projeto | **Montar** | Edita o robô em 2D e 3D: chassis prontos, formato do chassi, peças, bicos chanfrados com o perfil de lado editável, vista de lado com rampa de teste e vistoria das regras de construção. |
| | **Programar e testar** | Programação em blocos arrastáveis, com exemplos, desfazer e avisos quando o programa pede um sensor que o robô não tem. |
| | **Pista** | Simulador 2D com ladrilhos, rampas, lombadas, obstáculos, gaps e marcadores verdes, e editor de pista. |
| | **Código SPIKE** | Gera o programa em Python para o app SPIKE 3, a tabela de portas, a lista de peças, o modelo 3D (STL) e o molde do chassi (SVG). |
| Simulação | **Competição** | Prova completa com cronômetro, pontuação, penalidades e várias rodadas, com regras configuráveis. |
| | **Replay** | Reproduz uma execução gravada: posição, motores, sensores, bloco em execução e eventos. |
| | **Editor de desafios** | Cria desafios com cenário, obstáculos, vítimas, física, ruído e critérios de aprovação. |
| Laboratórios | **Sensores** | Bancada para ver o que cada sensor lê, em tempo real, com ou sem ruído. |
| | **Eletrônica** | Esquema de ligações do hub e verificação por regras gerais (portas, endereços I²C repetidos). |
| Estudo | **Academia** | Desafios, exercícios de lógica e de navegação, em blocos, JavaScript e Python, com teste no simulador. |
| | **Analisador de código** | Aponta erros, avisos e sugestões em blocos, JavaScript e Python. |
| Análise | **Diagnóstico e física** | Ensaios do robô montado com o motor de física escolhido. |
| | **Desempenho** | Histórico das execuções, comparação entre elas e importação de provas reais em CSV. |
| Ajuda | **Assistente técnico** | Diagnóstico do projeto e explicação de conceitos de robótica, por regras escritas no programa. Só dentro do Claude há o botão opcional "Perguntar ao Claude". |

## Como usar

1. Rode `npm install` e `npm run construir` (veja abaixo) ou peça o arquivo pronto à equipe.
2. Abra `dist/Astro Simulation.html` no navegador. Funciona sem internet.
3. O projeto fica salvo no próprio navegador. Use **Salvar projeto** para baixar um arquivo e **Abrir projeto** para voltar a ele.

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
- O código Python gerado nunca foi testado num hub SPIKE Prime de verdade. Ele é gerado e analisado, mas não executado no navegador.
- A verificação elétrica segue regras gerais. Ela não substitui a folha de dados dos sensores.
- Dentro do claude.ai, arquivos `.py` não podem ser baixados e saem como `.txt`.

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
- [x] Pendências rápidas: painel da Pista com o tempo máximo das regras, Academia sem física e ruído repetidos em desafio próprio, revisão no celular e no tema escuro das telas novas e divisão das três telas maiores em arquivos menores
- [x] Arquitetura em cinco camadas, com verificação automática e testes de simulação e de tela

### Próximos passos

- [ ] Testar o código gerado num hub SPIKE Prime real e ajustar os valores de calibração do código (diâmetro da roda, antecipação do giro, sentido dos motores)
- [ ] Conferir os pontos e penalidades predefinidos com o regulamento da OBR da edição atual e indicar a edição no programa

### Depois

- [ ] Calibrar a física com dados reais: comparar a curva simulada com a de um CSV de robô real e ajustar atrito e aceleração
- [ ] Executar um subconjunto de Python no simulador, para testar o código gerado sem passar pelo hub
- [ ] Mais pistas de treino inspiradas nas provas e mais desafios e exercícios na Academia
- [ ] Replay com duas execuções lado a lado
- [ ] Exportar o relatório de desempenho em PDF
- [ ] Mais peças e modelos de motor e sensor no módulo Montar

### Ideias para avaliar

- [ ] Demonstração online do programa (por exemplo, GitHub Pages)
- [ ] Versão instalável para usar offline no celular ou no tablet
- [ ] Interface em inglês e em espanhol
- [ ] Revisão de acessibilidade, com navegação completa pelo teclado

## Como contribuir

1. Faça as mudanças dentro de `src/`, na camada certa (veja "Como acrescentar coisas" em `ARQUITETURA.md`).
2. Rode `npm run pronto`. Os testes de simulação precisam dar os mesmos números de antes, a menos que a mudança seja justamente na simulação.
3. Se criar um arquivo ou uma função nova, rode `npm run mapa` para atualizar o `MAPA-DO-CODIGO.md`.

## Equipe e licença

Feito pela **Astrogenius Robotics Team**. A licença ainda não foi definida: adicione um arquivo `LICENSE` antes de abrir o código a terceiros.
