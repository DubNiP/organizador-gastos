import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend import banco
from backend.api import app


class TestImportacoes(unittest.TestCase):
    def setUp(self):
        pasta = self.enterContext(TemporaryDirectory())
        self.enterContext(patch.object(banco, "pasta_projeto", Path(pasta)))
        self.cliente = self.enterContext(TestClient(app))

    def enviar(self, linhas, nome="fatura.csv"):
        conteudo = "data;descricao;valor\n" + linhas
        return self.cliente.post("/importacoes", files={"arquivo": (nome, conteudo, "text/csv")})

    def resumo(self):
        return self.cliente.get("/resumo?ano=2026&mes=12").json()

    def test_detalhes_separam_arquivos_com_mesmo_nome_e_recuperam_avisos(self):
        primeiro = self.enviar('2026-12-01;"Café; Centro";3,20\nlinha inválida\n2026-12-03;Cinema;9,99\n;').json()
        segundo = self.enviar("2026-12-01;Uber;4,00").json()
        self.assertNotEqual(primeiro["id"], segundo["id"])
        lista = self.cliente.get("/importacoes").json()["importacoes"]
        self.assertEqual([item["id"] for item in lista], [segundo["id"], primeiro["id"]])
        self.assertEqual(lista[1]["quantidade"], 2)
        self.assertEqual(lista[1]["rejeitadas"], 2)
        self.assertEqual(lista[1]["total_em_centavos"], 1319)
        dados = self.cliente.get(f"/importacoes/{primeiro['id']}").json()
        self.assertEqual(dados["erros"], primeiro["erros"])
        self.assertEqual([item["descricao"] for item in dados["lancamentos"]], ["Café; Centro", "Cinema"])

    def test_comprovante_reutiliza_os_dados_originais_ao_renomear(self):
        linhas = "2026-12-03;Cinema;9,99\nlinha inválida\n2026-11-01;Café;3,20"
        primeiro = self.enviar(linhas).json()
        self.assertTrue(primeiro["importado"])
        self.assertEqual(primeiro["primeira_data"], "2026-11-01")
        self.assertEqual(primeiro["ultima_data"], "2026-12-03")
        self.assertEqual(primeiro["quantidade"], 2)
        self.assertEqual(primeiro["rejeitadas"], 1)
        self.assertEqual(primeiro["erros"][0]["Linha"], 3)
        with patch("backend.api.validar_lancamentos") as validar:
            repetido = self.enviar(linhas, "outro-nome.csv").json()
        validar.assert_not_called()
        self.assertEqual(repetido, {**primeiro, "importado": False})

    def test_arquivo_com_total_fora_da_precisao_nao_e_salvo(self):
        resultado = self.enviar("2026-12-03;A;90071992547409,91\n2026-12-03;B;0,01")
        self.assertEqual(resultado.status_code, 422)
        self.assertEqual(banco.listar_importacoes(), [])

    def test_arquivar_e_restaurar_preservam_edicao_e_evitam_duplicata(self):
        linhas = "2026-11-30;Mercado;9,50\n2026-12-01;DROG. CENTRAL;14,50"
        origem = self.enviar(linhas).json()
        self.enviar("2026-12-02;Cinema;4,50")
        gasto = self.resumo()["lancamentos"][0]
        edicao = f"/gastos/{gasto['id']}/categoria"
        self.assertEqual(self.cliente.patch(edicao, json={"categoria": "Saúde"}).status_code, 200)
        url = f"/importacoes/{origem['id']}"
        for _ in range(2):
            self.assertTrue(self.cliente.patch(url, json={"arquivada": True}).json()["arquivada"])
        self.assertEqual(self.resumo()["total_em_centavos"], 450)
        meses = self.cliente.get("/comparar?ano=2026&mes=12&quantidade_meses=2").json()["meses"]
        self.assertEqual([mes["quantidade"] for mes in meses], [0, 1])
        self.assertEqual(meses[0]["por_categoria"], {})
        self.assertEqual(self.cliente.patch(edicao, json={"categoria": "Lazer"}).status_code, 404)
        repetido = self.enviar(linhas, "renomeado.csv").json()
        self.assertFalse(repetido["importado"])
        self.assertTrue(repetido["arquivada"])
        self.assertEqual(repetido["id"], origem["id"])
        self.assertEqual(self.resumo()["total_em_centavos"], 450)
        for _ in range(2):
            self.assertFalse(self.cliente.patch(url, json={"arquivada": False}).json()["arquivada"])
        self.assertEqual(self.resumo()["totais_por_categoria"], {"Saúde": 1450, "Lazer": 450})
        self.assertEqual(self.resumo()["lancamentos"][0]["id"], gasto["id"])

    def test_edicao_em_lote_desfaz_tudo_se_uma_origem_foi_arquivada(self):
        self.enviar("2026-12-01;PIX A;5,00")
        arquivo = self.enviar("2026-12-02;PIX B;10,00").json()
        lote = [{"id": item["id"], "categoria": "Lazer"} for item in self.resumo()["lancamentos"]]
        self.cliente.patch(f"/importacoes/{arquivo['id']}", json={"arquivada": True})
        self.assertEqual(self.cliente.patch("/categorias", json=lote).status_code, 409)
        self.assertEqual(self.resumo()["totais_por_categoria"], {"Sem categoria": 500})

    def test_ia_recebe_apenas_descricoes_pendentes_distintas_com_ids_temporarios(self):
        origem = self.enviar("2026-12-01;PIX ARQUIVADO;1,00").json()
        self.cliente.patch(f"/importacoes/{origem['id']}", json={"arquivada": True})
        self.enviar("2026-12-02;Cinema;4,00\n2026-12-03;DROG. CENTRAL;8,00\n"
                    "2026-12-04;DROG. CENTRAL;3,00\n2026-12-05;PIX JOÃO;10,00")
        resposta = '[{"id": 2, "categoria": "Sem categoria"}, {"id": 1, "categoria": "Saúde"}]'
        with patch("backend.classificacao_ia.chamar_ia", return_value=resposta) as modelo:
            dados = self.cliente.post("/sugestoes-categoria?ano=2026&mes=12").json()
        modelo.assert_called_once()
        self.assertEqual(json.loads(modelo.call_args.args[1]), [
            {"id": 1, "descricao": "DROG. CENTRAL"}, {"id": 2, "descricao": "PIX JOÃO"},
        ])
        repetidos = self.resumo()["lancamentos"][1:3]
        self.assertEqual(dados["sugestoes"], [{"id": g["id"], "categoria": "Saúde"} for g in repetidos])
        self.assertTrue(all(g["categoria"] == "Sem categoria" for g in repetidos))
        self.cliente.patch("/categorias", json=dados["sugestoes"][:1])
        self.assertEqual(self.resumo()["totais_por_categoria"]["Saúde"], 800)

    def test_ia_recusa_respostas_incompletas_ou_invalidas(self):
        self.enviar("2026-12-01;DROG. CENTRAL;5,00")
        for texto in ("[]", "{}", "texto", '[{"id":true,"categoria":"Saúde"}]',
                      '[{"id":1,"categoria":"Outra"}]', '[{"id":1}]',
                      '[{"id":1,"categoria":"Saúde"},{"id":1,"categoria":"Lazer"}]'):
            with self.subTest(texto=texto), patch("backend.classificacao_ia.chamar_ia", return_value=texto):
                resposta = self.cliente.post("/sugestoes-categoria?ano=2026&mes=12")
                self.assertEqual(resposta.status_code, 502)
        self.assertEqual(self.resumo()["totais_por_categoria"], {"Sem categoria": 500})

    def test_falhas_da_ia_mantem_edicao_manual(self):
        self.enviar("2026-12-01;DROG. CENTRAL;5,00")
        url = "/sugestoes-categoria?ano=2026&mes=12"
        with patch.dict("os.environ", {}, clear=True):
            resposta = self.cliente.post(url)
            self.assertEqual(resposta.status_code, 503)
            self.assertIn("chave", resposta.json()["detail"])
        for codigo in (429, 503, 504):
            erro = RuntimeError("detalhes privados do provedor")
            erro.status_code = codigo
            with patch("backend.classificacao_ia.chamar_ia", side_effect=erro):
                resposta = self.cliente.post(url)
                self.assertEqual(resposta.status_code, codigo)
                self.assertNotIn("privados", resposta.text)
        gasto = self.resumo()["lancamentos"][0]
        self.cliente.patch(f"/gastos/{gasto['id']}/categoria", json={"categoria": "Saúde"})
        with patch("backend.classificacao_ia.chamar_ia") as modelo:
            self.assertEqual(self.cliente.post(url).json(), {"sugestoes": []})
            modelo.assert_not_called()

    def test_exemplo_e_historico_calculam_as_mesmas_variacoes(self):
        conteudo = (Path(__file__).resolve().parents[1] / "frontend/public/gastos-exemplo.csv").read_bytes()
        arquivo = {"arquivo": ("exemplo.csv", conteudo, "text/csv")}
        url = "/comparar?ano=2026&mes=8&ano_comparacao=2026&mes_comparacao=12"
        exemplo = self.cliente.post(url, files=arquivo).json()
        self.assertEqual(self.cliente.get("/importacoes").json()["importacoes"], [])
        self.cliente.post("/importacoes", files=arquivo)
        self.assertEqual(self.cliente.get(url).json(), exemplo)
        agosto, dezembro = exemplo["meses"]
        self.assertEqual(agosto["total_em_centavos"], 9240)
        self.assertEqual(dezembro["total_em_centavos"], 23265)
        self.assertEqual(dezembro["por_categoria"]["Saúde"], {"total_em_centavos": 3650, "quantidade": 1})
        for mes in (agosto, dezembro):
            for metrica in ("quantidade", "total_em_centavos"):
                self.assertEqual(mes[metrica], sum(item[metrica] for item in mes["por_categoria"].values()))

    def test_csv_sem_linhas_validas_nao_cria_importacao(self):
        self.assertEqual(self.enviar("").status_code, 422)
        resposta = self.enviar("2026-12-01;Uber;0,00\n2026-02-30;Cinema;1,00")
        self.assertEqual(resposta.status_code, 422)
        self.assertEqual([erro["Linha"] for erro in resposta.json()["erros"]], [2, 3])
        self.assertEqual(self.cliente.get("/importacoes").json()["importacoes"], [])

    def test_bom_e_aspas_incompletas_nao_escondem_linha_seguinte(self):
        conteudo = '\ufeffdata;descricao;valor\r\n2026-12-01;"aspas;3,00\r\n2026-12-01;Café;1,00'
        resposta = self.cliente.post("/importacoes", files={"arquivo": ("dados.csv", conteudo)})
        self.assertEqual(resposta.json()["erros"][0]["Linha"], 2)
        self.assertEqual(self.resumo()["total_em_centavos"], 100)

    def test_id_inexistente_e_corpo_invalido(self):
        self.assertEqual(self.cliente.get("/importacoes/42").status_code, 404)
        self.assertEqual(self.cliente.patch("/importacoes/42", json={"arquivada": True}).status_code, 404)
        self.assertEqual(self.cliente.patch("/importacoes/42", json={"arquivada": "false"}).status_code, 422)
        for valor in (0, -1, 2**63):
            self.assertEqual(self.cliente.get(f"/importacoes/{valor}").status_code, 422)
            resposta = self.cliente.patch(f"/gastos/{valor}/categoria", json={"categoria": "Saúde"})
            self.assertEqual(resposta.status_code, 422)
            corpo = [{"id": valor, "categoria": "Saúde"}]
            self.assertEqual(self.cliente.patch("/categorias", json=corpo).status_code, 422)
        self.assertEqual(self.cliente.patch("/categorias", json=[]).status_code, 422)

    def test_periodos_com_virada_de_ano_e_limites(self):
        resultado = self.cliente.get("/comparar?ano=2026&mes=1&quantidade_meses=13").json()
        periodos = [(item["ano"], item["mes"]) for item in resultado["meses"]]
        self.assertEqual(periodos, [(2025, m) for m in range(1, 13)] + [(2026, 1)])
        for consulta in ("ano=0&mes=12", "ano=2025&mes=13", "ano=1&mes=1", "ano=2025&mes=9&quantidade_meses=14",
                         "ano=2026&mes=3&ano_comparacao=2026&mes_comparacao=3"):
            self.assertEqual(self.cliente.get("/comparar?" + consulta).status_code, 400)

    def test_atualizacao_do_esquema_preserva_historico_sem_hash(self):
        with banco.conectar() as conexao:
            conexao.executescript("""
                DROP VIEW gastos_ativos;
                DROP TABLE importacoes_arquivadas;
                INSERT INTO importacoes (id, nome_arquivo) VALUES (42, 'antigo.csv');
                INSERT INTO gastos (importacao_id, data, descricao, valor_em_centavos, categoria)
                VALUES (42, '2026-12-12', 'PIX', 100, 'Educação');
                INSERT INTO avisos_importacao (importacao_id, numero_linha, motivo)
                VALUES (42, 3, 'Aviso original');
            """)
        banco.inicializar_banco()
        banco.inicializar_banco()
        self.assertEqual(self.resumo()["totais_por_categoria"], {"Educação": 100})
        self.assertTrue(banco.definir_arquivamento(42, True))
        self.assertEqual(self.resumo()["lancamentos"], [])
        self.assertTrue(banco.definir_arquivamento(42, False))
        self.assertEqual(self.resumo()["totais_por_categoria"], {"Educação": 100})
        self.assertEqual(banco.consultar_importacao(42)["erros"], [{"Linha": 3, "motivo": "Aviso original"}])

    def test_importacao_interrompida_nao_deixa_dados_parciais(self):
        gasto = {"data": "2026-12-02", "descricao": "Teste", "valor_em_centavos": 123, "categoria": "Lazer"}
        with self.assertRaises(sqlite3.IntegrityError):
            banco.salvar_importacao("falha.csv", "teste", [gasto], [{"Linha": 3, "motivo": None}])
        self.assertEqual(banco.listar_importacoes(), [])
        self.assertTrue(banco.salvar_importacao("certo.csv", "teste", [gasto], []))
        banco.inicializar_banco()
        self.assertEqual(self.resumo()["total_em_centavos"], 123)


if __name__ == "__main__":
    unittest.main()
