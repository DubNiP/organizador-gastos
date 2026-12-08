# Organizador de gastos pessoais

Aplicação de portfólio que transforma um CSV de despesas em um resumo mensal e em uma comparação de cinco meses. O processamento é feito em Python, a API usa FastAPI e a interface usa React com Vite.

## Funcionalidades

- **Resumo** — exibe o total do mês, os lançamentos e os gastos por categoria em gráficos de barras ou pizza. A seleção de uma categoria filtra a lista de lançamentos. O resumo também mostra o número e o motivo das linhas rejeitadas.
- **Comparar** — exibe o mês selecionado e os quatro anteriores em gráficos de colunas ou linhas. É possível alternar entre valor total e quantidade de lançamentos.

## Rodar localmente

Tenha Python 3 com suporte a `venv`, Node.js 24 e pnpm. Execute os comandos a partir da raiz do repositório.

### API

```bash
python3 -m venv .venv
.venv/bin/python -m pip install fastapi uvicorn python-multipart
.venv/bin/python -m uvicorn api:app --reload
```

A API roda em `http://127.0.0.1:8000`. A documentação interativa fica em [`/docs`](http://127.0.0.1:8000/docs).

### Interface

Com a API rodando, abra outro terminal na raiz do repositório e execute:

```bash
cd frontend
pnpm install
pnpm dev
```

Abra a URL que o Vite imprimir no terminal, geralmente [`http://localhost:5173`](http://localhost:5173). O Vite encaminha as consultas para a API local.

## Experimentar com o CSV de exemplo

1. Na aba **Resumo**, clique em **Baixar CSV de exemplo** e selecione o arquivo baixado.
2. Escolha **dezembro de 2026** e clique em **Analisar**. O resumo deve exibir **R$ 232,65** em três lançamentos. Selecione **Alimentação** no gráfico para ver apenas a compra no mercado.
3. Abra **Comparar**, mantenha dezembro de 2026 como referência e clique em **Comparar meses**. O gráfico deve mostrar agosto a dezembro de 2026. Experimente trocar o tipo de gráfico e a métrica.

## Formato do CSV

Salve o arquivo em UTF-8, use ponto e vírgula como separador e mantenha o cabeçalho `data;descricao;valor`. Escreva as datas como `AAAA-MM-DD` e os valores positivos com vírgula e duas casas decimais.

```csv
data;descricao;valor
2026-12-03;Mercado do bairro;143,25
2026-12-04;Farmácia;36,50
```

A categoria é definida pela descrição. Se ela contém `mercado`, ignorando maiúsculas e minúsculas, o lançamento entra em **Alimentação**. Os demais entram em **Sem categoria**.

## Testes e build

Na raiz do repositório, rode os testes da lógica de análise:

```bash
python3 test_gastos.py
```

Para gerar o build da interface, após instalar as dependências do frontend:

```bash
cd frontend
pnpm build
```
