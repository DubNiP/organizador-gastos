from datetime import date

def erro(erros,n,m):
    erros.append({
        "Linha": n,
        "motivo": m
    })


def analisar_gastos(lancamento,ano,mes):

    total=0
    lancamentos_do_mes = []
    erros = []
    totais_por_categoria = {}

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

        categoria = "Sem categoria"
        if "mercado" in descricao.lower():
            categoria = "Alimentação"
    

        if data_convertida.year == ano and data_convertida.month == mes:
            total += custo
            totais_por_categoria[categoria] = totais_por_categoria.get(categoria, 0)+custo
            lancamentos_do_mes.append({
                "data": data,
                "descricao": descricao,
                "categoria": categoria,
                "valor_em_centavos": custo
            })



    return total, lancamentos_do_mes, erros, totais_por_categoria



if __name__ == "__main__":
    with open("gastos.csv", "r", encoding="utf-8") as g:
        linhas = g.read().splitlines()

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
