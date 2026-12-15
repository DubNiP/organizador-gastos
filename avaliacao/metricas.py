"""Métricas sobre os lançamentos que as regras deixaram sem categoria."""

from collections import Counter


SEM_CATEGORIA = "Sem categoria"


def calcular_metricas(pares):
    esperadas = Counter(esperada for esperada, _ in pares)
    sugeridas = Counter(sugerida for _, sugerida in pares)
    acertos = Counter(esperada for esperada, sugerida in pares if esperada == sugerida)

    total = len(pares)
    classificaveis = total - esperadas[SEM_CATEGORIA]
    sugestoes = total - sugeridas[SEM_CATEGORIA]
    acertos_com_categoria = sum(acertos.values()) - acertos[SEM_CATEGORIA]

    taxas = {
        "Acertos das regras nas pendências": (esperadas[SEM_CATEGORIA], total),
        "Acertos com a IA": (sum(acertos.values()), total),
        "Acertos nos casos classificáveis": (acertos_com_categoria, classificaveis),
        "Casos vagos mantidos sem categoria": (acertos[SEM_CATEGORIA], esperadas[SEM_CATEGORIA]),
        "Precisão das sugestões": (acertos_com_categoria, sugestoes),
        "Cobertura das sugestões": (sugestoes, total),
    }
    por_categoria = {
        nome: (esperadas[nome], sugeridas[nome], acertos[nome])
        for nome in sorted(esperadas.keys() | sugeridas.keys())
    }
    return taxas, por_categoria


def matriz_de_confusao(pares):
    """Linhas são os rótulos esperados e colunas são as respostas do modelo."""
    contagens = Counter(pares)
    categorias = {categoria for par in pares for categoria in par}
    nomes = sorted(categorias, key=lambda nome: (nome == SEM_CATEGORIA, nome))
    return {
        esperada: {sugerida: contagens[esperada, sugerida] for sugerida in nomes}
        for esperada in nomes
    }


def percentual(acertos, total):
    if not total:
        return "sem casos"
    return f"{acertos / total:.1%}".replace(".", ",")


def formatar_taxa(acertos, total):
    if not total:
        return "sem casos"
    return f"{acertos}/{total} ({percentual(acertos, total)})"


def exibir_relatorio(pares, tamanho_amostra):
    situacao = "completa" if len(pares) == tamanho_amostra else "parcial"
    print(f"\nAvaliação {situacao} · {len(pares)} de {tamanho_amostra} pendências")
    taxas, por_categoria = calcular_metricas(pares)
    for nome, (numerador, denominador) in taxas.items():
        print(f"{nome:<38} {formatar_taxa(numerador, denominador)}")

    print(f"\n{'Categoria':<20} {'Esperadas':>10} {'Respostas':>10} {'Acertos':>9}")
    for categoria, (esperadas, respostas, acertos) in por_categoria.items():
        print(f"{categoria:<20} {esperadas:>10} {respostas:>10} {acertos:>9}")
