# Caderno da faculdade

Um painel pessoal para organizar a graduação em **Engenharia Agrícola na Unicamp (FEAGRI)**. Ele junta, num lugar só, as datas de provas e entregas, os assuntos de cada aula, a bibliografia, as fórmulas principais e uma calculadora que mostra quanto falta para passar.

**Acesse:** [nudellape.github.io/caderno-unicamp-organizacao](https://nudellape.github.io/caderno-unicamp-organizacao/)

![Tela inicial: painel com a semana, próxima avaliação e o que é hoje](docs/inicio.png)

---

## Por que existe

Cada matéria guarda as informações num lugar diferente: plano de aula em PDF, Moodle, Google Classroom, e-mail. Os prazos se espalham, e é fácil perder uma entrega. O caderno lê os planos de aula de todas as matérias e transforma tudo numa única visão: **o que vence esta semana, separado por matéria**.

## O que ele faz

| Tela | O que mostra |
|---|---|
| **Esta semana** | Painel em blocos: gráfico com a carga de cada dia (as barras vermelhas têm prova), a contagem até a próxima avaliação, o que é hoje e um alerta quando há várias provas no mesmo dia. Passar o mouse numa barra mostra as tarefas daquele dia; clicar leva até elas. |
| **Calendário** | O mês inteiro, com cada matéria numa cor. |
| **Matérias** | Um cartão por matéria, ordenado pelo prazo mais próximo, com o progresso dos assuntos já estudados. |
| **Página da matéria** | O que fazer, datas e pesos, assuntos aula a aula com marcação de "estudei", bibliografia, fórmulas principais, anotações livres e a **calculadora de nota**. |
| **PDF e backup** | Exporta as datas para o Google Agenda (`.ics`) e faz backup das marcações. |

![Cartões das matérias](docs/materias.png)

### Calculadora de nota

Usa a fórmula de média de cada plano de aula (pesos diferentes, fator de correção, notas de 0 a 100 convertidas para 0 a 10) e responde em linguagem simples:

- quanto falta tirar na próxima prova para passar sem exame;
- se a média vai para exame (entre 2,5 e 5) e qual nota o exame exige;
- a conta completa, para conferir cada multiplicação.

![Calculadora de nota](docs/nota.png)

---

## Como funciona

```
Planos de aula (PDF) ──► leitura com IA ──► materias.json ──► site estático no GitHub Pages
                                                                  │
                                         notas, anotações e  ◄────┘
                                         marcações ficam no navegador (localStorage)
```

- **Dados das matérias:** ficam em `materias.json`. Cada plano de aula em PDF foi lido com a ajuda de IA (Claude, da Anthropic), revisado e convertido nesse formato: datas, pesos, assuntos por aula, bibliografia e fórmulas.
- **Dados pessoais:** notas, anotações e marcações **não vão para o repositório**. Elas ficam salvas só no navegador de quem usa, com backup em arquivo.
- **Sem servidor e sem custo:** é um site estático, hospedado de graça no GitHub Pages.
- **Instalável:** no celular, "Adicionar à tela de início" transforma o site num app com ícone próprio (PWA).

## Tecnologias

- HTML, CSS e JavaScript puros, sem framework e sem etapa de build
- GitHub Pages para hospedagem
- Web App Manifest (PWA)
- Arquivo `.ics` gerado no navegador para integração com o Google Agenda

## Decisões de design

- **Linguagem visual:** widgets do iOS e interfaces de ferramentas como Figma e Notion. Blocos arredondados sobre fundo claro, um painel em grade "bento" no início e vidro fosco na navegação.
- **Paleta:** azul-petróleo como cor principal e vermelho reservado só para provas e urgências. Assim, o vermelho sempre significa "atenção". As cores das matérias saem do leque entre esses dois tons.
- **Tipografia:** Inter, pela legibilidade em tamanhos pequenos e grandes.
- **Acessibilidade:** alvos de toque de pelo menos 44 px, foco visível no teclado, contraste alto no texto, rótulos para leitores de tela e animações desligadas para quem prefere movimento reduzido.
- **Foco:** cada tela responde a uma pergunta só ("o que vence esta semana?", "quanto preciso tirar?"), para reduzir distração.

<img src="docs/celular.png" alt="Versão para celular" width="300">

## Estrutura

```
index.html            página
style.css             visual
app.js                lógica (telas, calculadora, calendário, .ics, backup)
materias.json         dados das matérias, extraídos dos planos de aula
manifest.webmanifest  configuração do app instalável
icone*.png/svg        ícones
docs/                 imagens deste README
```

## Rodar no computador

Como o site carrega o `materias.json`, ele precisa de um servidor local simples:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

---

Feito por **Nu Dellape**, estudante de Engenharia Agrícola na Unicamp, com apoio do Claude (Anthropic) no código e na leitura dos planos de aula.
