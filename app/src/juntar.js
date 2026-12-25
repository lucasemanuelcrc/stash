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
