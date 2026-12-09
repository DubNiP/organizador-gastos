import csv

from backend.main import categorizar

total = 0
acertos = 0
sem_categoria_corretos = 0
pendencias_classificaveis = 0

with open("avaliacao/amostra.csv", encoding="utf-8", newline="") as arquivo:
    amostra = csv.DictReader(arquivo, delimiter=";")

    for linha in amostra:
        descricao = linha["descricao"]
        esperada = linha["categoria_esperada"]
        prevista = categorizar(descricao)

        total += 1

        if prevista == esperada:
            acertos += 1

        if prevista == "Sem categoria":
            if esperada == "Sem categoria":
                sem_categoria_corretos += 1
            else:
                pendencias_classificaveis += 1


print(f"\nAcertos: {acertos}/{total}")
print(f"Corretamente sem categoria: {sem_categoria_corretos}")
print(f"Pendências classificáveis: {pendencias_classificaveis}")
