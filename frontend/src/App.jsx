import { useState } from 'react'

const totaisFicticios = {
  '2026-12': 4605,
  '2026-11': 1200,
}

const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export default function App() {
  const [mes, setMes] = useState('2026-12')
  const totalFormatado = formatoReal.format(totaisFicticios[mes] / 100)

  return (
    <main className="resumo">
      <h1>Organizador de gastos</h1>
      <label htmlFor="mes">Mês do resumo</label>
      <select id="mes" value={mes} onChange={(evento) => setMes(evento.target.value)}>
        <option value="2026-12">Dezembro de 2026</option>
        <option value="2026-11">Novembro de 2026</option>
      </select>

      <div className="total" aria-live="polite">
        <span>Total de despesas</span>
        <strong>{totalFormatado}</strong>
      </div>
    </main>
  )
}
