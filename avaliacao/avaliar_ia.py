import csv

from backend.classificacao_ia import chamar_ia, sugerir_categoria
from backend.main import categorizar

with open("avaliacao/amostra.csv", encoding="utf-8", newline="") as arquivo:
    amostra = csv.DictReader(arquivo, delimiter=";")

    for linha in amostra:
        descricao = linha["descricao"]
        esperada = linha["categoria_esperada"]

        if categorizar(descricao) != "Sem categoria":
            continue
        
        print(f"Consultando: {descricao}", flush=True)

        sugerida = sugerir_categoria(descricao, chamar_ia)
        resultado = "acertou" if sugerida == esperada else "errou"
        print(f"{descricao} | esperada: {esperada} | IA: {sugerida} | {resultado}")
