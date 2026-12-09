from backend.main import analisar_gastos, categorizar


linhas = [
    "data;descricao;valor",
    "2026-12-05;Mercado do bairro;24,90",
    "2026-12-07;Papelaria",
    "2026-12-12;Mercado da esquina;15,10",
    "2026-11-20;Farmácia;12,00",
]

total_dezembro, itens_dezembro, erros_dezembro, subtotais_dezembro = analisar_gastos(linhas, 2026, 12)

assert total_dezembro == 4000
assert subtotais_dezembro == {"Alimentação": 4000}
assert len(itens_dezembro) == 2
assert erros_dezembro == [{"Linha": 3, "motivo": "Esperava 3 colunas"}]
assert all(item["categoria"] == "Alimentação" for item in itens_dezembro)

total_novembro, itens_novembro, erros_novembro, subtotais_novembro = analisar_gastos(linhas, 2026, 11)

assert total_novembro == 1200
assert subtotais_novembro == {"Saúde": 1200}
assert len(itens_novembro) == 1
assert erros_novembro == erros_dezembro
assert all(item["categoria"] == "Saúde" for item in itens_novembro)


casos_categorizacao = {
    "SUPERMERCADO CENTRO": "Alimentação",
    "Passagem-de-ônibus": "Transporte",
    "Conta de água": "Moradia e contas",
    "Consulta médica - café": "Saúde",
    "Material escolar": "Educação",
    "Ingresso de cinema": "Lazer",
    "Mercadoria diversa": "Sem categoria",
    "Farmácia e padaria": "Sem categoria",
}
for descricao, categoria in casos_categorizacao.items():
    assert categorizar(descricao) == categoria, descricao

print("Testes de análise e categorização passaram.")
