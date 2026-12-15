import { formatoMes, formatoPercentual, formatoReal } from './formatos'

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

function VariacaoCategorias({ base, referencia, metrica, nomeBase, nomeReferencia }) {
  const nomes = new Set([...Object.keys(base.por_categoria), ...Object.keys(referencia.por_categoria)])
  const linhas = [...nomes].map((nome) => {
    const antes = base.por_categoria[nome]?.[metrica] ?? 0
    const depois = referencia.por_categoria[nome]?.[metrica] ?? 0
    return { nome, antes, depois, diferenca: depois - antes }
  })
  linhas.sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca) || a.nome.localeCompare(b.nome, 'pt-BR'))

  function formatar(valor) {
    return metrica === 'quantidade' ? String(valor) : formatoReal.format(valor / 100)
  }

  function diferenca(valor) {
    return valor > 0 ? `+${formatar(valor)}` : formatar(valor)
  }

  return (
    <table className="variacao-categorias">
      <caption>{metrica === 'quantidade' ? 'Compras por categoria' : 'Variação por categoria'}</caption>
      <thead>
        <tr>
          <th scope="col">Categoria</th>
          <th scope="col">{nomeBase}</th>
          <th scope="col">{nomeReferencia}</th>
          <th scope="col">Diferença</th>
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={linha.nome}>
            <th scope="row">{linha.nome}</th>
            <td data-periodo={nomeBase}>{formatar(linha.antes)}</td>
            <td data-periodo={nomeReferencia}>{formatar(linha.depois)}</td>
            <td>{diferenca(linha.diferenca)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td data-periodo={nomeBase}>{formatar(base[metrica])}</td>
          <td data-periodo={nomeReferencia}>{formatar(referencia[metrica])}</td>
          <td>{diferenca(referencia[metrica] - base[metrica])}</td>
        </tr>
      </tfoot>
    </table>
  )
}

function chaveMes(item) {
  return `${String(item.ano).padStart(4, '0')}-${String(item.mes).padStart(2, '0')}`
}

export default function ComparacaoMensal({ meses: resultado, referencia, tipo, metrica, onTipoChange, onMetricaChange }) {
  // No confronto entre dois meses, a referência pode ser o mês mais antigo.
  const meses = resultado.length === 2 && chaveMes(resultado[0]) === referencia
    ? [resultado[1], resultado[0]]
    : resultado
  const porQuantidade = metrica === 'quantidade'
  const maiorValor = Math.max(0, ...meses.map((item) => item[metrica]))
  const passo = passoDaEscala(maiorValor)
  const topo = passo * 2
  const periodos = meses.map(chaveMes)
  const pontos = meses.map((item, indice) => ({
    x: ((indice + 0.5) / meses.length) * 100,
    y: item.quantidade > 0 ? 100 - (item[metrica] / topo) * 100 : null,
  }))

  const referenciaComDados = meses.at(-1)
  const base = meses[0]
  const podeComparar = referenciaComDados.quantidade > 0 && base.quantidade > 0
  const nomeBase = formatoMes.format(new Date(periodos[0] + '-01T12:00:00'))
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
      <div
        className="painel-meses"
        role="region"
        aria-label="Gráfico da comparação mensal"
        data-longo={meses.length > 8 || undefined}
      >
        <div
          key={`${tipo}:${metrica}`}
          data-intervalo={meses.length > 3 || undefined}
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
              <div className="meses-eixo" aria-hidden="true">
                {periodos.map((periodo) => <span key={periodo}>{periodo.slice(-2)}</span>)}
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
      {podeComparar && (
        <VariacaoCategorias
          key={metrica}
          base={base}
          referencia={referenciaComDados}
          metrica={metrica}
          nomeBase={nomeBase}
          nomeReferencia={nomeReferencia}
        />
      )}
    </section>
  )
}
