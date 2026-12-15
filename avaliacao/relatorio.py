"""Relatório local baseado apenas nas categorias esperadas e sugeridas."""

from html import escape
from pathlib import Path
from string import Template

from .metricas import calcular_metricas, matriz_de_confusao, percentual


def tabela_metricas(taxas):
    linhas = []
    for nome, (quantidade, total) in taxas.items():
        texto = percentual(quantidade, total)
        fracao = f"{quantidade} de {total}" if total else "-"
        barra = ""
        if total:
            barra = f'<span class="trilho" aria-hidden="true"><i style="width:{quantidade / total:.3%}"></i></span>'
        linhas.append(
            f'<tr><th scope="row">{escape(nome)}</th><td>{fracao}</td>'
            f'<td>{texto}</td><td class="barra">{barra}</td></tr>'
        )
    return "\n".join(linhas)


def tabela_confusao(matriz):
    cabecalho = "".join(f'<th scope="col">{escape(nome)}</th>' for nome in matriz)
    linhas = []
    for esperada, respostas in matriz.items():
        celulas = []
        for sugerida, quantidade in respostas.items():
            classe = "acerto" if esperada == sugerida else "divergencia" if quantidade else "zero"
            celulas.append(f'<td class="{classe}">{quantidade}</td>')
        linhas.append(f'<tr><th scope="row">{escape(esperada)}</th>{"".join(celulas)}</tr>')
    return cabecalho, "\n".join(linhas)


def montar_relatorio(pares, tamanho_amostra):
    taxas, _ = calcular_metricas(pares)
    acertos, total = taxas["Acertos com a IA"]
    cabecalho, linhas = tabela_confusao(matriz_de_confusao(pares))
    modelo = Template(Path(__file__).with_name("relatorio.html").read_text(encoding="utf-8"))
    return modelo.substitute(
        situacao="completa" if total == tamanho_amostra else "parcial",
        total=total,
        tamanho=tamanho_amostra,
        acertos=acertos,
        taxa=percentual(acertos, total),
        metricas=tabela_metricas(taxas),
        cabecalho=cabecalho,
        matriz=linhas,
    )
