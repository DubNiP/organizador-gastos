from contextlib import asynccontextmanager
from hashlib import sha256

from fastapi import FastAPI, HTTPException, UploadFile, Body
from pydantic import BaseModel, Field

from .banco import aplicar_categorias, consultar_gastos_mes, consultar_totais_mensais, inicializar_banco, salvar_importacao
from .main import TERMOS_POR_CATEGORIA, analisar_gastos, somar_gastos, validar_lancamentos

CATEGORIAS_VALIDAS = {*TERMOS_POR_CATEGORIA, "Sem categoria"}


@asynccontextmanager
async def lifespan(app):
    inicializar_banco()
    yield


app = FastAPI(lifespan=lifespan)


def ler_linhas_csv(conteudo):
    try:
        linhas = conteudo.decode("utf-8").splitlines()
    except UnicodeDecodeError as erro:
        raise HTTPException(status_code=400, detail="Envie um CSV salvo em UTF-8.") from erro

    if not linhas or linhas[0] != "data;descricao;valor":
        raise HTTPException(status_code=400, detail="Cabeçalho esperado: data;descricao;valor")
    return linhas


def validar_mes(mes):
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
    validar_mes(mes)
    gastos = consultar_gastos_mes(ano, mes)
    total, subtotais = somar_gastos(gastos)
    return dados_resumo(total, gastos, [], subtotais)


@app.post("/resumo")
def resumo_upload(arquivo: UploadFile, ano: int, mes: int):
    validar_mes(mes)
    linhas = ler_linhas_csv(arquivo.file.read())
    return dados_resumo(*analisar_gastos(linhas, ano, mes))


def periodos_comparacao(ano, mes, quantidade_meses, ano_comparacao, mes_comparacao):
    validar_mes(mes)

    if not 2 <= quantidade_meses <= 13:
        raise HTTPException(status_code=400, detail="Escolha entre 2 e 13 meses.")

    referencia = ano * 12 + mes - 1
    if ano_comparacao is None and mes_comparacao is None:
        periodos = range(referencia - quantidade_meses + 1, referencia + 1)
    else:
        if ano_comparacao is None or mes_comparacao is None or not 1 <= mes_comparacao <= 12:
            raise HTTPException(status_code=400, detail="Escolha um mês de comparação válido.")
        outro_mes = ano_comparacao * 12 + mes_comparacao - 1
        if outro_mes == referencia:
            raise HTTPException(status_code=400, detail="Escolha dois meses diferentes.")
        periodos = sorted((referencia, outro_mes))
    return [divmod(periodo, 12) for periodo in periodos]


@app.get("/comparar")
def comparar_historico(
    ano: int,
    mes: int,
    quantidade_meses: int = 5,
    ano_comparacao: int | None = None,
    mes_comparacao: int | None = None,
):
    periodos = periodos_comparacao(ano, mes, quantidade_meses, ano_comparacao, mes_comparacao)
    chaves = [f"{ano_p:04d}-{mes_p + 1:02d}" for ano_p, mes_p in periodos]
    totais = consultar_totais_mensais(chaves)
    meses = []
    for (ano_p, mes_p), chave in zip(periodos, chaves):
        total, quantidade = totais.get(chave, (0, 0))
        meses.append({"ano": ano_p, "mes": mes_p + 1, "total_em_centavos": total, "quantidade": quantidade})
    return {"meses": meses}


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
    meses = []
    for ano_p, mes_p in periodos:
        chave = f"{ano_p:04d}-{mes_p + 1:02d}-"
        itens = [gasto for gasto in gastos if gasto["data"].startswith(chave)]
        total = sum(gasto["valor_em_centavos"] for gasto in itens)
        meses.append({"ano": ano_p, "mes": mes_p + 1, "total_em_centavos": total, "quantidade": len(itens)})
    return {"meses": meses}


@app.post("/importacoes")
def importar_csv(arquivo: UploadFile):
    conteudo = arquivo.file.read()
    gastos, avisos = validar_lancamentos(ler_linhas_csv(conteudo))
    importado = salvar_importacao(
        arquivo.filename or "gastos.csv",
        sha256(conteudo).hexdigest(),
        gastos,
        avisos,
    )
    return {"importado": importado, "erros": avisos}



@app.post("/sugestoes-categoria")
def sugerir_categorias_do_mes(ano: int, mes: int):
    validar_mes(mes)

    gastos = consultar_gastos_mes(ano, mes)
    entradas = [
        {"id": gasto["id"], "descricao": gasto["descricao"]}
        for gasto in gastos
        if gasto["categoria"] == "Sem categoria"
    ]

    if not entradas:
        return {"sugestoes": []}

    from .classificacao_ia import sugerir_categorias

    try:
        por_id = sugerir_categorias(entradas)
    except Exception as erro:
        codigo = getattr(erro, "status_code", None) or getattr(erro, "code", None)
        mensagens = {
            429: "O limite de uso da IA foi atingido. Tente novamente mais tarde.",
            503: "A IA está temporariamente indisponível. Tente novamente mais tarde.",
        }
        if codigo not in mensagens:
            raise
        raise HTTPException(status_code=codigo, detail=mensagens[codigo]) from erro

    return {
        "sugestoes": [
            {"id": id_gasto, "categoria": categoria}
            for id_gasto, categoria in por_id.items()
            if categoria != "Sem categoria"
        ]
    }


class AlteracaoCategoria(BaseModel):
    id: int = Field(strict=True, gt=0)
    categoria: str


@app.patch("/categorias")
def atualizar_categorias(alteracoes: list[AlteracaoCategoria]):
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
def editar_categoria(gasto_id: int, categoria: str = Body(embed=True)):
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
