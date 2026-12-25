export const LIMITE = 25
export const POR_AREA = 5
const DIA = 864e5

// data próxima primeiro, depois o mais alimentado, depois o mais recente
export function porImportancia(itens, agora = Date.now()) {
  const data = i => (i.prazo && i.prazo >= agora - 7 * DIA && i.prazo <= agora + 30 * DIA ? i.prazo : Infinity)
  const mexido = i => i.alimentado ?? i.criado
  return [...itens].sort((a, b) => (data(a) === data(b) ? 0 : data(a) - data(b)) || b.forca - a.forca || mexido(b) - mexido(a))
}

// até LIMITE mostra tudo; acima disso, só as áreas, ou uma área aberta com os mais importantes
export function escolher(todos, aberta, foco, agora) {
  if (todos.length <= LIMITE) return { modo: 'tudo', itens: todos, resto: [] }
  const seus = porImportancia(todos.filter(i => i.area === aberta), agora)
  if (!seus.length) return { modo: 'areas', itens: [], resto: [] }
  const itens = seus.slice(0, POR_AREA)
  const focado = seus.find(i => i.id === foco)
  if (focado && !itens.includes(focado)) itens.push(focado)
  return { modo: 'area', area: aberta, total: seus.length, itens, resto: seus.filter(i => !itens.includes(i)) }
}
