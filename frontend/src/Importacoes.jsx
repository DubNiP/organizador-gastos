import { useEffect, useRef, useState } from 'react'
import { AvisosImportacao, TabelaLancamentos } from './Lancamentos'
import { formatarData, formatoMes, formatoReal, normalizarBusca } from './formatos'
import './Importacoes.css'

export function ComprovanteImportacao({ arquivo, mes, bloqueado, onDetalhes, onAbrirMes }) {
  const ultimoMes = arquivo.ultima_data?.slice(0, 7)
  const quantidade = arquivo.quantidade
  let mensagem = `Esse CSV já está no histórico como ${arquivo.nome_arquivo}.`
  if (arquivo.arquivada) {
    mensagem = `Este CSV está arquivado como ${arquivo.nome_arquivo}. Restaure-o para incluir os gastos nos totais.`
  } else if (arquivo.importado) {
    mensagem = quantidade === 1 ? '1 lançamento importado.' : `${quantidade} lançamentos importados.`
  }

  return (
    <>
      <div className="mensagem-importacao" role="status">
        <span>{mensagem}</span>
        <button type="button" className="limpar-filtro" disabled={bloqueado} onClick={onDetalhes}>
          Ver importação
        </button>
        {!arquivo.arquivada && ultimoMes && ultimoMes !== mes && (
          <button type="button" className="limpar-filtro" disabled={bloqueado} onClick={() => onAbrirMes(ultimoMes)}>
            Ver {formatoMes.format(new Date(ultimoMes + '-01T12:00:00'))} no Resumo
          </button>
        )}
      </div>
      <AvisosImportacao erros={arquivo.erros} />
    </>
  )
}

function useConsulta(url) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    const controle = new AbortController()
    async function carregar() {
      try {
        const resposta = await fetch(url, { signal: controle.signal })
        if (!resposta.ok) throw new Error()
        const resultado = await resposta.json()
        if (!controle.signal.aborted) setDados(resultado)
      } catch {
        if (!controle.signal.aborted) setErro('Não foi possível consultar as importações.')
      }
    }
    carregar()
    return () => controle.abort()
  }, [url, tentativa])

  function recarregar() {
    setErro('')
    setDados(null)
    setTentativa((valor) => valor + 1)
  }

  return { dados, erro, recarregar }
}

function EstadoConsulta({ erro, recarregar }) {
  if (!erro) return <p role="status" className="status-consulta">Carregando…</p>
  return (
    <p role="alert" className="erro">
      {erro}{' '}
      <button type="button" className="limpar-filtro" onClick={recarregar}>Tentar novamente</button>
    </p>
  )
}

function DetalhesArquivo({ arquivo, onAbrirMes }) {
  const { dados, erro, recarregar } = useConsulta(`/importacoes/${arquivo.id}`)
  const [mes, setMes] = useState('')
  if (!dados) return <EstadoConsulta erro={erro} recarregar={recarregar} />

  const meses = [...new Set(dados.lancamentos.map((gasto) => gasto.data.slice(0, 7)))].reverse()
  const periodo = mes || meses[0]
  const itens = dados.lancamentos.filter((gasto) => gasto.data.startsWith(periodo))

  return (
    <>
      <AvisosImportacao erros={dados.erros} />
      {meses.length > 0 ? (
        <>
          <div className="periodo-arquivo">
            <label>
              Mês do arquivo
              <select className="selecao-categoria" value={periodo} onChange={(evento) => setMes(evento.target.value)}>
                {meses.map((chave) => (
                  <option key={chave} value={chave}>
                    {formatoMes.format(new Date(chave + '-01T12:00:00'))}
                  </option>
                ))}
              </select>
            </label>
            {!arquivo.arquivada && (
              <button type="button" className="limpar-filtro" onClick={() => onAbrirMes(periodo)}>
                Ver mês completo no Resumo
              </button>
            )}
          </div>
          <TabelaLancamentos key={periodo} titulo="Lançamentos do arquivo" lancamentos={itens} />
        </>
      ) : (
        <p className="vazio">Este arquivo não tem lançamentos válidos.</p>
      )}
    </>
  )
}

function periodoArquivo(arquivo) {
  if (!arquivo.primeira_data) return 'Sem lançamentos'
  const inicio = formatarData(arquivo.primeira_data)
  if (arquivo.primeira_data === arquivo.ultima_data) return inicio
  return `${inicio} a ${formatarData(arquivo.ultima_data)}`
}

function Confirmacao({ arquivo, onCancelar, onConcluir }) {
  const dialogo = useRef(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const acao = arquivo.arquivada ? 'Restaurar' : 'Arquivar'

  useEffect(() => {
    const janela = dialogo.current
    janela.showModal()
    return () => janela.close()
  }, [])

  async function confirmar() {
    setErro('')
    setSalvando(true)
    try {
      const resposta = await fetch(`/importacoes/${arquivo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arquivada: !arquivo.arquivada }),
      })
      if (!resposta.ok) throw new Error()
      onConcluir(arquivo)
    } catch {
      setErro('Não foi possível atualizar o histórico. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <dialog
      className="confirmacao-arquivo"
      ref={dialogo}
      aria-labelledby="titulo-confirmacao"
      aria-describedby="efeito-confirmacao"
      onCancel={(evento) => {
        evento.preventDefault()
        if (!salvando) onCancelar()
      }}
    >
      <h2 id="titulo-confirmacao">{acao} {arquivo.nome_arquivo}?</h2>
      <p className="identificacao-arquivo">Importação #{arquivo.id} · {periodoArquivo(arquivo)}</p>
      <p id="efeito-confirmacao">
        {arquivo.quantidade} {arquivo.quantidade === 1 ? 'lançamento' : 'lançamentos'} ·{' '}
        <strong>{formatoReal.format(arquivo.total_em_centavos / 100)}</strong>
      </p>
      <p>
        {arquivo.arquivada
          ? 'Os gastos voltam aos totais e às comparações com as categorias salvas.'
          : 'Os gastos saem dos totais e das comparações. Você pode restaurar o arquivo em Arquivados.'}
      </p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes-confirmacao">
        <button type="button" className="botao-secundario" onClick={onCancelar} disabled={salvando}>Cancelar</button>
        <button type="button" className="botao-salvar" onClick={confirmar} disabled={salvando}>
          {salvando ? 'Salvando…' : acao}
        </button>
      </div>
    </dialog>
  )
}

export default function Importacoes({ inicial, onAlterar, onAbrirMes }) {
  const { dados, erro, recarregar } = useConsulta('/importacoes')
  const [arquivados, setArquivados] = useState(inicial?.arquivada ?? false)
  const [aberto, setAberto] = useState(inicial?.id ?? null)
  const [busca, setBusca] = useState('')
  const [confirmacao, setConfirmacao] = useState(null)
  const [mensagem, setMensagem] = useState('')

  function concluir(arquivo) {
    setConfirmacao(null)
    setAberto(null)
    setMensagem(`${arquivo.nome_arquivo} foi ${arquivo.arquivada ? 'restaurado' : 'arquivado'}.`)
    onAlterar()
    recarregar()
  }

  const arquivos = dados?.importacoes ?? []
  const totalArquivados = arquivos.filter((item) => item.arquivada).length
  const termo = normalizarBusca(busca)
  const visiveis = arquivos.filter((item) =>
    item.arquivada === arquivados && normalizarBusca(item.nome_arquivo).includes(termo))

  return (
    <section className="importacoes" aria-labelledby="titulo-importacoes">
      <div className="titulo-importacoes">
        <h2 id="titulo-importacoes">Arquivos importados</h2>
        <label>
          <span className="somente-leitor">Buscar arquivo</span>
          <input
            type="search"
            placeholder="Buscar arquivo"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </label>
      </div>
      <fieldset className="seletor-grafico">
        <legend className="somente-leitor">Situação dos arquivos</legend>
        {[false, true].map((valor) => (
          <label key={String(valor)}>
            <input
              type="radio"
              name="situacao"
              className="somente-leitor"
              checked={arquivados === valor}
              onChange={() => {
                setArquivados(valor)
                setAberto(null)
                setMensagem('')
              }}
            />
            <span>{valor ? 'Arquivados' : 'Ativos'}{dados && ` (${valor ? totalArquivados : arquivos.length - totalArquivados})`}</span>
          </label>
        ))}
      </fieldset>
      {mensagem && <p className="status-consulta" role="status">{mensagem}</p>}
      {!dados && <EstadoConsulta erro={erro} recarregar={recarregar} />}
      {dados && visiveis.length === 0 && (
        <p role="status" className="vazio">
          {termo ? 'Nenhum arquivo corresponde à busca.' : arquivados
            ? 'Nenhum arquivo arquivado.'
            : 'Nenhum arquivo ativo. Importe um CSV na aba Resumo.'}
        </p>
      )}
      {visiveis.length > 0 && (
        <ul className="lista-arquivos">
          {visiveis.map((arquivo) => {
            const expandido = arquivo.id === aberto
            const acao = arquivo.arquivada ? 'Restaurar' : 'Arquivar'
            return (
              <li key={arquivo.id}>
                <div className="linha-arquivo">
                  <button
                    type="button"
                    className="abrir-arquivo"
                    aria-expanded={expandido}
                    aria-controls={`arquivo-${arquivo.id}`}
                    onClick={() => setAberto(expandido ? null : arquivo.id)}
                  >
                    <span>{arquivo.nome_arquivo}</span>
                    <small>Importação #{arquivo.id}</small>
                  </button>
                  <span className="datas-arquivo">{periodoArquivo(arquivo)}</span>
                  <span className="contagem-arquivo">
                    {arquivo.quantidade} {arquivo.quantidade === 1 ? 'lançamento' : 'lançamentos'}
                    {arquivo.rejeitadas > 0 && (
                      <small>{arquivo.rejeitadas} {arquivo.rejeitadas === 1 ? 'linha rejeitada' : 'linhas rejeitadas'}</small>
                    )}
                  </span>
                  <strong className="total-arquivo">{formatoReal.format(arquivo.total_em_centavos / 100)}</strong>
                  <button
                    type="button"
                    className="botao-secundario"
                    aria-label={`${acao} ${arquivo.nome_arquivo}, importação ${arquivo.id}`}
                    onClick={() => setConfirmacao(arquivo)}
                  >
                    {acao}
                  </button>
                </div>
                <div id={`arquivo-${arquivo.id}`} className="detalhes-arquivo" hidden={!expandido}>
                  {expandido && <DetalhesArquivo arquivo={arquivo} onAbrirMes={onAbrirMes} />}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {confirmacao && (
        <Confirmacao arquivo={confirmacao} onCancelar={() => setConfirmacao(null)} onConcluir={concluir} />
      )}
    </section>
  )
}
