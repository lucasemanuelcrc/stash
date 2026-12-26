export const versao = i => i.mudou ?? i.criado

// Excluir de vez apaga o conteúdo e deixa só a marca: sem ela, outro navegador traria o item de volta.
export const excluido = (i, agora = Date.now()) => ({ id: i.id, criado: i.criado, mudou: agora, arquivado: true, apagado: true })

// números do Perfil; o que foi excluído não conta
export function resumo(itens) {
  const meus = itens.filter(i => !i.apagado)
  const ativos = meus.filter(i => !i.arquivado)
  return {
    pensamentos: ativos.length,
    areas: new Set(ativos.map(i => i.area)).size,
    dias: new Set(meus.map(i => new Date(i.criado).toDateString())).size,
    desde: meus.length ? Math.min(...meus.map(i => i.criado)) : null,
  }
}

// Une o que está no navegador com o que está na nuvem. Nenhuma linha some: arquivar e excluir são campos.
export function juntar(local, remoto) {
  const itens = new Map(remoto.itens.map(i => [i.id, i]))
  for (const i of local.itens) {
    const r = itens.get(i.id)
    if (!r || versao(i) > versao(r)) itens.set(i.id, i)
  }
  return {
    itens: [...itens.values()].sort((a, b) => a.criado - b.criado),
    // shortcut: nas preferências a nuvem vence; guardar a data de cada uma se houver edição sem internet.
    aprendido: { ...local.aprendido, ...remoto.prefs?.aprendido },
    km: remoto.prefs?.km ?? local.km,
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// o arquivo vem de fora: só entra o que o banco aceita, senão um item ruim travaria a sincronização
const valido = i => !!i && typeof i === 'object' && typeof i.id === 'string' && UUID.test(i.id) && Number.isFinite(i.criado)
  && typeof i.texto === 'string' && typeof i.area === 'string' && !i.apagado && new TextEncoder().encode(JSON.stringify(i)).length < 12000

export function lerCopia(texto) {
  try {
    const c = JSON.parse(texto)
    if (!Array.isArray(c?.itens)) return null
    const itens = c.itens.filter(valido)
    const aprendido = Object.fromEntries(Object.entries(c.aprendido ?? {}).filter(([, v]) => typeof v === 'string'))
    return itens.length ? { itens, aprendido, km: Number.isFinite(c.km) ? c.km : null } : null
  } catch {
    return null
  }
}

// traz de volta o que sumiu ou foi excluído; o que está vivo hoje não é sobrescrito
export const quantosVoltam = (atuais, copia) => {
  const vivos = new Set(atuais.filter(i => !i.apagado).map(i => i.id))
  return copia.itens.filter(i => !vivos.has(i.id))
}

export function recuperarCopia(db, copia, agora = Date.now()) {
  const itens = new Map(db.itens.map(i => [i.id, i]))
  for (const i of quantosVoltam(db.itens, copia)) itens.set(i.id, { ...i, mudou: agora })
  return { itens: [...itens.values()].sort((a, b) => a.criado - b.criado), aprendido: { ...copia.aprendido, ...db.aprendido }, km: db.km ?? copia.km }
}
