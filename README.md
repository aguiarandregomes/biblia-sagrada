# Bíblia Sagrada — Leitor Editorial

Aplicação web de leitura e estudo bíblico em **React + TypeScript + Vite**, com visual editorial focado em legibilidade, suporte a duas traduções em português (`BLIVRE` e `NVI`), estudo interlinear nos idiomas originais (**Hebraico** e **Grego Koiné**), dicionário/concordância **Strong** e ferramentas de estudo 100% locais (sem backend).

## Recursos Principais

### Leitura e Traduções
- **Acervo completo:** 66 livros, 1.189 capítulos, 31.102 versículos e 1.498 notas de rodapé (conforme o manifesto em `public/data/manifest.json`).
- **Duas traduções em português:** alternância rápida entre **Bíblia Livre (`BLIVRE`)** — domínio público — e **Nova Versão Internacional (`NVI`)** com títulos e notas.
- **Carregamento sob demanda:** cada livro e índice é carregado via JSON estático com cache em memória.
- **Navegação por URL:** rotas por hash (`#/<livro>/<capítulo>`, com suporte opcional a `#<versículo>`).

### Estudo Interlinear e Idiomas Originais
- **4 modos de leitura:**
  - **Português:** leitura limpa na tradução selecionada.
  - **Interlinear:** alinhamento de expressões em português com tokens em Hebraico/Grego, abrindo um **popover flutuante rápido** e um **painel lateral dividido** com análise detalhada.
  - **Paralelo:** texto em português e idioma original lado a lado.
  - **Original:** cartões palavra por palavra no idioma original com código Strong.
- **Textos originais integrados:**
  - Antigo Testamento em **Hebraico (`OSHB / WLC`)**, com opção para exibir ou ocultar sinais de cantilação mantendo o *niqqud*.
  - Novo Testamento em **Grego Koiné (`MorphGNT / SBLGNT`)**.
- **Dicionário e Concordância de Strong:** definição, glosas em português, transliteração, pronúncia, etimologia/derivação, descrição morfológica em português, navegação por referências relacionadas e listagem de ocorrências em toda a Bíblia ou no livro atual.

### Busca Instantânea (`Ctrl + K` / `/`)
- **Busca textual sem sensibilidade a acentos:** destaca os termos encontrados e permite filtrar por escopo (*Toda a Bíblia*, *AT*, *NT* ou *Livro atual*).
- **Reconhecimento de referências em português:** aceita formatos como `João 3:16`, `sl 23`, `1co 13:4-7` e `Gn 1.1`.
- **Busca no Dicionário Strong:** pesquisa direta por código (ex.: `H430`, `G3056`), lema, transliteração ou termo.

### Ferramentas de Estudo (100% no navegador via `localStorage`)
- **Favoritos:** salve versículos para consulta rápida.
- **Destaques em 5 cores:** Âmbar, Sálvia, Celeste, Rosa e Lavanda, com filtro por cor na gaveta *Meus Estudos*.
- **Anotações pessoais:** crie, edite e remova notas vinculadas a qualquer versículo.
- **Progresso de leitura:** marque capítulos como lidos e acompanhe percentuais geral, do AT e do NT.
- **Histórico recente:** registra os últimos 20 capítulos visitados.
- **Cópia formatada:** copia versículos com citação completa da referência e tradução.
- **Versículo do dia:** banner opcional na leitura (pode ser ocultado nas configurações).

### Aparência e Experiência de Leitura
- **3 temas:** *Papel*, *Sépia* e *Noite*.
- **3 tipografias:** *Clássica* (`Newsreader`), *Editorial* (`Lora`) e *Moderna* (`Inter`).
- **Ajustes tipográficos:** tamanho da fonte (`15px`–`28px`), espaçamento (*Compacto*, *Médio*, *Amplo*) e formato do texto (*Por versículo* ou *Parágrafo*).
- **Notas de rodapé** e **cantilação hebraica** ativáveis/desativáveis.
- **Modo Foco:** recolhe a barra lateral para leitura sem distrações.

## Atalhos de Teclado

| Atalho | Ação |
| --- | --- |
| `Ctrl + K` / `Cmd + K` ou `/` | Abrir busca (versículos, referências e Strong) |
| `←` / `→` | Ir para o capítulo anterior / próximo capítulo |
| `Esc` | Fechar popover, painel interlinear ou sair do modo foco |

## Tecnologias

- **React 19** (`react`, `react-dom`)
- **TypeScript 5.7**
- **Vite 6** (`@vitejs/plugin-react`)
- **lucide-react** para iconografia
- **CSS com variáveis de tema** (`src/styles/theme.css`)
- **Persistência local** via `localStorage`
- **Dados estáticos em JSON** servidos a partir de `public/data/`

## Como Executar Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) (v18+ recomendado)
- `npm`

### Instalação
```bash
npm install
```

### Scripts disponíveis

```bash
# Inicia o servidor de desenvolvimento na porta 5173 (http://localhost:5173)
npm run dev

# Executa a checagem de tipos (tsc -b) e gera o build de produção em dist/
npm run build

# Pré-visualiza o build de produção localmente
npm run preview

# Expõe o preview na rede local (--host 0.0.0.0 --port 5173)
npm run lan
```

## Estrutura do Projeto

```text
.
├── index.html                  # Documento base e carregamento das fontes Google
├── package.json                # Dependências e scripts npm
├── tsconfig.json               # Configuração TypeScript
├── vite.config.ts              # Configuração Vite (porta 5173, host 0.0.0.0)
├── public/
│   └── data/
│       ├── manifest.json       # Metadados dos 66 livros, capítulos e contagens
│       ├── books/              # Livros em JSON (BLIVRE)
│       ├── nvi/                # Livros e índice de busca em JSON (NVI)
│       ├── original/           # Textos originais por livro (OSHB/WLC e MorphGNT/SBLGNT)
│       ├── lexicon-hebrew.json # Léxico Strong Hebraico
│       ├── lexicon-greek.json  # Léxico Strong Grego
│       ├── concordance-he.json # Concordância Strong Hebraico
│       ├── concordance-el.json # Concordância Strong Grego
│       ├── strongs-counts.json # Contagem de ocorrências por código Strong
│       └── search-index.json   # Índice de busca textual (BLIVRE)
└── src/
    ├── App.tsx                 # Estado global, navegação, atalhos e layout principal
    ├── main.tsx                # Ponto de entrada React
    ├── types/
    │   └── bible.ts            # Tipos TypeScript da aplicação e dos dados
    ├── styles/
    │   └── theme.css           # Temas (Papel/Sépia/Noite) e estilos editoriais
    ├── components/
    │   ├── TopBar.tsx              # Barra superior, tradução, modos, busca e controles
    │   ├── Sidebar.tsx             # Lista de livros, capítulos e progresso
    │   ├── Reader.tsx              # Área de leitura (PT, Interlinear, Paralelo e Original)
    │   ├── AppearancePopover.tsx   # Configurações de tema, fonte, espaçamento e layout
    │   ├── SearchModal.tsx         # Modal de busca textual, referências e Strong
    │   ├── StudyDrawer.tsx         # Gaveta de favoritos, destaques, notas e progresso
    │   ├── NoteModal.tsx           # Editor de anotações por versículo
    │   ├── VerseOfDayBanner.tsx    # Banner do versículo do dia
    │   ├── InterlinearPopover.tsx  # Popover rápido ao clicar em uma expressão interlinear
    │   └── InterlinearSplitPanel.tsx # Painel lateral dividido (léxico e ocorrências)
    └── lib/
        ├── bibleApi.ts             # Carregamento/cache dos livros, busca e parser de referências
        ├── originalApi.ts          # Carregamento/cache dos textos originais, léxico e concordância
        ├── interlinearAligner.ts   # Alinhamento entre expressões PT e tokens originais
        ├── morphology.ts           # Interpretação morfológica em português
        ├── ptGlosses.ts            # Glosas em português para termos Strong
        └── storage.ts              # Persistência em localStorage e lista do versículo do dia
```

## Créditos dos Textos e Dados

- **Bíblia Livre (`BLIVRE`)** — tradução livre em português (Domínio Público).
- **Nova Versão Internacional (`NVI`)** — tradução em português incluída com títulos e notas.
- **OSHB / WLC** — texto hebraico do Antigo Testamento (*Open Scriptures Hebrew Bible / Westminster Leningrad Codex*).
- **MorphGNT / SBLGNT** — texto grego koiné do Novo Testamento (*Society of Biblical Literature Greek New Testament* com marcação morfológica).
