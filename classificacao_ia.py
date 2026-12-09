from main import TERMOS_POR_CATEGORIA
from google import genai
from google.genai import types


PROMPT = """Classifique o gasto usando somente a descrição fornecida.
Responda com um único rótulo desta lista:
Alimentação, Transporte, Moradia e contas, Saúde, Educação, Lazer, Sem categoria.
Considere abreviações e nomes que deem uma pista clara sobre o gasto.
Se a descrição for genérica ou houver mais de uma categoria plausível
sem pistas para escolher entre elas, responda Sem categoria."""


def validar_resposta(resposta):
    categoria = resposta.strip()

    if categoria in TERMOS_POR_CATEGORIA or categoria == "Sem categoria":
        return categoria

    raise ValueError(f"Categoria inválida retornada pelo modelo: {categoria!r}")

def sugerir_categoria(descricao, chamar_modelo):
    resposta = chamar_modelo(PROMPT, descricao)
    return validar_resposta(resposta)


def chamar_ia(prompt, descricao):

    opcoes = types.HttpOptions(
        timeout=20_000,
        retry_options=types.HttpRetryOptions(attempts=1),
    )

    with genai.Client(http_options=opcoes) as cliente:
        resposta = cliente.interactions.create(
            model="gemini-3.5-flash-lite",
            system_instruction=prompt,
            input=descricao,
        )

    texto = resposta.output_text
    if not texto:
        raise ValueError("A IA não devolveu texto.")

    return texto
