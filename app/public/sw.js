// O que vem do "Compartilhar" chega no endereço. A página é pedida sem ele, para o texto não sair do aparelho.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.mode === 'navigate' && u.pathname === '/' && u.search) e.respondWith(fetch('/'))
})
