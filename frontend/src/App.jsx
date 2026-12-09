import { useEffect, useRef, useState } from 'react'
import csvExemplo from '../public/gastos-exemplo.csv?raw'

const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

function formatarData(data) {
  return data.split('-').reverse().join('/')
}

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

function normalizarBusca(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
}

function TabelaLancamentos({ lancamentos, categoriaSelecionada, onLimparCategoria, onSalvarCategoria }) {
  const [busca, setBusca] = useState('')
  const [edicao, setEdicao] = useState(null)
  const termo = normalizarBusca(busca)
  const temFiltros = Boolean(categoriaSelecionada || termo)
  const itensVisiveis = lancamentos.filter((item) =>
    (!categoriaSelecionada || item.categoria === categoriaSelecionada)
    && normalizarBusca(item.descricao).includes(termo))

  async function confirmarEdicao() {
    setEdicao({ ...edicao, salvando: true, erro: '' })
    const mensagem = await onSalvarCategoria(edicao)
    setEdicao(mensagem ? { ...edicao, erro: mensagem } : null)
  }

  return (
    <section id="lancamentos-do-mes" className="lancamentos" aria-labelledby="titulo-lancamentos">
      <div className="cabecalho-lancamentos">
        <h2 id="titulo-lancamentos">Lançamentos do mês</h2>
        <label className="busca-lancamentos">
          <span className="somente-leitor">Buscar por descrição</span>
          <input
            type="search"
            value={busca}
            placeholder="Buscar por descrição"
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </label>
      </div>
      <div className={temFiltros ? 'filtro-lancamentos' : 'somente-leitor'}>
        <p role="status">
          {temFiltros && (
            <>
              {categoriaSelecionada && <strong>{categoriaSelecionada} · </strong>}
              {itensVisiveis.length} {itensVisiveis.length === 1 ? 'lançamento' : 'lançamentos'}
            </>
          )}
        </p>
        {categoriaSelecionada && (
          <button type="button" className="limpar-filtro" onClick={onLimparCategoria}>
            Limpar categoria
          </button>
        )}
      </div>
      <div className="lista-lancamentos" key={`${categoriaSelecionada ?? ''}:${termo}`}>
        {itensVisiveis.length === 0 ? (
          <p className="vazio">
            {lancamentos.length ? 'Nenhum lançamento corresponde aos filtros.' : 'Nenhum lançamento neste mês.'}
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
                <tr key={item.id ?? indice}>
                  <td className="descricao">{item.descricao}</td>
                  <td className="data">{formatarData(item.data)}</td>
                  <td className="categoria">
                    {edicao && edicao.id === item.id ? (
                      <>
                        <select
                          aria-label={`Categoria de ${item.descricao}`}
                          value={edicao.categoria}
                          disabled={edicao.salvando}
                          onChange={(evento) => setEdicao({ ...edicao, categoria: evento.target.value, erro: '' })}
                        >
                          {categoriasDisponiveis.map((categoria) => (
                            <option key={categoria} value={categoria}>
                              {categoria}
                            </option>
                          ))}
                        </select>{' '}
                        <button
                          type="button"
                          className="limpar-filtro"
                          onClick={confirmarEdicao}
                          disabled={edicao.salvando}
                        >
                          {edicao.salvando ? 'Salvando…' : 'Salvar'}
                        </button>{' '}
                        <button
                          type="button"
                          className="limpar-filtro"
                          onClick={() => setEdicao(null)}
                          disabled={edicao.salvando}
                        >
                          Cancelar
                        </button>
                        {edicao.erro && <p role="alert">{edicao.erro}</p>}
                      </>
                    ) : (
                      <>
                        <span data-categoria={item.categoria}>{item.categoria}</span>
                        {Number.isInteger(item.id) && (
                          <>
                            {' '}
                            <button
                              type="button"
                              className="limpar-filtro"
                              aria-label={`Editar categoria de ${item.descricao}`}
                              onClick={() => setEdicao({ id: item.id, categoria: item.categoria })}
                              disabled={edicao?.salvando}
                            >
                              Editar categoria
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </td>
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

const coresCategorias = ['#353532', '#545451', '#70706c', '#8a8a86', '#a3a39f', '#bdbdb9', '#d6d6d1']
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
  const categorias = Object.entries(subtotais).sort((a, b) => b[1] - a[1]).map(([nome, centavos], indice) => ({
    nome,
    centavos,
    cor: coresCategorias[indice % coresCategorias.length],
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

      {total > 0 && <p className="dica-grafico">Selecione uma categoria para filtrar a tabela.</p>}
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

const categoriasDisponiveis = [
  'Alimentação',
  'Transporte',
  'Moradia e contas',
  'Saúde',
  'Educação',
  'Lazer',
  'Sem categoria',
]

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

  const indiceReferencia = periodos.indexOf(referencia)
  const indiceBase = indiceReferencia === 0 ? meses.length - 1 : 0
  const referenciaComDados = meses[indiceReferencia]
  const base = meses[indiceBase]
  const podeComparar = referenciaComDados?.quantidade > 0 && base.quantidade > 0
  const nomeBase = formatoMes.format(new Date(periodos[indiceBase] + '-01T12:00:00'))
  const nomeReferencia = formatoMes.format(new Date(referencia + '-01T12:00:00'))

  function resumirVariacao() {
    if (!podeComparar) return 'A variação exige lançamentos nos dois meses comparados.'
    const diferenca = referenciaComDados[metrica] - base[metrica]
    const medida = porQuantidade ? 'A quantidade de compras' : 'O gasto'
    if (diferenca === 0) return `${medida} foi igual nos dois meses.`
    const variacao = Math.abs(diferenca)
    const valor = porQuantidade
      ? `${variacao} ${variacao === 1 ? 'compra' : 'compras'}`
      : formatoReal.format(variacao / 100)
    return `${medida} ${diferenca > 0 ? 'aumentou' : 'diminuiu'} em ${valor} (${formatoPercentual.format(variacao / base[metrica])}).`
  }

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

      <div className="variacao-comparacao" aria-live="polite">
        <p>De {nomeBase} para {nomeReferencia}</p>
        <strong key={metrica}>{resumirVariacao()}</strong>
      </div>
      <div className="comparacao-rolagem" role="region" aria-label="Gráfico da comparação mensal" tabIndex={0}>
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

const nomeExemplo = 'gastos-exemplo.csv'
const urlExemplo = `${import.meta.env.BASE_URL}${nomeExemplo}`
const linhasExemplo = csvExemplo.trim().split(/\r?\n/).slice(1).map((linha) => linha.split(';'))
const amostra = linhasExemplo.slice(-3)
const mesesExemplo = [...new Set(linhasExemplo.map(([data]) => data.slice(0, 7)))]
const mesExemplo = mesesExemplo.at(-1)
const penultimoMesExemplo = mesesExemplo.at(-2)

function Exemplo({ onUsar }) {
  return (
    <section className="estado-inicial" aria-labelledby="titulo-inicial">
      <div className="introducao-exemplo">
        <h2 id="titulo-inicial">Consulte suas despesas</h2>
        <p>Escolha seu CSV ou explore os gastos de exemplo de agosto a dezembro de 2026.</p>
        <button type="button" className="usar-exemplo" onClick={onUsar}>Usar dados de exemplo</button>
      </div>
      <div className="amostra-exemplo">
        <table>
          <caption>Lançamentos do exemplo</caption>
          <thead>
            <tr><th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Valor</th></tr>
          </thead>
          <tbody>
            {amostra.map(([data, descricao, valor]) => (
              <tr key={data + descricao}>
                <td>{formatarData(data)}</td>
                <td>{descricao}</td>
                <td>{formatoReal.format(Number(valor.replace(',', '.')))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Indicadores({ resumo, mes }) {
  const quantidade = resumo.lancamentos.length
  const total = resumo.total_em_centavos / 100
  return (
    <section className="resumo-mensal" aria-labelledby="titulo-periodo">
      <h2 id="titulo-periodo">{formatoMes.format(new Date(mes + '-01T12:00:00'))}</h2>
      <dl className="indicadores">
        <div><dt>Total de despesas</dt><dd>{formatoReal.format(total)}</dd></div>
        <div><dt>Lançamentos</dt><dd>{quantidade}</dd></div>
        <div><dt>Gasto médio</dt><dd>{quantidade ? formatoReal.format(total / quantidade) : '—'}</dd></div>
      </dl>
    </section>
  )
}

export default function App() {
  const [mes, setMes] = useState(mesExemplo)
  const [aba, setAba] = useState('resumo')
  const [resumo, setResumo] = useState(null)
  const [comparacao, setComparacao] = useState(null)
  const [modoComparacao, setModoComparacao] = useState('intervalo')
  const [quantidadeMeses, setQuantidadeMeses] = useState('5')
  const [mesComparacao, setMesComparacao] = useState(penultimoMesExemplo)
  const [tipoComparacao, setTipoComparacao] = useState('colunas')
  const [metricaComparacao, setMetricaComparacao] = useState('total_em_centavos')
  const [tipoGrafico, setTipoGrafico] = useState('barras')
  const [categoriaSelecionada, setCategoriaSelecionada] = useState(null)
  const [arquivo, setArquivo] = useState(null)
  const [modoExemplo, setModoExemplo] = useState(false)
  const [importacao, setImportacao] = useState(null)
  const campoArquivo = useRef(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [revisaoSugestoes, setRevisaoSugestoes] = useState(null)
  const consultaAtual = useRef(null)
  const emComparacao = aba === 'comparar'
  const resultado = emComparacao ? comparacao : resumo
  const podeSugerirCategorias =
    !modoExemplo &&
    resumo !== null &&
    resumo.lancamentos.some((gasto) => gasto.categoria === 'Sem categoria')

  useEffect(() => () => consultaAtual.current?.abort(), [])

  function cancelarConsulta() {
    consultaAtual.current?.abort()
    setCarregando(false)
    setErro('')
    setRevisaoSugestoes(null)
  }

  function limparComparacao() {
    cancelarConsulta()
    setComparacao(null)
  }

  function limparResposta() {
    limparComparacao()
    setResumo(null)
    setCategoriaSelecionada(null)
  }

  function selecionarCategoria(categoria) {
    setCategoriaSelecionada((atual) => atual === categoria ? null : categoria)
  }

  async function consultar(periodo, segundoMes = mesComparacao, exemplo = modoExemplo, arquivoSelecionado = null) {
    cancelarConsulta()
    const [ano, numeroDoMes] = periodo.split('-')
    const parametros = new URLSearchParams({ ano, mes: numeroDoMes })
    if (emComparacao) {
      if (modoComparacao === 'mes-a-mes') {
        if (!segundoMes || segundoMes === periodo) {
          setErro('Escolha dois meses diferentes.')
          return
        }
        const [outroAno, outroMes] = segundoMes.split('-')
        parametros.set('ano_comparacao', outroAno)
        parametros.set('mes_comparacao', outroMes)
      } else {
        parametros.set('quantidade_meses', quantidadeMeses)
      }
    }

    const controle = new AbortController()
    consultaAtual.current = controle
    const salvarResultado = emComparacao ? setComparacao : setResumo
    salvarResultado(null)
    setCategoriaSelecionada(null)
    setCarregando(true)
    try {
      if (arquivoSelecionado) {
        const corpo = new FormData()
        corpo.append('arquivo', arquivoSelecionado)
        const resposta = await fetch('/importacoes', {
          method: 'POST',
          body: corpo,
          signal: controle.signal,
        })
        const dados = await resposta.json()
        if (controle.signal.aborted) return
        if (!resposta.ok) {
          setErro(typeof dados?.detail === 'string' ? dados.detail : 'Não foi possível importar o CSV.')
          return
        }
        setImportacao(dados)
        setArquivo(null)
        campoArquivo.current.value = ''
      }

      const opcoes = { signal: controle.signal }
      if (exemplo) {
        const corpo = new FormData()
        corpo.append('arquivo', new File([csvExemplo], nomeExemplo, { type: 'text/csv' }))
        opcoes.method = 'POST'
        opcoes.body = corpo
      }
      const resposta = await fetch(`/${aba}?${parametros}`, opcoes)
      const dados = await resposta.json().catch(() => null)
      if (controle.signal.aborted) return
      if (!resposta.ok || !dados) {
        setErro(typeof dados?.detail === 'string'
          ? dados.detail
          : 'O serviço de análise não respondeu. Tente novamente.')
        return
      }
      salvarResultado(dados)
    } catch {
      if (!controle.signal.aborted) setErro('Não foi possível conectar à API. Tente novamente.')
    } finally {
      if (!controle.signal.aborted) setCarregando(false)
    }
  }

  async function buscarSugestoes() {
    cancelarConsulta()
    const [ano, numeroDoMes] = mes.split('-')
    const parametros = new URLSearchParams({ ano, mes: numeroDoMes })
    const controle = new AbortController()
    consultaAtual.current = controle
    setRevisaoSugestoes({ carregando: true })

    try {
      const resposta = await fetch(`/sugestoes-categoria?${parametros}`, {
        method: 'POST',
        signal: controle.signal,
      })
      const dados = await resposta.json().catch(() => null)
      if (controle.signal.aborted) return
      if (!resposta.ok || !Array.isArray(dados?.sugestoes)) {
        setRevisaoSugestoes({
          erro: typeof dados?.detail === 'string'
            ? dados.detail
            : 'Não foi possível buscar sugestões. Tente novamente.',
        })
        return
      }
      setRevisaoSugestoes({ itens: dados.sugestoes })
    } catch {
      if (!controle.signal.aborted) {
        setRevisaoSugestoes({ erro: 'Não foi possível conectar à API. Tente novamente.' })
      }
    }
  }

  async function salvarCategoria(edicao) {
    cancelarConsulta()
    const controle = new AbortController()
    consultaAtual.current = controle
    setCarregando(true)

    try {
      const resposta = await fetch(`/gastos/${edicao.id}/categoria`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoria: edicao.categoria }),
        signal: controle.signal,
      })
      const dados = await resposta.json().catch(() => null)
      if (controle.signal.aborted) return
      if (!resposta.ok || dados?.atualizados !== 1) {
        return typeof dados?.detail === 'string'
          ? dados.detail
          : 'Não foi possível salvar a categoria. Tente novamente.'
      }
      await consultar(mes)
    } catch {
      if (!controle.signal.aborted) return 'Não foi possível conectar à API. Tente novamente.'
    } finally {
      if (!controle.signal.aborted) setCarregando(false)
    }
  }

  async function aplicarSugestoes() {
    const itens = revisaoSugestoes.itens
    consultaAtual.current?.abort()
    const controle = new AbortController()
    consultaAtual.current = controle
    setRevisaoSugestoes({ itens, salvando: true })

    try {
      const resposta = await fetch('/categorias', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(itens),
        signal: controle.signal,
      })
      const dados = await resposta.json().catch(() => null)
      if (controle.signal.aborted) return
      if (!resposta.ok || dados?.atualizados !== itens.length) {
        setRevisaoSugestoes({
          itens,
          erro: typeof dados?.detail === 'string'
            ? dados.detail
            : 'Não foi possível aplicar as sugestões. Tente novamente.',
        })
        return
      }
      await consultar(mes)
    } catch {
      if (!controle.signal.aborted) {
        setRevisaoSugestoes({ itens, erro: 'Não foi possível conectar à API. Tente novamente.' })
      }
    }
  }

  function alterarSugestao(id, categoria) {
    setRevisaoSugestoes((atual) => ({
      ...atual,
      itens: atual.itens.map((item) =>
        item.id === id ? { ...item, categoria } : item
      ),
    }))
  }

  function descartarSugestao(id) {
    setRevisaoSugestoes((atual) => {
      const itens = atual.itens.filter((item) => item.id !== id)
      return itens.length ? { ...atual, itens } : null
    })
  }

  function analisar(evento) {
    evento.preventDefault()
    if (mes) consultar(mes, mesComparacao, modoExemplo, arquivo)
  }

  function usarExemplo() {
    limparResposta()
    setModoExemplo(true)
    setImportacao(null)
    setMes(mesExemplo)
    const segundoMes = mesComparacao && mesComparacao !== mesExemplo ? mesComparacao : penultimoMesExemplo
    if (emComparacao && modoComparacao === 'mes-a-mes') setMesComparacao(segundoMes)
    consultar(mesExemplo, segundoMes, true)
  }

  return (
    <main className="pagina">
      <header className="cabecalho">
        <h1>Organizador <em>de gastos</em></h1>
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
                onChange={() => {
                  cancelarConsulta()
                  setAba(valor)
                }}
              />
              <span>{rotulo}</span>
            </label>
          ))}
        </fieldset>
      </header>

      <div className={emComparacao ? 'painel painel-comparar' : 'painel'}>
        <form onSubmit={analisar} className="consulta">
          <fieldset disabled={carregando}>
            <legend className="somente-leitor">Consultar despesas</legend>
            <div className="campos-consulta">
              <div>
                <label htmlFor="arquivo">Arquivo CSV</label>
                <div className="seletor-arquivo">
                  <span className="icone-upload" aria-hidden="true" />
                  <span className="nome-arquivo" id="nome-arquivo">{arquivo?.name ?? (modoExemplo ? nomeExemplo : 'Escolher arquivo')}</span>
                  <input
                    id="arquivo"
                    name="arquivo"
                    type="file"
                    accept=".csv,text/csv"
                    aria-describedby={arquivo || modoExemplo ? 'nome-arquivo' : undefined}
                    ref={campoArquivo}
                    onChange={(evento) => {
                      setArquivo(evento.target.files[0] ?? null)
                      setModoExemplo(false)
                      setImportacao(null)
                      limparResposta()
                    }}
                  />
                </div>
                <a className="csv-exemplo" href={urlExemplo} download={nomeExemplo}>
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
                        limparComparacao()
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
                          limparComparacao()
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
                          limparComparacao()
                        }}
                        required
                      />
                    </div>
                  )}
                </div>
              )}

              <button type="submit" disabled={carregando}>
                {carregando ? 'Consultando…' : arquivo ? 'Importar CSV' : emComparacao ? 'Comparar meses' : 'Consultar mês'}
              </button>
            </div>
          </fieldset>
          {erro && <p className="erro" role="alert">{erro}</p>}
        </form>
      </div>

      <div role="status" className={carregando ? 'status-consulta' : 'somente-leitor'}>
        {carregando ? 'Analisando lançamentos…' : resultado && 'Consulta concluída.'}
      </div>
      {modoExemplo && (
        <p className="status-consulta">
          Dados de exemplo ·{' '}
          <button type="button" className="limpar-filtro" onClick={() => {
            limparResposta()
            setModoExemplo(false)
          }}>
            Voltar ao histórico
          </button>
        </p>
      )}
      {importacao && (
        <>
          <p className="status-consulta" role="status">
            {importacao.importado ? 'CSV incluído no histórico.' : 'Esse CSV já está no histórico.'}
          </p>
          <AvisosImportacao erros={importacao.erros} />
        </>
      )}
      {!arquivo && !modoExemplo && !resultado && !carregando && !erro && !importacao && <Exemplo onUsar={usarExemplo} />}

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
          <Indicadores resumo={resumo} mes={mes} />
          {podeSugerirCategorias && (
            <div>
              <button
                type="button"
                className="usar-exemplo"
                onClick={buscarSugestoes}
                disabled={carregando || revisaoSugestoes?.carregando || revisaoSugestoes?.salvando}
              >
                {revisaoSugestoes?.carregando ? 'Buscando sugestões…' : 'Sugerir categorias'}
              </button>
              <p role="status">
                {revisaoSugestoes?.erro || (revisaoSugestoes?.itens && (
                  revisaoSugestoes.itens.length
                    ? `Sugestões encontradas: ${revisaoSugestoes.itens.length}.`
                    : 'Nenhuma sugestão encontrada.'
                ))}
              </p>
              {revisaoSugestoes?.itens?.length > 0 && (
                <>
                  <ul>
                    {revisaoSugestoes.itens.map((sugestao) => {
                      const gasto = resumo.lancamentos.find(
                        (item) => item.id === sugestao.id
                      )
                      const descricao = gasto?.descricao ?? `Gasto ${sugestao.id}`

                      return (
                        <li key={sugestao.id}>
                          {descricao}{' — '}
                          <select
                            aria-label={`Categoria de ${descricao}`}
                            value={sugestao.categoria}
                            disabled={revisaoSugestoes.salvando}
                            onChange={(evento) => alterarSugestao(sugestao.id, evento.target.value)}
                          >
                            {categoriasDisponiveis.map((categoria) => (
                              <option key={categoria} value={categoria}>
                                {categoria}
                              </option>
                            ))}
                          </select>{' '}
                          <button
                            type="button"
                            className="limpar-filtro"
                            onClick={() => descartarSugestao(sugestao.id)}
                            disabled={revisaoSugestoes.salvando}
                            aria-label="Descartar sugestão"
                          >
                            ×
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <button
                    type="button"
                    className="usar-exemplo"
                    onClick={aplicarSugestoes}
                    disabled={revisaoSugestoes.salvando}
                  >
                    {revisaoSugestoes.salvando ? 'Aplicando…' : 'Aplicar sugestões'}
                  </button>
                </>
              )}
            </div>
          )}
          <AvisosImportacao erros={resumo.erros} />
          <div className="detalhes-resumo">
            <GraficoCategorias
              subtotais={resumo.totais_por_categoria}
              total={resumo.total_em_centavos}
              tipo={tipoGrafico}
              onTipoChange={setTipoGrafico}
              categoriaSelecionada={categoriaSelecionada}
              onSelecionarCategoria={selecionarCategoria}
            />
            <TabelaLancamentos
              lancamentos={resumo.lancamentos}
              categoriaSelecionada={categoriaSelecionada}
              onLimparCategoria={() => setCategoriaSelecionada(null)}
              onSalvarCategoria={salvarCategoria}
            />
          </div>
        </>
      )}
    </main>
  )
}
