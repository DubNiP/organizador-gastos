import { useRef, useState } from 'react'
import { formatoReal, formatarData, normalizarBusca } from './formatos'

const categoriasDisponiveis = [
  'Alimentação',
  'Transporte',
  'Moradia e contas',
  'Saúde',
  'Educação',
  'Lazer',
  'Sem categoria',
]

function SeletorCategoria({ rotulo, valor, desabilitado, onAlterar, autoFocus = false }) {
  return (
    <select
      autoFocus={autoFocus}
      className="selecao-categoria"
      aria-label={rotulo}
      value={valor}
      disabled={desabilitado}
      onChange={(evento) => onAlterar(evento.target.value)}
    >
      {categoriasDisponiveis.map((categoria) => (
        <option key={categoria} value={categoria}>{categoria}</option>
      ))}
    </select>
  )
}

export function RevisaoCategorias({
  revisao, lancamentos, carregando, onBuscar, onAlterar, onDescartar, onAplicar, onFechar,
}) {
  const sugestoes = revisao?.itens ?? []
  const pendentes = lancamentos.filter((gasto) => gasto.categoria === 'Sem categoria')
  const porId = new Map(pendentes.map((gasto) => [gasto.id, gasto]))
  const bloqueada = carregando || revisao?.salvando
  let mensagem = pendentes.length === 1 ? '1 lançamento sem categoria.' : `${pendentes.length} lançamentos sem categoria.`
  if (revisao?.itens) {
    mensagem = sugestoes.length === 1 ? '1 sugestão para revisar.' : `${sugestoes.length} sugestões para revisar.`
    if (!sugestoes.length) mensagem = 'Nenhuma sugestão encontrada. Você pode editar a categoria na tabela.'
  }

  return (
    <section className="revisao-categorias" aria-labelledby="titulo-revisao">
      <header className="cabecalho-revisao">
        <div>
          <h2 id="titulo-revisao">Revisão de categorias</h2>
          <p className="status-revisao" role="status">{revisao?.erro || mensagem}</p>
        </div>
        {sugestoes.length ? (
          <button type="button" className="limpar-filtro" onClick={onFechar} disabled={bloqueada}>
            Descartar todas
          </button>
        ) : (
          <button type="button" className="botao-secundario" onClick={onBuscar} disabled={bloqueada || revisao?.carregando}>
            {revisao?.carregando ? 'Buscando sugestões…' : 'Sugerir categorias'}
          </button>
        )}
      </header>
      {sugestoes.length > 0 && (
        <>
          <ul className="lista-sugestoes">
            {sugestoes.map(({ id, categoria }) => {
              const gasto = porId.get(id)
              const detalhe = `${formatarData(gasto.data)} · ${formatoReal.format(gasto.valor_em_centavos / 100)}`
              return (
                <li key={id}>
                  <span className="descricao-sugestao">
                    {gasto.descricao}
                    <small>{detalhe}</small>
                  </span>
                  <SeletorCategoria
                    rotulo={`Categoria sugerida para ${gasto.descricao}, ${detalhe}`}
                    valor={categoria}
                    desabilitado={bloqueada}
                    onAlterar={(valor) => onAlterar(id, valor)}
                  />
                  <button
                    type="button"
                    className="descartar-sugestao"
                    title="Descartar sugestão"
                    onClick={() => onDescartar(id)}
                    disabled={bloqueada}
                    aria-label={`Descartar sugestão para ${gasto.descricao}, ${detalhe}`}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="usar-exemplo" onClick={onAplicar} disabled={bloqueada}>
            {revisao.salvando ? 'Aplicando…' : 'Aplicar sugestões'}
          </button>
        </>
      )}
    </section>
  )
}

export function AvisosImportacao({ erros }) {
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

export function TabelaLancamentos({
  lancamentos,
  titulo = 'Lançamentos do mês',
  categoriaSelecionada,
  onLimparCategoria,
  onSalvarCategoria,
  bloqueada = false,
}) {
  const [busca, setBusca] = useState('')
  const termo = normalizarBusca(busca)
  const temFiltros = Boolean(categoriaSelecionada || termo)
  const itensVisiveis = lancamentos.filter((item) =>
    (!categoriaSelecionada || item.categoria === categoriaSelecionada)
    && normalizarBusca(item.descricao).includes(termo))
  const subtotal = itensVisiveis.reduce((soma, item) => soma + item.valor_em_centavos, 0)

  return (
    <section id="lancamentos-do-mes" className="lancamentos" aria-labelledby="titulo-lancamentos">
      <div className="cabecalho-lancamentos">
        <h2 id="titulo-lancamentos">{titulo}</h2>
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
              {' · '}<strong>{formatoReal.format(subtotal / 100)}</strong>
            </>
          )}
        </p>
        {categoriaSelecionada && (
          <button type="button" className="limpar-filtro" onClick={onLimparCategoria}>
            Limpar categoria
          </button>
        )}
      </div>
      {itensVisiveis.length === 0 ? (
        <p className="vazio">
          {lancamentos.length ? 'Nenhum lançamento corresponde aos filtros.' : 'Nenhum lançamento neste mês.'}
        </p>
      ) : (
        <ListaPaginada
          key={`${categoriaSelecionada ?? ''}:${termo}`}
          itens={itensVisiveis}
          onSalvarCategoria={onSalvarCategoria}
          bloqueada={bloqueada}
        />
      )}
    </section>
  )
}

const linhasPorPagina = 50

function Paginacao({ pagina, total, onMudar }) {
  if (total <= linhasPorPagina) return null
  const paginas = Math.ceil(total / linhasPorPagina)

  return (
    <div className="paginacao">
      <button type="button" className="botao-secundario" disabled={pagina === 0} onClick={() => onMudar(pagina - 1)}>
        Anterior
      </button>
      <select aria-label="Faixa de lançamentos" value={pagina} onChange={(evento) => onMudar(Number(evento.target.value))}>
        {Array.from({ length: paginas }, (_, indice) => {
          const inicio = indice * linhasPorPagina
          return (
            <option key={indice} value={indice}>
              {inicio + 1} a {Math.min(inicio + linhasPorPagina, total)} de {total}
            </option>
          )
        })}
      </select>
      <button type="button" className="botao-secundario" disabled={pagina + 1 === paginas} onClick={() => onMudar(pagina + 1)}>
        Próxima
      </button>
    </div>
  )
}

function ListaPaginada({ itens, onSalvarCategoria, bloqueada }) {
  const [indice, setIndice] = useState(0)
  const [edicao, setEdicao] = useState(null)
  const lista = useRef(null)
  const pagina = Math.min(indice, Math.ceil(itens.length / linhasPorPagina) - 1)
  const inicio = pagina * linhasPorPagina
  const paginaAtual = itens.slice(inicio, inicio + linhasPorPagina)

  function mudarPagina(novaPagina) {
    setIndice(novaPagina)
    setEdicao(null)
    if (lista.current.getBoundingClientRect().top < 0) {
      lista.current.scrollIntoView({ block: 'start' })
      lista.current.focus({ preventScroll: true })
    }
  }

  async function confirmarEdicao() {
    setEdicao({ ...edicao, salvando: true, erro: '' })
    const mensagem = await onSalvarCategoria(edicao)
    setEdicao(mensagem ? { ...edicao, erro: mensagem } : null)
  }

  const navegacao = <Paginacao pagina={pagina} total={itens.length} onMudar={mudarPagina} />

  return (
    <div className="lista-lancamentos" ref={lista} tabIndex={-1}>
      {navegacao}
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
          {paginaAtual.map((item, indice) => (
            <tr key={item.id ?? indice}>
              <td className="descricao">{item.descricao}</td>
              <td className="data">{formatarData(item.data)}</td>
              <td className="categoria">
                {edicao && edicao.id === item.id ? (
                  <div className="editor-categoria">
                    <SeletorCategoria
                      autoFocus
                      rotulo={`Categoria de ${item.descricao}`}
                      valor={edicao.categoria}
                      desabilitado={bloqueada || edicao.salvando}
                      onAlterar={(categoria) => setEdicao({ ...edicao, categoria, erro: '' })}
                    />
                    <div className="acoes-edicao">
                      <button type="button" className="botao-salvar" onClick={confirmarEdicao} disabled={bloqueada || edicao.salvando}>
                        {edicao.salvando ? 'Salvando…' : 'Salvar'}
                      </button>
                      <button type="button" className="botao-secundario" onClick={() => setEdicao(null)} disabled={edicao.salvando}>
                        Cancelar
                      </button>
                    </div>
                    {edicao.erro && <p role="alert">{edicao.erro}</p>}
                  </div>
                ) : onSalvarCategoria && Number.isInteger(item.id) ? (
                  <button
                    type="button"
                    className="trocar-categoria"
                    aria-label={`Editar categoria de ${item.descricao}, atual: ${item.categoria}`}
                    title="Editar categoria"
                    onClick={() => setEdicao({ id: item.id, categoria: item.categoria })}
                    disabled={bloqueada || edicao?.salvando}
                  >
                    {item.categoria}
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                      <path d="m14.5 5.5 4 4M4 20l4.6-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z" />
                    </svg>
                  </button>
                ) : (
                  <span>{item.categoria}</span>
                )}
              </td>
              <td className="valor">{formatoReal.format(item.valor_em_centavos / 100)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {navegacao}
    </div>
  )
}
