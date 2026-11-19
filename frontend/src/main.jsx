import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { AuthProvider } from './AuthContext.jsx'
import { LibraryProvider } from './LibraryContext.jsx'
import { LanguageProvider } from './i18n.jsx'
import { ThemeProvider } from './ThemeContext.jsx'
import './styles.css'

// PWA: регистрируем сервис-воркер — офлайн-кэш оболочки и критерий
// установки приложения (beforeinstallprompt появляется только при SW).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* установка SW необязательна: приложение работает и без неё */
    })
  })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <BrowserRouter>
            <AuthProvider>
              <LibraryProvider>
                <App />
              </LibraryProvider>
            </AuthProvider>
          </BrowserRouter>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
)
