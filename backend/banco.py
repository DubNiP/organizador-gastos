import sqlite3
from contextlib import closing
from pathlib import Path

pasta_backend = Path(__file__).resolve().parent
pasta_projeto = pasta_backend.parent


def inicializar_banco():
    schema = (pasta_backend / "schema.sql").read_text(encoding="utf-8")

    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        conexao.execute("PRAGMA foreign_keys = ON")
        conexao.executescript(schema)



def salvar_importacao(nome_arquivo, hash_arquivo, gastos, avisos):
    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        conexao.execute("PRAGMA foreign_keys = ON")

        with conexao:
            cursor = conexao.execute(
                """
                INSERT INTO importacoes (nome_arquivo, hash_arquivo)
                VALUES (?, ?)
                ON CONFLICT(hash_arquivo) DO NOTHING
                """,
                (nome_arquivo, hash_arquivo),
            )

            if cursor.rowcount == 0:
                return False

            importacao_id = cursor.lastrowid

            conexao.executemany(
                """
                INSERT INTO gastos
                    (importacao_id, data, descricao, valor_em_centavos, categoria)
                VALUES (?, ?, ?, ?, ?)
                """,
                [
                    (
                        importacao_id,
                        gasto["data"],
                        gasto["descricao"],
                        gasto["valor_em_centavos"],
                        gasto["categoria"],
                    )
                    for gasto in gastos
                ],
            )

            conexao.executemany(
                """
                INSERT INTO avisos_importacao (importacao_id, numero_linha, motivo)
                VALUES (?, ?, ?)
                """,
                [
                    (importacao_id, aviso["Linha"], aviso["motivo"])
                    for aviso in avisos
                ],
            )

    return True


def consultar_gastos_mes(ano, mes):
    periodo = f"{ano:04d}-{mes:02d}-%"

    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        conexao.row_factory = sqlite3.Row
        cursor = conexao.execute(
            """
            SELECT id, data, descricao, categoria, valor_em_centavos
            FROM gastos
            WHERE data LIKE ?
            ORDER BY data, id
            """,
            (periodo,),
        )
        return [dict(linha) for linha in cursor]


def consultar_totais_mensais(periodos):
    marcadores = ", ".join("?" for _ in periodos)
    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        linhas = conexao.execute(
            f"""
            SELECT substr(data, 1, 7) AS mes, SUM(valor_em_centavos), COUNT(*)
            FROM gastos
            WHERE substr(data, 1, 7) IN ({marcadores})
            GROUP BY mes
            """,
            periodos,
        )
        return {mes: (total, quantidade) for mes, total, quantidade in linhas}


def aplicar_categorias(alteracoes,*,sem_categoria=True):

    consulta = "UPDATE gastos SET categoria = ? WHERE id = ?"

    if sem_categoria:
        consulta += " AND categoria = 'Sem categoria'"

    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        with conexao:
            cursor = conexao.executemany(consulta,[(item["categoria"], item["id"]) for item in alteracoes],)

            if cursor.rowcount != len(alteracoes):
                raise ValueError("Um ou mais gastos já não estão disponíveis para revisão.")

    return cursor.rowcount


if __name__ == "__main__":
    inicializar_banco()
    print("Banco inicializado.")
