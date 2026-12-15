export const formatoReal = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

export function formatarData(data) {
  return data.split('-').reverse().join('/')
}

export function normalizarBusca(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim()
}

export const formatoPercentual = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
