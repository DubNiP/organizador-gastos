# Organizador de gastos pessoais

## Como rodar

Você precisa de Python 3 com `venv`, Node.js 24 e pnpm.

**Terminal 1 — API**

```bash
git clone https://github.com/DubNiP/organizador-gastos.git
cd organizador-gastos
python3 -m venv .venv
.venv/bin/python -m pip install fastapi uvicorn python-multipart
.venv/bin/python -m uvicorn api:app --host 127.0.0.1 --port 8000
```

Se você já clonou o projeto, comece na pasta `organizador-gastos` pelo comando `python3 -m venv .venv`. Deixe a API rodando.

**Terminal 2 — interface**

Abra outro terminal na pasta `organizador-gastos` e rode:

```bash
cd frontend
pnpm install
pnpm dev
```

Abra [http://localhost:5173](http://localhost:5173) ou use o endereço que aparecer no terminal.

## Testar com o CSV de exemplo

Na aba **Resumo**, clique em **Baixar CSV de exemplo**. Selecione o arquivo baixado, escolha **dezembro de 2026** e clique em **Analisar**. O total deve ser **R$ 232,65**.

Para ver os cinco meses do exemplo, abra **Comparar**, mantenha dezembro de 2026 e clique em **Comparar meses**.

## Usar seu próprio CSV

Salve o arquivo em UTF-8 com este formato:

```csv
data;descricao;valor
2026-12-03;Mercado do bairro;143,25
```
