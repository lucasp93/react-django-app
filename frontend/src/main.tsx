import React from 'react'
import ReactDom from 'react-dom/client'
import GlobalStyles from '@mui/material/GlobalStyles'
import { StyledEngineProvider } from '@mui/material/styles'
import './index.css'
import './i18n'
import App from './App.js'

ReactDom.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* Puts MUI's styles between Tailwind's reset and its utilities, so that
        Tailwind classes can restyle MUI components. */}
    <StyledEngineProvider enableCssLayer>
      <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
      <App />
    </StyledEngineProvider>
  </React.StrictMode>,
)
