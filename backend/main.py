import re
import unicodedata
from datetime import date
from pathlib import Path


TERMOS_POR_CATEGORIA = {
    "Alimentação": (
        "mercado", "supermercado", "hortifruti", "atacarejo", "padaria", "restaurante",
        "lanchonete", "cafe", "cafe da manha", "almoco", "jantar", "ifood",
    ),
    "Transporte": (
        "transporte", "uber", "onibus", "metro", "estacionamento", "pedagio",
        "combustivel", "gasolina", "posto de gasolina", "passagem de onibus",
    ),
    "Moradia e contas": (
        "aluguel", "condominio", "luz", "energia", "agua", "internet",
        "conta de luz", "conta de agua", "botijao de gas",
    ),
    "Saúde": (
        "farmacia", "drogaria", "medicamento", "consulta", "hospital",
        "dentista", "exame", "consulta medica", "plano de saude",
    ),
    "Educação": (
        "escola", "faculdade", "curso", "livraria", "livro", "papelaria",
        "mensalidade escolar", "material escolar",
    ),
    "Lazer": (
        "cinema", "teatro", "show", "streaming", "netflix", "spotify",
        "jogo", "parque", "ingresso de cinema",
    ),
}


def categorizar(descricao):
    normalizada = unicodedata.normalize("NFKD", descricao.casefold())
    sem_acentos = "".join(caractere for caractere in normalizada if not unicodedata.combining(caractere))
    palavras = re.findall(r"[^\W_]+", sem_acentos)
    termos = set(palavras)
    for tamanho in (2, 3):
        termos.update(" ".join(palavras[i:i + tamanho]) for i in range(len(palavras) - tamanho + 1))

    pontuacoes = {
        categoria: sum(len(termo.split()) ** 2 for termo in termos.intersection(regras))
        for categoria, regras in TERMOS_POR_CATEGORIA.items()
    }
    melhor_pontuacao = max(pontuacoes.values())
    candidatas = [categoria for categoria, pontos in pontuacoes.items() if pontos == melhor_pontuacao]
    return candidatas[0] if melhor_pontuacao and len(candidatas) == 1 else "Sem categoria"


def erro(erros,n,m):
    erros.append({
        "Linha": n,
        "motivo": m
    })


def validar_lancamentos(lancamento):

    gastos_validos = []
    erros = []

    for n,linha in enumerate(lancamento[1:],start=2):

        if len(linha.split(";"))!=3:
            erro(erros,n,"Esperava 3 colunas")
            continue
        
        data,descricao,valor_texto = linha.split(";")

        if not descricao.strip():
            erro(erros,n,"Descrição não pode estar vazia")
            continue
       
        try:
            data_convertida = date.fromisoformat(data)
            if data_convertida.isoformat() != data:
                raise ValueError("Use o formato AAAA-MM-DD")
        except ValueError:
            erro(erros,n,"data inválida")
            continue

        valor = valor_texto.split(",")

        if len(valor)!=2 or len(valor[1])!=2:
            erro(erros,n,"formato de centavos inválido")
            continue

        if not valor[0].isdecimal() or not valor[1].isdecimal():
            erro(erros,n,"formato não é numérico")
            continue

        custo = int(valor[0])*100+int(valor[1])
        if custo==0:
            erro(erros,n,"zero não pode")
            continue



        gastos_validos.append({
            "data": data,
            "descricao": descricao,
            "categoria": categorizar(descricao),
            "valor_em_centavos": custo,
        })
    return gastos_validos, erros


def analisar_gastos(lancamento, ano, mes):
    gastos_validos, erros = validar_lancamentos(lancamento)
    periodo = f"{ano:04d}-{mes:02d}-"
    lancamentos_do_mes = [gasto for gasto in gastos_validos if gasto["data"].startswith(periodo)]
    total, totais_por_categoria = somar_gastos(lancamentos_do_mes)
    return total, lancamentos_do_mes, erros, totais_por_categoria


def somar_gastos(gastos):
    total = 0
    totais_por_categoria = {}
    for gasto in gastos:
        valor = gasto["valor_em_centavos"]
        categoria = gasto["categoria"]
        total += valor
        totais_por_categoria[categoria] = totais_por_categoria.get(categoria, 0) + valor
    return total, totais_por_categoria


if __name__ == "__main__":
    arquivo = Path(__file__).resolve().parents[1] / "exemplos" / "gastos.csv"
    linhas = arquivo.read_text(encoding="utf-8").splitlines()

    for mes, nome_mes in [(12, "dezembro"), (11, "novembro")]:
        total, itens, erros, subtotais = analisar_gastos(linhas, 2026, mes)

        if mes == 12:
            for aviso in erros:
                print(f"Erro na linha {aviso['Linha']}: {aviso['motivo']}")

        for item in itens:
            print(
                f"Categoria: {item['categoria']} - data: {item['data']} "
                f"- descricao {item['descricao']} - custou {item['valor_em_centavos']} centavos"
            )

        print(f"Total do mês de {nome_mes}: {total} centavos")
        for categoria, subtotal in subtotais.items():
            print(f"  {categoria}: {subtotal} centavos")
