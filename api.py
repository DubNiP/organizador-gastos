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

