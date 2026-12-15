import argparse
import csv
import sys
from contextlib import nullcontext
from pathlib import Path
from time import perf_counter

from backend.classificacao_ia import ConfiguracaoIAError, sugerir_categorias, validar_resposta
from backend.main import categorizar

from .metricas import exibir_relatorio
from .relatorio import montar_relatorio

CAMPOS_RESULTADO = ("id", "descricao", "categoria_esperada", "categoria_sugerida")


def ler_pendencias(caminho):
    pendencias = []
    with caminho.open(encoding="utf-8-sig", newline="") as arquivo:
        leitor = csv.DictReader(arquivo, delimiter=";", strict=True)
        if not {"descricao", "categoria_esperada"}.issubset(leitor.fieldnames or []):
            raise ValueError("A amostra precisa das colunas descricao e categoria_esperada.")
        for linha in leitor:
            if None in linha or not (linha["descricao"] or "").strip():
                raise ValueError(f"Confira as colunas e a descrição da linha {leitor.line_num}.")
            linha["categoria_esperada"] = validar_resposta(linha["categoria_esperada"])
            if categorizar(linha["descricao"]) == "Sem categoria":
                pendencias.append(linha)
    return pendencias


def ler_resultados_salvos(caminho, pendencias):
    with caminho.open(encoding="utf-8", newline="") as arquivo:
        linhas = arquivo.readlines()

    if not linhas or not linhas[-1].endswith("\n"):
        raise ValueError("O CSV de saída está vazio ou termina com uma linha incompleta.")

    leitor = csv.DictReader(linhas, delimiter=";", strict=True)
    if leitor.fieldnames != list(CAMPOS_RESULTADO):
        raise ValueError("O cabeçalho do CSV de saída não corresponde ao do avaliador.")

    pares = []
    for numero, registro in enumerate(leitor, start=1):
        if numero > len(pendencias):
            raise ValueError("O CSV de saída tem mais resultados que a amostra.")
        caso = pendencias[numero - 1]
        if (
            registro["id"] != str(numero)
            or registro["descricao"] != caso["descricao"]
            or registro["categoria_esperada"] != caso["categoria_esperada"]
        ):
            raise ValueError(f"O resultado de ID {numero} não corresponde à amostra.")
        if None in registro or not registro["categoria_sugerida"]:
            raise ValueError(f"O resultado de ID {numero} está incompleto.")
        esperada = validar_resposta(registro["categoria_esperada"])
        sugerida = validar_resposta(registro["categoria_sugerida"])
        pares.append((esperada, sugerida))

    return pares


def main(argv=None):
    parser = argparse.ArgumentParser(description="Avalia sugestões para gastos sem categoria.")
    parser.add_argument("arquivo", nargs="?", type=Path, default=Path("avaliacao/amostra.csv"))
    parser.add_argument("--tamanho-lote", type=int, default=10)
    modo_resultados = parser.add_mutually_exclusive_group()
    modo_resultados.add_argument("--saida", type=Path, help="Caminho do CSV de resultados.")
    modo_resultados.add_argument("--analisar", type=Path, help="Calcula as métricas de um CSV salvo sem consultar a IA.")
    parser.add_argument("--relatorio", type=Path, help="Com --analisar, grava o relatório em um novo arquivo HTML.")
    parser.add_argument("--retomar", action="store_true", help="Continua a partir do CSV indicado em --saida.")
    opcoes = parser.parse_args(argv)

    if opcoes.tamanho_lote < 1:
        parser.error("--tamanho-lote precisa ser maior que zero.")
    if opcoes.retomar and not opcoes.saida:
        parser.error("--retomar exige um CSV existente indicado em --saida.")
    if opcoes.relatorio and not opcoes.analisar:
        parser.error("--relatorio exige o CSV de resultados indicado em --analisar.")

    try:
        pendencias = ler_pendencias(opcoes.arquivo)
    except (OSError, ValueError, csv.Error) as erro:
        parser.error(f"Não foi possível ler a amostra. {erro}")

    pares = []
    if opcoes.retomar or opcoes.analisar:
        try:
            pares = ler_resultados_salvos(opcoes.analisar or opcoes.saida, pendencias)
        except (OSError, ValueError, csv.Error) as erro:
            parser.error(f"Não foi possível ler os resultados. {erro}")

    concluidos = len(pares)
    if opcoes.analisar:
        if not pares:
            parser.error("Ainda não há resultados para analisar.")
        exibir_relatorio(pares, len(pendencias))
        if opcoes.relatorio:
            try:
                pagina = montar_relatorio(pares, len(pendencias))
                with opcoes.relatorio.open("x", encoding="utf-8") as destino:
                    destino.write(pagina)
            except FileExistsError:
                parser.error("O relatório já existe. Escolha outro caminho para preservar o arquivo.")
            except OSError as erro:
                parser.error(f"Não foi possível criar o relatório. {erro}")
            print(f"Relatório salvo em {opcoes.relatorio}.")
        return 0
    if not pendencias:
        print("A amostra não tem gastos que ficaram sem categoria pelas regras.")
        return 0
    if concluidos == len(pendencias):
        print(f"A avaliação já está completa. {concluidos} resultados em {opcoes.saida}.")
        exibir_relatorio(pares, len(pendencias))
        return 0

    modo = "a" if opcoes.retomar else "x"
    try:
        destino = opcoes.saida.open(modo, encoding="utf-8", newline="") if opcoes.saida else nullcontext()
    except OSError as erro:
        parser.error(f"Não foi possível abrir o CSV de saída. {erro}")

    tamanho = opcoes.tamanho_lote
    total_lotes = (len(pendencias) + tamanho - 1) // tamanho
    lotes_restantes = total_lotes - concluidos // tamanho
    if opcoes.retomar:
        print(f"Retomando a partir do ID {concluidos + 1}. {concluidos} resultados já salvos.")
    print(f"Consultando {len(pendencias) - concluidos} descrições em {lotes_restantes} lote(s).", flush=True)
    inicio = perf_counter()

    with destino as arquivo_saida:
        escritor = None
        if arquivo_saida is not None:
            escritor = csv.writer(arquivo_saida, delimiter=";", lineterminator="\n")
            if not opcoes.retomar:
                escritor.writerow(CAMPOS_RESULTADO)
                arquivo_saida.flush()

        for numero, posicao in enumerate(range(0, len(pendencias), tamanho), start=1):
            fim = posicao + tamanho
            if fim <= concluidos:
                continue
            comeco = max(posicao, concluidos)
            linhas = pendencias[comeco:fim]
            entradas = [
                {"id": id_gasto, "descricao": linha["descricao"]}
                for id_gasto, linha in enumerate(linhas, start=comeco + 1)
            ]
            print(f"Lote {numero}/{total_lotes} ({len(entradas)} descrições)...", flush=True)
            try:
                por_id = sugerir_categorias(entradas)
            except ConfiguracaoIAError as erro:
                print(erro, file=sys.stderr)
                return 1
            except Exception as erro:
                codigo = getattr(erro, "status_code", None) or getattr(erro, "code", None)
                motivo = f"HTTP {codigo}" if codigo else type(erro).__name__
                print(f"Lote {numero} interrompido: {motivo}.", file=sys.stderr)
                if opcoes.saida:
                    print(f"Lotes concluídos em {opcoes.saida}.", file=sys.stderr)
                return 1

            registros = [
                (
                    entrada["id"],
                    entrada["descricao"],
                    linha["categoria_esperada"],
                    por_id[entrada["id"]],
                )
                for entrada, linha in zip(entradas, linhas)
            ]
            if escritor is not None:
                escritor.writerows(registros)
                arquivo_saida.flush()

            for _, descricao, esperada, sugerida in registros:
                pares.append((esperada, sugerida))
                print(f"{descricao} | esperada: {esperada} | IA: {sugerida}")

    print(f"\nTempo desta execução: {perf_counter() - inicio:.1f} s")
    if opcoes.saida:
        print(f"Resultados registrados em {opcoes.saida}.")
    exibir_relatorio(pares, len(pendencias))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
