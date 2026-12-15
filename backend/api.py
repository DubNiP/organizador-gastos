from contextlib import asynccontextmanager
from hashlib import sha256
from typing import Annotated

from fastapi import Body, FastAPI, HTTPException, Path, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from .banco import (
    aplicar_categorias,
    consultar_categorias_mensais,
    consultar_comprovante,
    consultar_gastos_mes,
    consultar_importacao,
    definir_arquivamento,
    inicializar_banco,
    listar_importacoes,
    salvar_importacao,
)
from .classificacao_ia import ConfiguracaoIAError, sugerir_categorias
from .main import MAX_CENTAVOS, TERMOS_POR_CATEGORIA, analisar_gastos, somar_gastos, validar_lancamentos

CATEGORIAS_VALIDAS = {*TERMOS_POR_CATEGORIA, "Sem categoria"}
MAX_ID_SQLITE = 2**63 - 1
IdRegistro = Annotated[int, Path(gt=0, le=MAX_ID_SQLITE)]


@asynccontextmanager
async def lifespan(app):
    inicializar_banco()
    yield


app = FastAPI(lifespan=lifespan)


def ler_linhas_csv(conteudo):
    try:
        linhas = conteudo.decode("utf-8-sig").splitlines()
    except UnicodeDecodeError as erro:
        raise HTTPException(status_code=400, detail="Envie um CSV salvo em UTF-8.") from erro

    if not linhas or linhas[0] != "data;descricao;valor":
        raise HTTPException(status_code=400, detail="Cabeçalho esperado: data;descricao;valor")
    return linhas


def validar_mes(ano, mes):
    if not 1 <= ano <= 9999:
        raise HTTPException(status_code=400, detail="Escolha um ano entre 1 e 9999.")
    if not 1 <= mes <= 12:
        raise HTTPException(status_code=400, detail="Mês inválido, deve estar entre 1 e 12.")


def dados_resumo(total, itens, avisos, subtotais):
    return {
        "total_em_centavos": total,
        "lancamentos": itens,
        "totais_por_categoria": subtotais,
        "erros": avisos,
    }


@app.get("/resumo")
def resumo_historico(ano: int, mes: int):
    validar_mes(ano, mes)
    gastos = consultar_gastos_mes(ano, mes)
    total, subtotais = somar_gastos(gastos)
    return dados_resumo(total, gastos, [], subtotais)


@app.post("/resumo")
def resumo_upload(arquivo: UploadFile, ano: int, mes: int):
    validar_mes(ano, mes)
    linhas = ler_linhas_csv(arquivo.file.read())
    return dados_resumo(*analisar_gastos(linhas, ano, mes))


def periodos_comparacao(ano, mes, quantidade_meses, ano_comparacao, mes_comparacao):
    validar_mes(ano, mes)

    if not 2 <= quantidade_meses <= 13:
        raise HTTPException(status_code=400, detail="Escolha entre 2 e 13 meses.")

    referencia = ano * 12 + mes - 1
    if ano_comparacao is None and mes_comparacao is None:
        periodos = range(referencia - quantidade_meses + 1, referencia + 1)
        if periodos.start < 12:
            raise HTTPException(status_code=400, detail="O intervalo começa antes do ano 1.")
    else:
        if ano_comparacao is None or mes_comparacao is None:
            raise HTTPException(status_code=400, detail="Escolha um mês de comparação válido.")
        validar_mes(ano_comparacao, mes_comparacao)
        outro_mes = ano_comparacao * 12 + mes_comparacao - 1
        if outro_mes == referencia:
            raise HTTPException(status_code=400, detail="Escolha dois meses diferentes.")
        periodos = sorted((referencia, outro_mes))
    return [f"{periodo // 12:04d}-{periodo % 12 + 1:02d}" for periodo in periodos]


def montar_comparacao(periodos, linhas):
    meses = {}
    for periodo in periodos:
        ano, mes = periodo.split("-")
        meses[periodo] = {
            "ano": int(ano),
            "mes": int(mes),
            "total_em_centavos": 0,
            "quantidade": 0,
            "por_categoria": {},
        }

    for linha in linhas:
        mes = meses.get(linha["mes"])
        if mes is None:
            continue
        categoria = mes["por_categoria"].setdefault(
            linha["categoria"], {"total_em_centavos": 0, "quantidade": 0}
        )
        for metrica in ("total_em_centavos", "quantidade"):
            mes[metrica] += linha[metrica]
            categoria[metrica] += linha[metrica]
    return {"meses": list(meses.values())}


@app.get("/comparar")
def comparar_historico(
    ano: int,
    mes: int,
    quantidade_meses: int = 5,
    ano_comparacao: int | None = None,
    mes_comparacao: int | None = None,
):
    periodos = periodos_comparacao(ano, mes, quantidade_meses, ano_comparacao, mes_comparacao)
    return montar_comparacao(periodos, consultar_categorias_mensais(periodos))


@app.post("/comparar")
def comparar(
    arquivo: UploadFile,
    ano: int,
    mes: int,
    quantidade_meses: int = 5,
    ano_comparacao: int | None = None,
    mes_comparacao: int | None = None,
):
    periodos = periodos_comparacao(ano, mes, quantidade_meses, ano_comparacao, mes_comparacao)
    linhas = ler_linhas_csv(arquivo.file.read())
    gastos, _ = validar_lancamentos(linhas)
    movimentos = (
        {
            "mes": gasto["data"][:7],
            "categoria": gasto["categoria"],
            "total_em_centavos": gasto["valor_em_centavos"],
            "quantidade": 1,
        }
        for gasto in gastos
    )
    return montar_comparacao(periodos, movimentos)


@app.post("/importacoes")
def importar_csv(arquivo: UploadFile):
    conteudo = arquivo.file.read()
    hash_arquivo = sha256(conteudo).hexdigest()
    origem = consultar_comprovante(hash_arquivo)
    if origem is not None:
        return {**origem, "importado": False}

    gastos, avisos = validar_lancamentos(ler_linhas_csv(conteudo))
    if not gastos:
        return JSONResponse(
            status_code=422,
            content={"detail": "O CSV não contém lançamentos válidos. Confira o arquivo.", "erros": avisos},
        )
    if sum(gasto["valor_em_centavos"] for gasto in gastos) > MAX_CENTAVOS:
        raise HTTPException(status_code=422, detail="O total do arquivo é muito alto para exibir com precisão.")

    # O índice único também protege contra dois envios simultâneos do mesmo conteúdo.
    importado = salvar_importacao(arquivo.filename or "gastos.csv", hash_arquivo, gastos, avisos)
    return {**consultar_comprovante(hash_arquivo), "importado": importado}


@app.get("/importacoes")
def historico_importacoes():
    return {"importacoes": listar_importacoes()}


@app.get("/importacoes/{importacao_id}")
def detalhes_importacao(importacao_id: IdRegistro):
    dados = consultar_importacao(importacao_id)
    if dados is None:
        raise HTTPException(status_code=404, detail="Importação não encontrada.")
    return dados


@app.patch("/importacoes/{importacao_id}")
def alterar_importacao(importacao_id: IdRegistro, arquivada: bool = Body(embed=True, strict=True)):
    if not definir_arquivamento(importacao_id, arquivada):
        raise HTTPException(status_code=404, detail="Importação não encontrada.")
    return {"id": importacao_id, "arquivada": arquivada}


@app.post("/sugestoes-categoria")
def sugerir_categorias_do_mes(ano: int, mes: int):
    validar_mes(ano, mes)

    pendentes = [
        gasto for gasto in consultar_gastos_mes(ano, mes)
        if gasto["categoria"] == "Sem categoria"
    ]
    if not pendentes:
        return {"sugestoes": []}

    # O modelo só usa a descrição. Os IDs desta chamada são locais ao lote.
    descricoes = dict.fromkeys(gasto["descricao"] for gasto in pendentes)
    entradas = [{"id": numero, "descricao": texto} for numero, texto in enumerate(descricoes, start=1)]
    try:
        por_id = sugerir_categorias(entradas)
    except ConfiguracaoIAError as erro:
        raise HTTPException(status_code=503, detail=str(erro)) from erro
    except ValueError as erro:
        raise HTTPException(status_code=502, detail="A IA devolveu sugestões inválidas. Tente novamente.") from erro
    except Exception as erro:
        codigo = getattr(erro, "status_code", None) or getattr(erro, "code", None)
        if codigo in (400, 401, 403):
            raise HTTPException(status_code=502, detail="O Gemini recusou a consulta. Confira a chave e o acesso ao modelo.") from erro
        mensagens = {
            429: "O limite de uso da IA foi atingido. Tente novamente mais tarde.",
            503: "A IA está temporariamente indisponível. Tente novamente mais tarde.",
            504: "A consulta à IA demorou demais. Tente novamente.",
        }
        if codigo in mensagens:
            raise HTTPException(status_code=codigo, detail=mensagens[codigo]) from erro
        raise HTTPException(status_code=502, detail="Não foi possível consultar o Gemini. Tente novamente.") from erro

    por_descricao = {item["descricao"]: por_id[item["id"]] for item in entradas}
    return {
        "sugestoes": [
            {"id": gasto["id"], "categoria": por_descricao[gasto["descricao"]]}
            for gasto in pendentes
            if por_descricao[gasto["descricao"]] != "Sem categoria"
        ]
    }


class AlteracaoCategoria(BaseModel):
    id: int = Field(strict=True, gt=0, le=MAX_ID_SQLITE)
    categoria: str


@app.patch("/categorias")
def atualizar_categorias(alteracoes: list[AlteracaoCategoria] = Body(min_length=1)):
    ids = {item.id for item in alteracoes}
    if len(ids) != len(alteracoes):
        raise HTTPException(status_code=422, detail="Há IDs repetidos na lista.")

    for item in alteracoes:
        if item.categoria not in CATEGORIAS_VALIDAS:
            raise HTTPException(status_code=422, detail="Categoria inválida.")

    try:
        quantidade = aplicar_categorias([item.model_dump() for item in alteracoes])
    except ValueError as erro:
        raise HTTPException(status_code=409, detail=str(erro)) from erro

    return {"atualizados": quantidade}


@app.patch("/gastos/{gasto_id}/categoria")
def editar_categoria(gasto_id: IdRegistro, categoria: str = Body(embed=True)):
    if categoria not in CATEGORIAS_VALIDAS:
        raise HTTPException(status_code=422, detail="Categoria inválida.")

    try:
        quantidade = aplicar_categorias(
            [{"id": gasto_id, "categoria": categoria}],
            sem_categoria=False,
        )
    except ValueError as erro:
        raise HTTPException(status_code=404, detail="Gasto não encontrado.") from erro

    return {"atualizados": quantidade}
