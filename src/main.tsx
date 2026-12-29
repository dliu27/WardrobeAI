import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './styles.css'
import { WardrobeProvider } from './state.tsx'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(<WardrobeProvider><App /></WardrobeProvider>)
