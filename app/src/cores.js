// temas prontos para as áreas na Mente; cada área pega a cor seguinte da lista
export const TEMAS = [
  { id: 'stash', nome: 'Stash', cores: ['#c9d4ff', '#ffc7ec', '#e4d4ff', '#f4f5f7'] },
  { id: 'vivo', nome: 'Vivo', cores: ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7'] },
  { id: 'quente', nome: 'Quente', cores: ['#ff6b6b', '#ffa94d', '#ff9fd6', '#ffd43b', '#ff8787'] },
  { id: 'frio', nome: 'Frio', cores: ['#4dabf7', '#63e6be', '#a9b8ff', '#3bc9db', '#c9d4ff'] },
]

export const temaDe = id => TEMAS.find(t => t.id === id) ?? TEMAS[0]

export const corDaArea = (area, k, tema) => temaDe(tema).cores[k % temaDe(tema).cores.length]
