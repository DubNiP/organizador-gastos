# Organizador de gastos pessoais

Importe gastos de arquivos CSV, consulte o histórico por mês e compare despesas por valor ou quantidade. A interface usa React, a API usa FastAPI e o histórico fica no SQLite.

## Como rodar

Você precisa de Python 3.11 ou superior com `venv`, Node.js 24 e pnpm.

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

Abra outro terminal na raiz do projeto.

```bash
cd frontend
pnpm install
pnpm dev
```

Abra [http://localhost:5173](http://localhost:5173) ou o endereço que aparecer no terminal.

## Testar com o CSV de exemplo

Na aba **Resumo**, clique em **Usar dados de exemplo**. O painel abre em **dezembro de 2026** e mostra **R$ 232,65** em três lançamentos. O exemplo tem uma consulta separada do histórico.

![Painel Resumo com os gastos de exemplo de dezembro de 2026](docs/painel-resumo.png)

Em **Comparar**, escolha de **2 a 13 meses consecutivos** ou use **Mês a mês** para selecionar dois meses específicos. Alterne entre valores e quantidades. A tabela mostra as mudanças por categoria entre o primeiro mês e o de referência.

## Usar seu próprio CSV

Salve em UTF-8, com um lançamento por linha.

```csv
data;descricao;valor
2026-12-03;Mercado do bairro;143,25
```

Escolha o arquivo e clique em **Importar CSV**. A API cria o `gastos.db` na primeira execução e registra os gastos válidos e os avisos. Reenviar um arquivo com o mesmo conteúdo mantém os totais. Para consultar o histórico, escolha o mês e clique em **Consultar mês** ou **Comparar meses**.

Em **Importações**, abra o arquivo para conferir os lançamentos e as linhas rejeitadas. Se importou o CSV errado, clique em **Arquivar**. Os gastos saem dos totais de todos os meses. Em **Arquivados**, use **Restaurar** para recuperá-los com as categorias salvas.

## Sugestões de categoria com IA

O app funciona sem chave. Ao pedir sugestões, o Gemini recebe as descrições pendentes e identificadores temporários. No Resumo, clique em **Sugerir categorias** quando houver gastos em **Sem categoria**. Revise a lista, troque ou descarte sugestões e clique em **Aplicar sugestões** para salvar. Para corrigir uma categoria já salva, use **Editar categoria** na tabela de lançamentos.

Para habilitar as sugestões, instale o SDK e configure sua própria chave no terminal da API, antes de iniciar o Uvicorn.

```bash
.venv/bin/python -m pip install google-genai
read -rsp "Chave do Gemini: " GEMINI_API_KEY
export GEMINI_API_KEY
echo
```

## Avaliação das sugestões

Avaliei **120 descrições fictícias** que as regras do app deixaram em **Sem categoria**. O Gemini acertou **119 de 120 casos (99,2%)**. Classificou corretamente os **96 casos com pistas suficientes** e manteve **23 de 24 descrições vagas** em **Sem categoria**.

Para fazer uma nova avaliação, use o terminal com a chave configurada e escolha um arquivo de saída novo.

```bash
.venv/bin/python -m avaliacao.avaliar_lote avaliacao/teste_ampliado.csv \
  --tamanho-lote 10 \
  --saida /tmp/organizador-avaliacao.csv
```

Para gerar um relatório no navegador com o CSV salvo, rode o comando abaixo. Essa etapa funciona sem chave.

```bash
python3 -m avaliacao.avaliar_lote avaliacao/teste_ampliado.csv \
  --analisar /tmp/organizador-avaliacao.csv \
  --relatorio /tmp/organizador-avaliacao.html
```

Abra o arquivo HTML no navegador para conferir os resultados por categoria.

## Testes

Na raiz do projeto, com a API instalada, rode os testes em bancos temporários.

```bash
.venv/bin/python -m pip install httpx2
.venv/bin/python -m unittest discover -s tests -v
```

Para testar apenas a análise do CSV de `exemplos/gastos.csv` no terminal, use `python3 -m backend.main`.
