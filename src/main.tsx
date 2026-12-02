import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { clearServiceWorkers } from './clearServiceWorkers'
import { loadVisitPixel } from './visitPixel'
import './styles.css'

void clearServiceWorkers()
loadVisitPixel('hsi-watch')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
