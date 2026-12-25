// Foto de câmera tem vários megas; para ler um comprovante, 2000 px no lado maior bastam.
export function medidas(largura, altura, maximo = 2000) {
  const escala = Math.min(1, maximo / Math.max(largura, altura))
  return [Math.round(largura * escala), Math.round(altura * escala)]
}

// Só mexe em imagem pesada. Se não der para reduzir, segue o arquivo original.
export async function reduzir(arquivo) {
  if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type) || arquivo.size <= 1024 * 1024) return arquivo
  try {
    const imagem = await createImageBitmap(arquivo) // já vem na posição certa da foto
    const tela = document.createElement('canvas')
    ;[tela.width, tela.height] = medidas(imagem.width, imagem.height)
    const g = tela.getContext('2d')
    g.fillStyle = '#fff' // JPEG não tem transparência
    g.fillRect(0, 0, tela.width, tela.height)
    g.drawImage(imagem, 0, 0, tela.width, tela.height)
    const menor = await new Promise(ok => tela.toBlob(ok, 'image/jpeg', 0.85))
    return menor && menor.size < arquivo.size ? new File([menor], 'foto.jpg', { type: 'image/jpeg' }) : arquivo
  } catch {
    return arquivo
  }
}
