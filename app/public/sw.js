// O que vem do "Compartilhar" do Android. Texto e link viram endereço; a página é pedida sem ele, para o
// texto não sair do aparelho. Arquivo fica guardado no próprio navegador até o app perguntar o destino.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

async function receber(pedido) {
  const dados = await pedido.formData()
  const arquivos = dados.getAll('arquivo').filter(a => typeof a !== 'string' && a.size)
  if (!arquivos.length) {
    const texto = new URLSearchParams(['titulo', 'texto', 'url'].flatMap(k => (dados.get(k) ? [[k, dados.get(k)]] : [])))
    return Response.redirect(new URL(`/?${texto}`, pedido.url), 303)
  }
  await caches.delete('stash-recebido')
  const guardados = await caches.open('stash-recebido')
  await Promise.all(arquivos.map((a, i) => guardados.put(`/recebido/${i}`, new Response(a, { headers: { 'content-type': a.type, 'x-nome': encodeURIComponent(a.name) } }))))
  return Response.redirect(new URL('/', pedido.url), 303)
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method === 'POST' && u.pathname === '/compartilhar') e.respondWith(receber(e.request))
  else if (e.request.mode === 'navigate' && u.pathname === '/' && u.search) e.respondWith(fetch('/'))
})
