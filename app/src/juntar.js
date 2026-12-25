export const versao = i => i.mudou ?? i.criado

// Une o que está no navegador com o que está na nuvem. Nada é apagado: arquivar é só um campo.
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
