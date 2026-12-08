from fastapi import FastAPI, HTTPException, UploadFile
from main import analisar_gastos

app = FastAPI()

@app.post("/resumo")
def resumo_upload(arquivo: UploadFile, ano: int, mes: int):

    if mes < 1 or mes > 12:
        raise HTTPException(
            status_code=400,
            detail="Mês inválido, deve estar entre 1 e 12."
        )

    try:
        linhas = arquivo.file.read().decode("utf-8").splitlines()
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="Envie um CSV salvo em UTF-8."
        )


    if not linhas or linhas[0]!="data;descricao;valor":
        raise HTTPException(
            status_code=400,
            detail="Cabeçalho esperado: data;descricao;valor",
        )
        
    
    total, itens, erros, subtotais = analisar_gastos(linhas, ano, mes)
    return {"total_em_centavos": total, "lancamentos": itens, "totais_por_categoria": subtotais, "erros": erros}


@app.post("/comparar")
def comparar(
    arquivo: UploadFile,
    ano: int,
    mes: int,
    quantidade_meses: int = 5,
    ano_comparacao: int | None = None,
    mes_comparacao: int | None = None,
):
    if not 1 <= mes <= 12:
        raise HTTPException(status_code=400, detail="Mês inválido, deve estar entre 1 e 12.")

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

    try:
        linhas = arquivo.file.read().decode("utf-8").splitlines()
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Envie um CSV salvo em UTF-8.")

    if not linhas or linhas[0] != "data;descricao;valor":
        raise HTTPException(status_code=400, detail="Cabeçalho esperado: data;descricao;valor")

    meses = []
    for periodo in periodos:
        ano_periodo, mes_base_zero = divmod(periodo, 12)
        mes_periodo = mes_base_zero + 1
        total, itens, _, _ = analisar_gastos(linhas, ano_periodo, mes_periodo)
        meses.append({
            "ano": ano_periodo,
            "mes": mes_periodo,
            "total_em_centavos": total,
            "quantidade": len(itens),
        })

    return {"meses": meses}
