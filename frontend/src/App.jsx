import { useState } from 'react'

const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function TabelaLancamentos({ lancamentos }) {
  return (
    <section className="lancamentos" aria-labelledby="titulo-lancamentos">
      <h2 id="titulo-lancamentos">Lançamentos do mês</h2>
      {lancamentos.length === 0 ? (
        <p className="vazio">Nenhuma compra neste mês.</p>
      ) : (
        <table aria-labelledby="titulo-lancamentos">
          <thead>
            <tr>
              <th scope="col">Descrição</th>
              <th scope="col">Data</th>
              <th scope="col">Categoria</th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody>
            {lancamentos.map((item, indice) => (
              <tr key={indice}>
                <td className="descricao">{item.descricao}</td>
                <td className="data">{item.data.split('-').reverse().join('/')}</td>
                <td className="categoria"><span data-categoria={item.categoria}>{item.categoria}</span></td>
                <td className="valor">{formatoReal.format(item.valor_em_centavos / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

const formatoPercentual = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function GraficoCategorias({ subtotais, total }) {
  const categorias = Object.entries(subtotais)

  return (
    <section className="grafico-categorias" aria-labelledby="titulo-categorias">
      <h2 id="titulo-categorias">Gastos por categoria</h2>
      {total === 0 ? (
        <p className="vazio">Nenhuma despesa neste mês.</p>
      ) : (
        <ul className="barras-categorias" role="list">
          {categorias.map(([categoria, centavos]) => {
            const proporcao = centavos / total

            return (
              <li key={categoria}>
                <div className="barra-legenda">
                  <span className="barra-categoria">{categoria}</span>
                  <span className="barra-numeros">
                    <strong>{formatoReal.format(centavos / 100)}</strong>
                    <span>{formatoPercentual.format(proporcao)}</span>
                  </span>
                </div>
                <div className="barra-trilho" aria-hidden="true">
                  <div className="barra-preenchimento" style={{ width: `${proporcao * 100}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default function App() {
  const [mes, setMes] = useState('2026-12')
  const [resumo, setResumo] = useState(null)
  const [nomeArquivo, setNomeArquivo] = useState('')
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
    <main className="pagina">
      <header className="cabecalho">
        <h1>Organizador <em>de gastos</em></h1>
      </header>

      <div className="painel">
        <form onSubmit={analisar} className="consulta">
          <fieldset disabled={carregando}>
            <legend>Consultar despesas</legend>
            <label htmlFor="arquivo">Arquivo CSV</label>
            <div className="seletor-arquivo">
              <span className="icone-upload" aria-hidden="true">↑</span>
              <span className="nome-arquivo">{nomeArquivo || 'Escolher arquivo'}</span>
              <input
                id="arquivo"
                name="arquivo"
                type="file"
                accept=".csv,text/csv"
                aria-describedby="formato-csv"
                onChange={(evento) => {
                  setNomeArquivo(evento.target.files[0]?.name ?? '')
                  limparResposta()
                }}
                required
              />
            </div>
            <p id="formato-csv" className={nomeArquivo ? "somente-leitor" : "dica"}>Colunas: <code>data;descricao;valor</code></p>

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
            <button type="submit">
              {carregando ? 'Analisando…' : 'Analisar'}
              <span aria-hidden="true">→</span>
            </button>
          </fieldset>
          {erro && <p className="erro" role="alert">{erro}</p>}
        </form>

        <section className="resumo-mensal" aria-live="polite" aria-label="Resumo mensal">
          <div className="total">
            <h2>Total de despesas</h2>
            {resumo ? (
              <>
                <p className="quantia">{formatoReal.format(resumo.total_em_centavos / 100)}</p>
                <div className="rodape-total">
                  <span>{formatoMes.format(new Date(mes + '-01T12:00:00'))}</span>
                  <span>{resumo.lancamentos.length} {resumo.lancamentos.length === 1 ? 'compra' : 'compras'}</span>
                </div>
              </>
            ) : (
              <>
                <p className="sem-resultado">{carregando ? 'Calculando total…' : 'Aguardando análise'}</p>
                <p className="rodape-total">O total aparece aqui após a análise do arquivo.</p>
              </>
            )}
          </div>
        </section>
      </div>

      {resumo && (
        <>
          <GraficoCategorias
            subtotais={resumo.totais_por_categoria}
            total={resumo.total_em_centavos}
          />
          <TabelaLancamentos lancamentos={resumo.lancamentos} />
        </>
      )}
    </main>
  )
}
