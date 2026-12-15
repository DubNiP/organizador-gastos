import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path

pasta_backend = Path(__file__).resolve().parent
pasta_projeto = pasta_backend.parent


@contextmanager
def conectar():
    with closing(sqlite3.connect(pasta_projeto / "gastos.db")) as conexao:
        conexao.row_factory = sqlite3.Row
        conexao.execute("PRAGMA foreign_keys = ON")
        with conexao:
            yield conexao


def inicializar_banco():
    schema = (pasta_backend / "schema.sql").read_text(encoding="utf-8")
    with conectar() as conexao:
        conexao.executescript(schema)


def salvar_importacao(nome_arquivo, hash_arquivo, gastos, avisos):
    with conectar() as conexao:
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
            INSERT INTO gastos (importacao_id, data, descricao, valor_em_centavos, categoria)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                (importacao_id, gasto["data"], gasto["descricao"], gasto["valor_em_centavos"], gasto["categoria"])
                for gasto in gastos
            ),
        )
        conexao.executemany(
            """
            INSERT INTO avisos_importacao (importacao_id, numero_linha, motivo)
            VALUES (?, ?, ?)
            """,
            ((importacao_id, aviso["Linha"], aviso["motivo"]) for aviso in avisos),
        )
    return True


RESUMO_IMPORTACOES = """
    SELECT i.id, i.nome_arquivo, a.importacao_id IS NOT NULL AS arquivada,
           MIN(g.data) AS primeira_data, MAX(g.data) AS ultima_data,
           COUNT(g.id) AS quantidade, COALESCE(SUM(g.valor_em_centavos), 0) AS total_em_centavos,
           (SELECT COUNT(*) FROM avisos_importacao WHERE importacao_id = i.id) AS rejeitadas
    FROM importacoes AS i
    LEFT JOIN importacoes_arquivadas AS a ON a.importacao_id = i.id
    LEFT JOIN gastos AS g ON g.importacao_id = i.id
"""


def listar_importacoes():
    with conectar() as conexao:
        linhas = conexao.execute(RESUMO_IMPORTACOES + """
            GROUP BY i.id
            ORDER BY a.arquivada_em DESC, i.id DESC
        """)
        return [dict(linha, arquivada=bool(linha["arquivada"])) for linha in linhas]


def consultar_avisos(conexao, importacao_id):
    avisos = conexao.execute(
        """
        SELECT numero_linha AS Linha, motivo
        FROM avisos_importacao WHERE importacao_id = ? ORDER BY numero_linha
        """,
        (importacao_id,),
    )
    return [dict(aviso) for aviso in avisos]


def consultar_comprovante(hash_arquivo):
    with conectar() as conexao:
        arquivo = conexao.execute(
            RESUMO_IMPORTACOES + " WHERE i.hash_arquivo = ? GROUP BY i.id", (hash_arquivo,)
        ).fetchone()
        if arquivo is None:
            return None
        return {
            **dict(arquivo),
            "arquivada": bool(arquivo["arquivada"]),
            "erros": consultar_avisos(conexao, arquivo["id"]),
        }


def consultar_importacao(importacao_id):
    with conectar() as conexao:
        arquivo = conexao.execute(
            "SELECT id, nome_arquivo FROM importacoes WHERE id = ?", (importacao_id,)
        ).fetchone()
        if arquivo is None:
            return None

        gastos = conexao.execute(
            """
            SELECT data, descricao, categoria, valor_em_centavos
            FROM gastos WHERE importacao_id = ? ORDER BY data, id
            """,
            (importacao_id,),
        )
        return {
            **dict(arquivo),
            "lancamentos": [dict(gasto) for gasto in gastos],
            "erros": consultar_avisos(conexao, importacao_id),
        }


def definir_arquivamento(importacao_id, arquivada):
    with conectar() as conexao:
        conexao.execute("BEGIN IMMEDIATE")
        if not conexao.execute("SELECT 1 FROM importacoes WHERE id = ?", (importacao_id,)).fetchone():
            return False
        if arquivada:
            conexao.execute(
                """
                INSERT INTO importacoes_arquivadas (importacao_id) VALUES (?)
                ON CONFLICT(importacao_id) DO NOTHING
                """,
                (importacao_id,),
            )
        else:
            conexao.execute("DELETE FROM importacoes_arquivadas WHERE importacao_id = ?", (importacao_id,))
        return True


def consultar_gastos_mes(ano, mes):
    periodo = f"{ano:04d}-{mes:02d}"
    with conectar() as conexao:
        cursor = conexao.execute(
            """
            SELECT id, data, descricao, categoria, valor_em_centavos
            FROM gastos_ativos
            WHERE substr(data, 1, 7) = ?
            ORDER BY data, id
            """,
            (periodo,),
        )
        return [dict(linha) for linha in cursor]


def consultar_categorias_mensais(periodos):
    marcadores = ", ".join("?" for _ in periodos)
    with conectar() as conexao:
        linhas = conexao.execute(
            f"""
            SELECT substr(data, 1, 7) AS mes, categoria,
                   SUM(valor_em_centavos) AS total_em_centavos, COUNT(*) AS quantidade
            FROM gastos_ativos
            WHERE substr(data, 1, 7) IN ({marcadores})
            GROUP BY mes, categoria
            """,
            periodos,
        )
        return [dict(linha) for linha in linhas]


def aplicar_categorias(alteracoes, *, sem_categoria=True):
    consulta = """
        UPDATE gastos SET categoria = ?
        WHERE id = ? AND importacao_id NOT IN (SELECT importacao_id FROM importacoes_arquivadas)
    """

    if sem_categoria:
        consulta += " AND categoria = 'Sem categoria'"

    with conectar() as conexao:
        cursor = conexao.executemany(consulta, [(item["categoria"], item["id"]) for item in alteracoes])
        if cursor.rowcount != len(alteracoes):
            raise ValueError("Um ou mais gastos já não estão disponíveis para revisão.")
        return cursor.rowcount


if __name__ == "__main__":
    inicializar_banco()
    print("Banco inicializado.")
