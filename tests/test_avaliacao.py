import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from avaliacao.avaliar_lote import main
from avaliacao.metricas import calcular_metricas, formatar_taxa, matriz_de_confusao
from avaliacao.relatorio import montar_relatorio


class TestAvaliacao(unittest.TestCase):
    def test_metricas_diferenciam_omissao_erro_e_descricao_vaga(self):
        pares = [
            ("Saúde", "Saúde"),
            ("Lazer", "Sem categoria"),
            ("Sem categoria", "Sem categoria"),
            ("Sem categoria", "Saúde"),
            ("Educação", "Lazer"),
        ]
        taxas, categorias = calcular_metricas(pares)
        self.assertEqual(taxas["Acertos com a IA"], (2, 5))
        self.assertEqual(taxas["Acertos nos casos classificáveis"], (1, 3))
        self.assertEqual(taxas["Casos vagos mantidos sem categoria"], (1, 2))
        self.assertEqual(taxas["Precisão das sugestões"], (1, 3))
        self.assertEqual(taxas["Cobertura das sugestões"], (3, 5))
        self.assertEqual(categorias["Saúde"], (1, 2, 1))
        self.assertEqual(categorias["Educação"], (1, 0, 0))
        self.assertEqual(formatar_taxa(1, 3), "1/3 (33,3%)")
        matriz = matriz_de_confusao(pares)
        self.assertEqual(matriz["Educação"]["Lazer"], 1)
        self.assertEqual(matriz["Lazer"]["Educação"], 0)
        self.assertEqual(sum(sum(linha.values()) for linha in matriz.values()), len(pares))

    def test_sem_sugestoes_nao_produz_precisao_ficticia(self):
        taxas, _ = calcular_metricas([("Sem categoria", "Sem categoria")])
        self.assertEqual(formatar_taxa(*taxas["Precisão das sugestões"]), "sem casos")
        self.assertEqual(formatar_taxa(*taxas["Cobertura das sugestões"]), "0/1 (0,0%)")

    def test_relatorio_parcial_sinaliza_quando_nao_ha_sugestoes(self):
        pagina = montar_relatorio([("Sem categoria", "Sem categoria")], 2)
        self.assertIn("Avaliação parcial · 1 de 2", pagina)
        self.assertIn("sem casos", pagina)
        self.assertIn("100,0%", pagina)

    def test_relatorio_omite_descricoes_e_preserva_arquivos(self):
        pasta = Path(self.enterContext(TemporaryDirectory()))
        amostra, saida, relatorio = pasta / "amostra.csv", pasta / "resultado.csv", pasta / "resumo.html"
        amostra.write_text("descricao;categoria_esperada\nPIX PRIVADO;Sem categoria\n", encoding="utf-8")
        saida.write_text("id;descricao;categoria_esperada;categoria_sugerida\n1;PIX PRIVADO;Sem categoria;Lazer\n", encoding="utf-8")
        opcoes = [str(amostra), "--analisar", str(saida), "--relatorio", str(relatorio)]
        modelo = self.enterContext(patch("avaliacao.avaliar_lote.sugerir_categorias"))
        self.enterContext(redirect_stderr(StringIO()))
        self.enterContext(redirect_stdout(StringIO()))
        self.assertEqual(main(opcoes), 0)
        pagina = relatorio.read_text(encoding="utf-8")
        self.assertNotIn("PIX PRIVADO", pagina)
        self.assertIn('<td class="divergencia">1</td>', pagina)
        relatorio.write_text("arquivo anterior", encoding="utf-8")
        with self.assertRaises(SystemExit):
            main(opcoes)
        self.assertEqual(relatorio.read_text(encoding="utf-8"), "arquivo anterior")
        with self.assertRaises(SystemExit):
            main([str(amostra), "--relatorio", str(relatorio)])
        modelo.assert_not_called()

    def test_retomada_inclui_resultados_anteriores_e_analise_nao_chama_ia(self):
        pasta = Path(self.enterContext(TemporaryDirectory()))
        amostra = pasta / "amostra.csv"
        saida = pasta / "resultado.csv"
        amostra.write_text(
            "descricao;categoria_esperada\nCinema;Lazer\nDROG. CENTRAL;Saúde\nPIX JOÃO;Sem categoria\n",
            encoding="utf-8",
        )
        salvar = [str(amostra), "--saida", str(saida), "--tamanho-lote", "1"]
        analisar = [str(amostra), "--analisar", str(saida)]
        modelo = self.enterContext(patch("avaliacao.avaliar_lote.sugerir_categorias"))
        modelo.side_effect = [{1: "Saúde"}, RuntimeError("falha de teste"), {2: "Sem categoria"}]
        self.enterContext(redirect_stderr(StringIO()))
        with redirect_stdout(StringIO()) as texto:
            self.assertEqual(main(salvar), 1)
            self.assertEqual(main(analisar), 0)
            self.assertIn("Avaliação parcial · 1 de 2", texto.getvalue())
        with redirect_stdout(StringIO()) as texto:
            self.assertEqual(main(salvar + ["--retomar"]), 0)
            self.assertIn("2/2 (100,0%)", texto.getvalue())
        original = saida.read_bytes()
        with redirect_stdout(StringIO()) as texto:
            self.assertEqual(main(analisar), 0)
            self.assertIn("Avaliação completa · 2 de 2", texto.getvalue())
        self.assertEqual(saida.read_bytes(), original)
        self.assertEqual(modelo.call_count, 3)
        amostra.write_text("descricao;categoria_esperada\nOUTRA COMPRA;Saúde\n", encoding="utf-8")
        with self.assertRaises(SystemExit) as erro:
            main(analisar)
        self.assertEqual(erro.exception.code, 2)
        self.assertEqual(modelo.call_count, 3)


if __name__ == "__main__":
    unittest.main()
