// Cartão de confirmação do site, no lugar do confirm() do navegador. Resolve true só no botão da ação.
export function confirmar(titulo, texto, acao, desenho = '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5"/>') {
  const caixa = document.createElement('dialog')
  caixa.className = 'pergunta painel'
  caixa.setAttribute('role', 'alertdialog')
  caixa.setAttribute('aria-labelledby', 'pergunta-titulo')
  caixa.setAttribute('aria-describedby', 'pergunta-texto')
  caixa.innerHTML = `<span class="bolha" aria-hidden="true"><svg viewBox="0 0 24 24">${desenho}</svg></span>
    <h2 id="pergunta-titulo"></h2><p id="pergunta-texto"></p>
    <form method="dialog"><button class="item sel" autofocus>Cancelar</button><button class="item perigo" value="sim"></button></form>`
  // textContent: o texto vem do que foi guardado, nunca entra como HTML
  caixa.querySelector('h2').textContent = titulo
  caixa.querySelector('p').textContent = texto
  caixa.querySelector('.perigo').textContent = acao
  // com chaves: devolver false aqui cancelaria o clique dos botões
  caixa.onclick = e => { if (e.target === caixa) caixa.close() }
  document.body.append(caixa)
  caixa.showModal()
  return new Promise(resolver => {
    caixa.onclose = () => {
      caixa.remove()
      resolver(caixa.returnValue === 'sim')
    }
  })
}
