# Organizador de gastos pessoais

Importe gastos de arquivos CSV, consulte o histórico por mês e compare despesas por valor ou quantidade. A interface usa React, a API usa FastAPI e o histórico fica no SQLite.

## Como rodar

Você precisa de Python 3 com `venv`, Node.js 24 e pnpm.

**Terminal 1 — API**

```bash
git clone https://github.com/DubNiP/organizador-gastos.git
cd organizador-gastos
python3 -m venv .venv
.venv/bin/python -m pip install fastapi uvicorn python-multipart
.venv/bin/python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000
```

Se você já clonou o projeto, entre na pasta `organizador-gastos` e comece pelo comando `python3 -m venv .venv`. Deixe a API rodando.

**Terminal 2 — interface**

Na raiz do projeto, rode:

```bash
cd frontend
pnpm install
pnpm dev
```

Abra [http://localhost:5173](http://localhost:5173) ou o endereço que aparecer no terminal.

## Testar com o CSV de exemplo

Na aba **Resumo**, clique em **Usar dados de exemplo**. O painel abre em **dezembro de 2026** e mostra **R$ 232,65** em três lançamentos. O exemplo tem uma consulta separada do histórico.

![Painel Resumo com os gastos de exemplo de dezembro de 2026](docs/painel-resumo.png)

Em **Comparar**, escolha de **2 a 13 meses consecutivos** ou use **Mês a mês** para selecionar dois meses específicos. O gráfico pode mostrar valor gasto ou quantidade de compras.

## Usar seu próprio CSV

Salve o arquivo em UTF-8 com este formato:

```csv
data;descricao;valor
2026-12-03;Mercado do bairro;143,25
```

Escolha o arquivo e clique em **Importar CSV**. A API cria o `gastos.db` na primeira execução e registra os gastos válidos e os avisos. Reenviar um arquivo com o mesmo conteúdo mantém os totais. Para consultar o histórico, escolha o mês e clique em **Consultar mês** ou **Comparar meses**.

## Sugestões de categoria com IA

No Resumo, clique em **Sugerir categorias** quando houver gastos em **Sem categoria**. Revise a lista, troque ou descarte sugestões e clique em **Aplicar sugestões** para salvar. Para corrigir uma categoria já salva, use **Editar categoria** na tabela de lançamentos.

Para habilitar as sugestões, instale o SDK e configure sua própria chave no terminal da API, antes de iniciar o Uvicorn:

```bash
.venv/bin/python -m pip install google-genai
read -rsp "Chave do Gemini: " GEMINI_API_KEY
export GEMINI_API_KEY
```

## Avaliação das sugestões

Avaliei **120 descrições fictícias** que as regras do app deixaram em **Sem categoria**. O Gemini acertou **119 de 120 casos (99,2%)**. Classificou corretamente os **96 casos com pistas suficientes** e manteve **23 de 24 descrições vagas** em **Sem categoria**.

Para reproduzir a avaliação, use o terminal com a chave configurada e indique um caminho novo para o CSV de resultados:

```bash
.venv/bin/python -m avaliacao.avaliar_lote avaliacao/teste_ampliado.csv \
  --tamanho-lote 10 \
  --saida /tmp/organizador-avaliacao.csv
```

## Testes

Para rodar a versão de terminal com o CSV em `exemplos/gastos.csv`, use `python3 -m backend.main` na raiz do projeto.

Na raiz do projeto, rode `python3 -m tests.test_gastos` para conferir as regras de validação e categorização.
