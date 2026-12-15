import { useEffect, useRef, useState } from 'react'
import ComparacaoMensal from './ComparacaoMensal'
import Importacoes, { ComprovanteImportacao } from './Importacoes'
import { AvisosImportacao, RevisaoCategorias, TabelaLancamentos } from './Lancamentos'
import { formatoReal, formatoMes, formatoPercentual, formatarData } from './formatos'
import csvExemplo from '../public/gastos-exemplo.csv?raw'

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

const abas = [
  ['resumo', 'Resumo'],
  ['comparar', 'Comparar'],
  ['importacoes', 'Importações'],
]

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

function idsPendentes(lancamentos) {
  return new Set(lancamentos.filter((gasto) => gasto.categoria === 'Sem categoria').map((gasto) => gasto.id))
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
  const [importacaoAberta, setImportacaoAberta] = useState(null)
  const [linhasRejeitadas, setLinhasRejeitadas] = useState([])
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
    setLinhasRejeitadas([])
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

  async function consultar(periodo, {
    segundoMes = mesComparacao,
    exemplo = modoExemplo,
    arquivoSelecionado = null,
    destino = aba,
    manterFiltros = false,
    sugestoesRestantes = [],
  } = {}) {
    cancelarConsulta()
    const [ano, numeroDoMes] = periodo.split('-')
    const parametros = new URLSearchParams({ ano, mes: numeroDoMes })
    if (destino === 'comparar') {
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
    const salvarResultado = destino === 'comparar' ? setComparacao : setResumo
    if (!manterFiltros) {
      salvarResultado(null)
      setCategoriaSelecionada(null)
    }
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
          setLinhasRejeitadas(dados.erros ?? [])
          return
        }
        setImportacao(dados)
        setArquivo(null)
        campoArquivo.current.value = ''
        if (dados.arquivada) return
      }

      const opcoes = { signal: controle.signal }
      if (exemplo) {
        const corpo = new FormData()
        corpo.append('arquivo', new File([csvExemplo], nomeExemplo, { type: 'text/csv' }))
        opcoes.method = 'POST'
        opcoes.body = corpo
      }
      const resposta = await fetch(`/${destino}?${parametros}`, opcoes)
      const dados = await resposta.json().catch(() => null)
      if (controle.signal.aborted) return
      if (!resposta.ok || !dados) {
        salvarResultado(null)
        setErro(typeof dados?.detail === 'string'
          ? dados.detail
          : 'O serviço de análise não respondeu. Tente novamente.')
        return
      }
      salvarResultado(dados)
      if (sugestoesRestantes.length) {
        const pendentes = idsPendentes(dados.lancamentos)
        const itens = sugestoesRestantes.filter((item) => pendentes.has(item.id))
        if (itens.length) setRevisaoSugestoes({ itens })
      }
    } catch {
      if (!controle.signal.aborted) {
        salvarResultado(null)
        setErro('Não foi possível conectar à API. Tente novamente.')
      }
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
      const pendentes = idsPendentes(resumo.lancamentos)
      if (dados.sugestoes.some((item) => !pendentes.has(item.id))) {
        setRevisaoSugestoes({ erro: 'O histórico mudou. Consulte o mês novamente para atualizar os gastos.' })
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
    consultaAtual.current?.abort()
    if (!revisaoSugestoes?.itens) setRevisaoSugestoes(null)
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
      setComparacao(null)
      const sugestoesRestantes = revisaoSugestoes?.itens?.filter((item) => item.id !== edicao.id)
      await consultar(mes, { manterFiltros: true, sugestoesRestantes })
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
      setComparacao(null)
      await consultar(mes, { manterFiltros: true })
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
    setImportacao(null)
    if (mes) consultar(mes, { arquivoSelecionado: arquivo })
  }

  function usarExemplo() {
    limparResposta()
    setModoExemplo(true)
    setImportacao(null)
    setMes(mesExemplo)
    const segundoMes = mesComparacao && mesComparacao !== mesExemplo ? mesComparacao : penultimoMesExemplo
    if (emComparacao && modoComparacao === 'mes-a-mes') setMesComparacao(segundoMes)
    consultar(mesExemplo, { segundoMes, exemplo: true })
  }

  function mudarAba(valor, origem = null) {
    cancelarConsulta()
    setImportacaoAberta(origem)
    setImportacao(null)
    setAba(valor)
  }

  function abrirMesDoArquivo(periodo) {
    limparResposta()
    setArquivo(null)
    setImportacao(null)
    setModoExemplo(false)
    setAba('resumo')
    setMes(periodo)
    consultar(periodo, { destino: 'resumo', exemplo: false })
  }

  const cabecalho = (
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
              disabled={carregando || revisaoSugestoes?.salvando}
              onChange={() => mudarAba(valor)}
            />
            <span>{rotulo}</span>
          </label>
        ))}
      </fieldset>
    </header>
  )

  if (aba === 'importacoes') {
    return (
      <main className="pagina">
        {cabecalho}
        <Importacoes inicial={importacaoAberta} onAlterar={limparResposta} onAbrirMes={abrirMesDoArquivo} />
      </main>
    )
  }

  return (
    <main className="pagina">
      {cabecalho}
      <div className={emComparacao ? 'painel painel-comparar' : 'painel'}>
        <form onSubmit={analisar} className="consulta">
          <fieldset disabled={carregando || revisaoSugestoes?.salvando}>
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
                    setImportacao(null)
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
          <AvisosImportacao erros={linhasRejeitadas} />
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
        <ComprovanteImportacao
          arquivo={importacao}
          mes={mes}
          bloqueado={carregando || revisaoSugestoes?.salvando}
          onDetalhes={() => mudarAba('importacoes', importacao)}
          onAbrirMes={abrirMesDoArquivo}
        />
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
            <RevisaoCategorias
              revisao={revisaoSugestoes}
              lancamentos={resumo.lancamentos}
              carregando={carregando}
              onBuscar={buscarSugestoes}
              onAlterar={alterarSugestao}
              onDescartar={descartarSugestao}
              onAplicar={aplicarSugestoes}
              onFechar={() => setRevisaoSugestoes(null)}
            />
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
              bloqueada={carregando || revisaoSugestoes?.salvando}
            />
          </div>
        </>
      )}
    </main>
  )
}
