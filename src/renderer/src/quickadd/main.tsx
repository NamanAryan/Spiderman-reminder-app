import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QuickAdd } from './QuickAdd'
import '../styles/base.css'
import '../styles/quickadd.css'

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <QuickAdd />
  </StrictMode>
)
