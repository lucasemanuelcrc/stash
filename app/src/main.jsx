import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import Portao from './Entrar.jsx'
import './estilo.css'

createRoot(document.getElementById('raiz')).render(<Portao><App /></Portao>)
