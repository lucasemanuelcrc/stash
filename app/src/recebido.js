// os arquivos que o service worker guardou ao receber um "Compartilhar"
export async function lerRecebidos(cofre = globalThis.caches) {
  if (!cofre || !(await cofre.has('stash-recebido'))) return []
  const guardados = await cofre.open('stash-recebido')
  return Promise.all((await guardados.keys()).map(async chave => {
    const r = await guardados.match(chave)
    return new File([await r.blob()], decodeURIComponent(r.headers.get('x-nome') || 'arquivo'), { type: r.headers.get('content-type') || '' })
  }))
}

export const limparRecebidos = () => globalThis.caches?.delete('stash-recebido')
