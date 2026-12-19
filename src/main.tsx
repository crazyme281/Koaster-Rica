
import React from 'react'
import { createRoot } from 'react-dom/client'

import '@ionic/react/css/core.css'
import '@ionic/react/css/normalize.css'
import '@ionic/react/css/structure.css'

import './styles/global.css'
import './styles/public.css'
import './styles/auth.css'
import './styles/app.css'
import './styles/manuscript.css'
import './styles/portal.css'

import App from './App'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
