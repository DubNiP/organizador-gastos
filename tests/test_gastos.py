import unittest

from backend.main import analisar_gastos, categorizar, validar_lancamentos


class TestGastos(unittest.TestCase):
    def test_total_do_mes_e_avisos_do_arquivo(self):
        linhas = [
            "data;descricao;valor",
            "2026-12-05;Mercado do bairro;24,90",
            "2026-12-07;Papelaria",
            "2026-12-12;Mercado da esquina;15,10",
            "2026-11-20;Farmácia;12,00",
        ]
        for mes, categoria, quantidade, centavos in [(12, "Alimentação", 2, 4000), (11, "Saúde", 1, 1200)]:
            with self.subTest(mes=mes):
                total, itens, erros, subtotais = analisar_gastos(linhas, 2026, mes)
                self.assertEqual(total, centavos)
                self.assertEqual(subtotais, {categoria: centavos})
                self.assertEqual(len(itens), quantidade)
                self.assertEqual(erros, [{"Linha": 3, "motivo": "Esperava 3 colunas"}])
                self.assertTrue(all(item["categoria"] == categoria for item in itens))

    def test_categorizacao_por_palavras_e_expressoes(self):
        casos = {
            "SUPERMERCADO CENTRO": "Alimentação",
            "Passagem-de-ônibus": "Transporte",
            "Conta de água": "Moradia e contas",
            "Consulta médica - café": "Saúde",
            "Material escolar": "Educação",
            "Ingresso de cinema": "Lazer",
            "Mercadoria diversa": "Sem categoria",
            "Farmácia e padaria": "Sem categoria",
        }
        for descricao, categoria in casos.items():
            with self.subTest(descricao=descricao):
                self.assertEqual(categorizar(descricao), categoria)

    def test_valores_invalidos_sao_isolados_e_centavos_sao_exatos(self):
        valores = ["0,00", "1", "1,5", "14.10", "0,123", "-1,00", "1e3,00", "9" * 5000 + ",00"]
        linhas = ["data;descricao;valor"]
        linhas.extend(f"2026-11-05;Mercado;{valor}" for valor in valores)
        linhas.append("2026-11-05;Café;0002,01")
        gastos, erros = validar_lancamentos(linhas)
        self.assertEqual([erro["Linha"] for erro in erros], list(range(2, len(valores) + 2)))
        self.assertEqual([gasto["valor_em_centavos"] for gasto in gastos], [201])

    def test_data_descricao_e_aspas(self):
        gastos, erros = validar_lancamentos([
            "data;descricao;valor",
            "2026-02-29;Mercado;9,90",
            "20260201;Cinema;5,00",
            "2026-02-01;  ;2,50",
            '2028-02-29;"Café; ""da praça""";3,00',
        ])
        self.assertEqual([erro["Linha"] for erro in erros], [2, 3, 4])
        self.assertEqual([gasto["descricao"] for gasto in gastos], ['Café; "da praça"'])


if __name__ == "__main__":
    unittest.main()
