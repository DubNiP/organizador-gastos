import { useState } from 'react'

const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export default function App() {
  const [mes, setMes] = useState('2026-12')
  const [resumo, setResumo] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  function limparResposta() {
    setResumo(null)
    setErro('')
  }

  async function analisar(evento) {
    evento.preventDefault()

    const arquivo = new FormData(evento.currentTarget)
    const [ano, numeroDoMes] = mes.split('-')

    limparResposta()
    setCarregando(true)

    try {
      const resposta = await fetch(`/resumo?ano=${ano}&mes=${numeroDoMes}`, {
        method: 'POST',
        body: arquivo,
      })
      const dados = await resposta.json().catch(() => null)

      if (!resposta.ok) {
        setErro(
          typeof dados?.detail === 'string'
            ? dados.detail
            : 'Não foi possível analisar o arquivo. Confira se o FastAPI está rodando.',
        )
        return
      }

      setResumo(dados)
    } catch {
      setErro('Não foi possível conectar à API. Confira se o FastAPI está rodando.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="resumo">
      <h1>Organizador de gastos</h1>
      <form onSubmit={analisar}>
        <fieldset disabled={carregando}>
          <label htmlFor="arquivo">Arquivo CSV</label>
          <input
            id="arquivo"
            name="arquivo"
            type="file"
            accept=".csv,text/csv"
            onChange={limparResposta}
            required
          />

          <label htmlFor="mes">Mês do resumo</label>
          <input
            id="mes"
            type="month"
            value={mes}
            onChange={(evento) => {
              setMes(evento.target.value)
              limparResposta()
            }}
            required
          />

          <button type="submit">{carregando ? 'Analisando…' : 'Analisar'}</button>
        </fieldset>
      </form>

      {erro && <p role="alert">{erro}</p>}

      {resumo && (
        <>
          <div className="total" aria-live="polite">
            <span>Total de despesas</span>
            <strong>{formatoReal.format(resumo.total_em_centavos / 100)}</strong>
            <span>Compras no mês: {resumo.lancamentos.length}</span>
          </div>

          {resumo.lancamentos.length === 0 ? (
            <p>Nenhuma compra neste mês.</p>
          ) : (
            <div className="tabela-lancamentos" role="region" aria-label="Lista de lançamentos" tabIndex={0}>
              <table>
                <caption>Lançamentos do mês</caption>
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {resumo.lancamentos.map((lancamento, indice) => (
                    <tr key={indice}>
                      <td>{lancamento.data}</td>
                      <td>{lancamento.descricao}</td>
                      <td>{lancamento.categoria}</td>
                      <td>{formatoReal.format(lancamento.valor_em_centavos / 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  )
}
