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

Na aba **Resumo**, clique em **Usar dados de exemplo**. O painel abre em **dezembro de 2026** e mostra um total de **R$ 232,65**. Para testar o upload manual, clique em **Baixar CSV de exemplo** e envie o arquivo baixado.

![Painel Resumo com os gastos de exemplo de dezembro de 2026](docs/painel-resumo.png)

Em **Comparar**, escolha **Meses consecutivos** para ver de 2 a 13 meses até o mês de referência. Para escolher dois meses específicos, use **Mês a mês** e preencha o campo **Mês para comparar**.

## Usar seu próprio CSV

Escolha o arquivo e clique em **Importar CSV**. Os gastos válidos e os avisos são gravados no `gastos.db`, que a API cria na primeira execução. Reenviar um arquivo com o mesmo conteúdo mantém os totais.

Para consultar os gastos já importados, selecione o mês e clique em **Consultar mês** no Resumo ou **Comparar meses** na aba Comparar. O botão **Usar dados de exemplo** abre uma consulta separada do histórico.

Salve o arquivo em UTF-8 com este formato:

```csv
data;descricao;valor
2026-12-03;Mercado do bairro;143,25
```
