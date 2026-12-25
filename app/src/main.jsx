import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Portao from './Entrar.jsx'
import './estilo.css'

// necessário para instalar no celular e para o "Compartilhar" não mandar o texto ao servidor
navigator.serviceWorker?.register('/sw.js')

createRoot(document.getElementById('raiz')).render(<Portao><App /></Portao>)
