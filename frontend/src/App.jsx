import { useState } from 'react'

const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function AvisosImportacao({ erros }) {
  if (erros.length === 0) return null

  return (
    <details className="avisos-importacao">
      <summary>
        {erros.length} {erros.length === 1 ? 'linha rejeitada' : 'linhas rejeitadas'} no CSV
      </summary>
      <ul>
        {erros.map(({ Linha: linha, motivo }) => (
          <li key={linha}><strong>Linha {linha}</strong> · {motivo}</li>
        ))}
      </ul>
    </details>
  )
}

function TabelaLancamentos({ lancamentos, categoriaSelecionada, onLimparCategoria }) {
  const itensVisiveis = categoriaSelecionada === null
    ? lancamentos
    : lancamentos.filter((item) => item.categoria === categoriaSelecionada)

  return (
    <section id="lancamentos-do-mes" className="lancamentos" aria-labelledby="titulo-lancamentos">
      <h2 id="titulo-lancamentos">Lançamentos do mês</h2>
      <div className={categoriaSelecionada ? 'filtro-lancamentos' : undefined}>
        <p role="status">
          {categoriaSelecionada && (
            <>
              <strong>{categoriaSelecionada}</strong> · {itensVisiveis.length}{' '}
              {itensVisiveis.length === 1 ? 'compra' : 'compras'}
            </>
          )}
        </p>
        {categoriaSelecionada && (
          <button type="button" className="limpar-filtro" onClick={onLimparCategoria}>
            Limpar filtro
          </button>
        )}
      </div>
      <div className="lista-lancamentos" key={categoriaSelecionada === null ? 'todas' : `categoria:${categoriaSelecionada}`}>
        {itensVisiveis.length === 0 ? (
          <p className="vazio">
            {categoriaSelecionada ? 'Nenhuma compra nesta categoria.' : 'Nenhuma compra neste mês.'}
          </p>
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
              {itensVisiveis.map((item, indice) => (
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
      </div>
    </section>
  )
}

const formatoPercentual = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const coresCategorias = ['#293f30', '#74723c', '#526879', '#8e5650', '#80618c', '#456d62']
const tiposGrafico = [
  ['barras', 'Barras'],
  ['pizza', 'Pizza'],
]

function montarFundoPizza(categorias, total) {
  let acumulado = 0

  const fatias = categorias.map(({ centavos, cor }) => {
    const inicio = (acumulado / total) * 100
    acumulado += centavos
    const fim = (acumulado / total) * 100

    return `${cor} ${inicio}%, ${cor} ${fim}%`
  })

  return `conic-gradient(${fatias.join(', ')})`
}

function GraficoCategorias({
  subtotais,
  total,
  tipo,
  onTipoChange,
  categoriaSelecionada,
  onSelecionarCategoria,
}) {
  const categorias = Object.entries(subtotais).map(([nome, centavos], indice) => ({
    nome,
    centavos,
    cor: nome === 'Sem categoria' ? '#ad7b4c' : coresCategorias[indice % coresCategorias.length],
  }))
  const exibirPizza = tipo === 'pizza'

  return (
    <section className="grafico-categorias" aria-labelledby="titulo-categorias">
      <div className="cabecalho-grafico">
        <h2 id="titulo-categorias">Gastos por categoria</h2>
        {total > 0 && (
          <fieldset className="seletor-grafico">
            <legend className="somente-leitor">Tipo de gráfico</legend>
            {tiposGrafico.map(([valor, rotulo]) => (
              <label key={valor}>
                <input
                  className="somente-leitor"
                  type="radio"
                  name="tipo-grafico"
                  value={valor}
                  checked={tipo === valor}
                  onChange={() => onTipoChange(valor)}
                />
                <span>{rotulo}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {total === 0 ? (
        <p className="vazio">Nenhuma despesa neste mês.</p>
      ) : (
        <div key={tipo} className={exibirPizza ? 'grafico-visualizacao grafico-pizza' : 'grafico-visualizacao'}>
          {exibirPizza && (
            <div
              className="pizza-categorias"
              style={{ backgroundImage: montarFundoPizza(categorias, total) }}
              aria-hidden="true"
            />
          )}

          <ul className="barras-categorias" role="list">
            {categorias.map(({ nome, centavos, cor }) => {
              const proporcao = centavos / total

              return (
                <li key={nome} style={{ '--cor-categoria': cor }}>
                  <div className="barra-legenda">
                    <button
                    type="button"
                    className="barra-categoria"
                    aria-pressed={categoriaSelecionada === nome}
                    aria-controls="lancamentos-do-mes"
                    onClick={() => onSelecionarCategoria(nome)}
                  >
                    {nome}
                  </button>
                    <span className="barra-numeros">
                      <strong>{formatoReal.format(centavos / 100)}</strong>
                      <span>{formatoPercentual.format(proporcao)}</span>
                    </span>
                  </div>
                  {!exibirPizza && (
                    <div className="barra-trilho" aria-hidden="true">
                      <div className="barra-preenchimento" style={{ width: `${proporcao * 100}%` }} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}

const abas = [
  ['resumo', 'Resumo'],
  ['comparar', 'Comparar'],
]

const tiposComparacao = [
  ['colunas', 'Colunas'],
  ['linhas', 'Linhas'],
]
const metricasComparacao = [
  ['total_em_centavos', 'Valor gasto'],
  ['quantidade', 'Quantidade de compras'],
]
const formatoNomeMes = new Intl.DateTimeFormat('pt-BR', { month: 'long' })
const formatoMesAbreviado = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

function SeletorComparacao({ nome, rotulo, opcoes, selecionado, onChange }) {
  return (
    <fieldset className="seletor-grafico">
      <legend className="somente-leitor">{rotulo}</legend>
      {opcoes.map(([valor, texto]) => (
        <label key={valor}>
          <input
            className="somente-leitor"
            type="radio"
            name={nome}
            value={valor}
            checked={selecionado === valor}
            onChange={() => onChange(valor)}
          />
          <span>{texto}</span>
        </label>
      ))}
    </fieldset>
  )
}

function passoDaEscala(maiorValor) {
  const alvo = Math.max(1, maiorValor / 2)
  const magnitude = 10 ** Math.floor(Math.log10(alvo))
  const fator = [1, 2, 2.5, 5, 10].find((fator) => fator * magnitude >= alvo)
  return Math.ceil(fator * magnitude)
}

function ComparacaoMensal({ meses, referencia, tipo, metrica, onTipoChange, onMetricaChange }) {
  const porQuantidade = metrica === 'quantidade'
  const maiorValor = Math.max(0, ...meses.map((item) => item[metrica]))
  const passo = passoDaEscala(maiorValor)
  const topo = passo * 2
  const periodos = meses.map((item) =>
    `${String(item.ano).padStart(4, '0')}-${String(item.mes).padStart(2, '0')}`)
  const pontos = meses.map((item, indice) => ({
    x: ((indice + 0.5) / meses.length) * 100,
    y: item.quantidade > 0 ? 100 - (item[metrica] / topo) * 100 : null,
  }))

  function formatarEixo(valor) {
    return porQuantidade ? String(valor) : formatoReal.format(valor / 100)
  }

  return (
    <section className="grafico-categorias comparacao-mensal" aria-labelledby="titulo-comparacao">
      <div className="cabecalho-grafico">
        <h2 id="titulo-comparacao">Comparação mensal</h2>
        {maiorValor > 0 && (
          <div className="controles-comparacao">
            <SeletorComparacao
              nome="tipo-comparacao"
              rotulo="Tipo de gráfico mensal"
              opcoes={tiposComparacao}
              selecionado={tipo}
              onChange={onTipoChange}
            />
            <SeletorComparacao
              nome="metrica-comparacao"
              rotulo="Medida da comparação"
              opcoes={metricasComparacao}
              selecionado={metrica}
              onChange={onMetricaChange}
            />
          </div>
        )}
      </div>

      <div className="comparacao-rolagem">
        <div
          key={`${tipo}:${metrica}`}
          className={maiorValor > 0
            ? 'comparacao-grafico comparacao-com-eixo grafico-visualizacao'
            : 'comparacao-grafico grafico-visualizacao'}
          style={{ '--periodos': meses.length }}
        >
          {maiorValor > 0 && (
            <>
              <div className="comparacao-eixo" aria-hidden="true">
                {[topo, passo, 0].map((marca) => <span key={marca}>{formatarEixo(marca)}</span>)}
              </div>

              <div className="comparacao-desenho" aria-hidden="true">
                {tipo === 'linhas' && pontos.slice(1).map((fim, indice) => {
                  const inicio = pontos[indice]
                  if (inicio.y === null || fim.y === null) return null

                  const contorno = [
                    `${inicio.x}% ${inicio.y - 0.8}%`,
                    `${fim.x}% ${fim.y - 0.8}%`,
                    `${fim.x}% ${fim.y + 0.8}%`,
                    `${inicio.x}% ${inicio.y + 0.8}%`,
                  ].join(', ')

                  return (
                    <span
                      key={indice}
                      className="comparacao-segmento"
                      style={{ clipPath: `polygon(${contorno})` }}
                    />
                  )
                })}

                {pontos.map(({ x, y }, indice) => y !== null && (
                  <span
                    key={indice}
                    className={tipo === 'colunas' ? 'comparacao-coluna' : 'comparacao-ponto'}
                    data-referencia={periodos[indice] === referencia || undefined}
                    style={{ left: `${x}%`, '--altura': `${100 - y}%` }}
                  />
                ))}
              </div>
            </>
          )}

          <ul className="comparacao-legenda" role="list">
            {meses.map(({ ano, total_em_centavos, quantidade }, indice) => {
              const periodo = periodos[indice]
              const dataMes = new Date(periodo + '-01T12:00:00')
              const nomeMes = formatoNomeMes.format(dataMes)

              return (
                <li key={periodo} className={periodo === referencia ? 'mes-referencia' : undefined}>
                  <time dateTime={periodo}>
                    <span className="rotulo-mes-completo">{nomeMes}</span>
                    <abbr className="rotulo-mes-compacto" title={nomeMes}>
                      {formatoMesAbreviado.format(dataMes)}
                    </abbr>{' '}
                    <small>{ano}</small>
                  </time>
                  {quantidade === 0 ? (
                    <span className="mes-sem-dados">
                      <span className="rotulo-mes-completo">Sem lançamentos</span>
                      <span className="rotulo-mes-compacto">Sem dados</span>
                    </span>
                  ) : (
                    <strong className="comparacao-valor">
                      {porQuantidade
                        ? `${quantidade} ${quantidade === 1 ? 'compra' : 'compras'}`
                        : formatoReal.format(total_em_centavos / 100).replace('\u00a0', ' ')}
                    </strong>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

export default function App() {
  const [mes, setMes] = useState('2026-12')
  const [aba, setAba] = useState('resumo')
  const [resumo, setResumo] = useState(null)
  const [comparacao, setComparacao] = useState(null)
  const [modoComparacao, setModoComparacao] = useState('intervalo')
  const [quantidadeMeses, setQuantidadeMeses] = useState('5')
  const [mesComparacao, setMesComparacao] = useState('2026-11')
  const [tipoComparacao, setTipoComparacao] = useState('colunas')
  const [metricaComparacao, setMetricaComparacao] = useState('total_em_centavos')
  const [tipoGrafico, setTipoGrafico] = useState('barras')
  const [categoriaSelecionada, setCategoriaSelecionada] = useState(null)
  const [nomeArquivo, setNomeArquivo] = useState('')
  const [erro, setErro] = useState(null)
  const [carregando, setCarregando] = useState(false)
  const emComparacao = aba === 'comparar'

  function limparResposta() {
    setResumo(null)
    setComparacao(null)
    setErro(null)
    setCategoriaSelecionada(null)
  }

  function selecionarCategoria(categoria) {
    setCategoriaSelecionada((atual) => atual === categoria ? null : categoria)
  }

  async function analisar(evento) {
    evento.preventDefault()

    const arquivo = new FormData(evento.currentTarget)
    const [ano, numeroDoMes] = mes.split('-')
    const parametros = new URLSearchParams({ ano, mes: numeroDoMes })
    if (emComparacao) {
      if (modoComparacao === 'mes-a-mes') {
        if (mesComparacao === mes) {
          setErro({ aba, mensagem: 'Escolha dois meses diferentes.' })
          return
        }
        const [outroAno, outroMes] = mesComparacao.split('-')
        parametros.set('ano_comparacao', outroAno)
        parametros.set('mes_comparacao', outroMes)
      } else {
        parametros.set('quantidade_meses', quantidadeMeses)
      }
    }

    const salvarResultado = emComparacao ? setComparacao : setResumo
    salvarResultado(null)
    setErro(null)
    if (!emComparacao) setCategoriaSelecionada(null)
    setCarregando(true)

    try {
      const resposta = await fetch(`/${aba}?${parametros}`, {
        method: 'POST',
        body: arquivo,
      })
      const dados = await resposta.json().catch(() => null)

      if (!resposta.ok) {
        setErro({
          aba,
          mensagem: typeof dados?.detail === 'string'
            ? dados.detail
            : 'Não foi possível analisar o arquivo. Confira se o FastAPI está rodando.',
        })
        return
      }

      salvarResultado(dados)
    } catch {
      setErro({ aba, mensagem: 'Não foi possível conectar à API. Confira se o FastAPI está rodando.' })
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="pagina">
      <header className="cabecalho">
        <h1>Organizador <em>de gastos</em></h1>
      </header>

      <fieldset className="seletor-grafico seletor-pagina">
        <legend className="somente-leitor">Visualização de despesas</legend>
        {abas.map(([valor, rotulo]) => (
          <label key={valor}>
            <input
              className="somente-leitor"
              type="radio"
              name="aba-despesas"
              value={valor}
              checked={aba === valor}
              onChange={() => setAba(valor)}
            />
            <span>{rotulo}</span>
          </label>
        ))}
      </fieldset>

      <div className={emComparacao ? 'painel painel-comparar' : 'painel'}>
        <form onSubmit={analisar} className="consulta">
          <fieldset disabled={carregando}>
            <legend>Consultar despesas</legend>
            <div className="campos-consulta">
              <div>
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
                <a className="csv-exemplo" href={`${import.meta.env.BASE_URL}gastos-exemplo.csv`} download="gastos-exemplo.csv">
                  Baixar CSV de exemplo
                </a>
              </div>

              <div>
                <label htmlFor="mes">{emComparacao ? 'Mês de referência' : 'Mês do resumo'}</label>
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
              </div>

              {emComparacao && (
                <div className="periodos-consulta">
                  <div>
                    <label htmlFor="modo-comparacao">Comparar por</label>
                    <select
                      id="modo-comparacao"
                      value={modoComparacao}
                      onChange={(evento) => {
                        setModoComparacao(evento.target.value)
                        limparResposta()
                      }}
                    >
                      <option value="intervalo">Meses consecutivos</option>
                      <option value="mes-a-mes">Mês a mês</option>
                    </select>
                  </div>
                  {modoComparacao === 'intervalo' ? (
                    <div>
                      <label htmlFor="quantidade-meses">Quantidade de meses</label>
                      <select
                        id="quantidade-meses"
                        value={quantidadeMeses}
                        onChange={(evento) => {
                          setQuantidadeMeses(evento.target.value)
                          limparResposta()
                        }}
                      >
                        {Array.from({ length: 12 }, (_, indice) => indice + 2).map((quantidade) => (
                          <option key={quantidade} value={quantidade}>{quantidade}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="mes-comparacao">Mês para comparar</label>
                      <input
                        id="mes-comparacao"
                        type="month"
                        value={mesComparacao}
                        onChange={(evento) => {
                          setMesComparacao(evento.target.value)
                          limparResposta()
                        }}
                        required
                      />
                    </div>
                  )}
                </div>
              )}

              <button type="submit">
                {carregando ? 'Consultando…' : emComparacao ? 'Comparar meses' : 'Analisar'}
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </fieldset>
          {erro?.aba === aba && <p className="erro" role="alert">{erro.mensagem}</p>}
        </form>

        {!emComparacao && (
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
        )}
      </div>

      {emComparacao && comparacao && (
        <ComparacaoMensal
          meses={comparacao.meses}
          referencia={mes}
          tipo={tipoComparacao}
          metrica={metricaComparacao}
          onTipoChange={setTipoComparacao}
          onMetricaChange={setMetricaComparacao}
        />
      )}

      {!emComparacao && resumo && (
        <>
          <GraficoCategorias
            subtotais={resumo.totais_por_categoria}
            total={resumo.total_em_centavos}
            tipo={tipoGrafico}
            onTipoChange={setTipoGrafico}
            categoriaSelecionada={categoriaSelecionada}
            onSelecionarCategoria={selecionarCategoria}
          />
          <AvisosImportacao erros={resumo.erros} />
          <TabelaLancamentos
            lancamentos={resumo.lancamentos}
            categoriaSelecionada={categoriaSelecionada}
            onLimparCategoria={() => setCategoriaSelecionada(null)}
          />
        </>
      )}
    </main>
  )
}
