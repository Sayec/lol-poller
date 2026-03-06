import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { DDragonProvider } from './DDragonVersionContext.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DDragonProvider>
      <App />
    </DDragonProvider>
  </StrictMode>,
)
