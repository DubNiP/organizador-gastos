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
def comparar(arquivo: UploadFile, ano: int, mes: int):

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
        
    meses = []
    for m in (-4,-3,-2,-1,0):
        indice = ano * 12 + (mes - 1) + m
        ano_periodo, mes_base_zero = divmod(indice, 12)
        mes_periodo = mes_base_zero + 1
        total, itens, erros, subtotais = analisar_gastos(linhas, ano_periodo, mes_periodo)

        meses.append({
            "ano": ano_periodo,
            "mes": mes_periodo,
            "total_em_centavos": total,
            "quantidade": len(itens),
        })

    return {"meses": meses}

    

