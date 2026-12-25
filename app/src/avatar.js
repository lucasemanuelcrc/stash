// Foto de perfil do Stash: fica na pasta privada do próprio usuário. Sem uma, mostra a do Wallet, só lendo.
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const PASTA = 'stash-cofre'
const ok = ({ data, error }) => {
  if (error) throw error
  return data
}
// nome com a hora: a nova entra antes de a antiga sair, e o navegador não mostra a do cache
const minhas = async uid => ok(await supabase.storage.from(PASTA).list(uid, { search: 'avatar-', sortBy: { column: 'name', order: 'desc' } })).map(f => `${uid}/${f.name}`)

async function quadrada(arquivo) {
  const imagem = await createImageBitmap(arquivo)
  const lado = Math.min(imagem.width, imagem.height)
  const tela = document.createElement('canvas')
  tela.width = tela.height = Math.min(512, lado)
  tela.getContext('2d').drawImage(imagem, (imagem.width - lado) / 2, (imagem.height - lado) / 2, lado, lado, 0, 0, tela.width, tela.height)
  return new Promise((certo, errado) => tela.toBlob(b => (b ? certo(b) : errado(new Error('imagem'))), 'image/jpeg', 0.85))
}

export function useFoto(uid) {
  const [foto, setFoto] = useState({ url: null, minha: false })
  const [versao, setVersao] = useState(0)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    if (!supabase || !uid) return
    let saiu = false
    let url
    ;(async () => {
      const [minha] = await minhas(uid)
      const { data } = await supabase.storage.from(minha ? PASTA : 'avatars').download(minha ?? `${uid}/avatar`)
      if (saiu) return
      url = data && URL.createObjectURL(data)
      setFoto({ url, minha: !!minha })
    })().catch(() => {}) // sem rede ou sem foto: fica a inicial
    return () => {
      saiu = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [uid, versao])

  async function mudar(fazer) {
    setAviso('Salvando a foto…')
    try {
      await fazer()
      setAviso('')
      setVersao(v => v + 1)
    } catch {
      setAviso('Não consegui salvar a foto. Use uma imagem JPG, PNG ou WEBP e verifique a conexão.')
    }
  }
  const trocar = arquivo => mudar(async () => {
    const nova = await quadrada(arquivo)
    const antigas = await minhas(uid)
    ok(await supabase.storage.from(PASTA).upload(`${uid}/avatar-${Date.now()}`, nova, { contentType: 'image/jpeg' }))
    if (antigas.length) ok(await supabase.storage.from(PASTA).remove(antigas))
  })
  const tirar = () => mudar(async () => ok(await supabase.storage.from(PASTA).remove(await minhas(uid))))

  return { ...foto, aviso, trocar, tirar }
}
