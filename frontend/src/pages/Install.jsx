import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../i18n.jsx'
import {
  BrandMark,
  IconCheck,
  IconDots,
  IconInstall,
  IconLaptop,
  IconPhone,
  IconShare,
  IconWifi
} from '../components/icons.jsx'

/**
 * Инфографика «Как добавить AutoRent KZ на ноутбук и смартфон»:
 * две стеклянные карточки (ноутбук / смартфон) с нумерованными шагами,
 * адрес приложения с кнопкой копирования и фирменными иконками.
 *
 * Адрес подставляется из адресной строки: когда страницу открыли
 * с ноутбука — это http://localhost:8080, когда со смартфона по
 * локальной сети — http://<IP-ноутбука>:8080, то есть ровно тот адрес,
 * который нужно открыть на втором устройстве.
 *
 * Плюс настоящая PWA-установка: страница ловит beforeinstallprompt
 * (браузер готов установить — манифест и сервис-воркер на месте) и
 * кнопка «Установить» вызывает нативный диалог установки. Если
 * приложение уже запущено в режиме standalone — показывается отметка
 * «установлено».
 */
export default function Install() {
  const { t } = useTranslation()
  const url = window.location.origin
  const [copied, setCopied] = useState(false)
  const timerRef = useRef(null)

  // Нативный диалог установки: событие приходит от Chrome/Edge/Android.
  const deferredRef = useRef(null)
  const [canInstall, setCanInstall] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    if (standalone) setInstalled(true)

    const onBeforeInstall = (event) => {
      event.preventDefault()
      deferredRef.current = event
      setCanInstall(true)
    }
    const onInstalled = () => {
      setInstalled(true)
      setCanInstall(false)
      deferredRef.current = null
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = async () => {
    const event = deferredRef.current
    if (!event) return
    event.prompt()
    try {
      await event.userChoice // Chrome скрывает событие после выбора пользователя
    } catch {
      /* пользователь закрыл диалог — оставляем кнопку */
    }
    deferredRef.current = null
    setCanInstall(false)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Fallback для старых браузеров и http-контекста без clipboard API.
      const ta = document.createElement('textarea')
      ta.value = url
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="container section install-page">
      <div className="install-hero">
        <BrandMark size={46} />
        <h1>{t('install.title')}</h1>
        <p className="muted">{t('install.subtitle')}</p>

        {/* Нативная установка PWA: одна кнопка — диалог браузера. */}
        {installed ? (
          <p className="install-installed">
            <IconCheck size={16} /> {t('install.installed')}
          </p>
        ) : canInstall ? (
          <button type="button" className="btn btn-primary install-cta" onClick={install}>
            <IconInstall size={17} /> {t('install.installApp')}
          </button>
        ) : (
          <p className="install-cta-hint">
            <IconDots size={15} /> {t('install.availableMenu')}
          </p>
        )}
      </div>

      <div className="install-grid">
        {/* Ноутбук: установка через адресную строку или меню браузера. */}
        <article className="install-card card glass">
          <header className="install-card-head">
            <span className="install-device">
              <IconLaptop size={26} />
            </span>
            <div className="install-card-title">
              <h2>{t('install.laptopTitle')}</h2>
              <small className="install-tag">{t('install.laptopTag')}</small>
            </div>
          </header>

          <ol className="install-steps">
            <li>
              <span className="step-num">1</span>
              <p>{t('install.laptopStep1', { url })}</p>
            </li>
            <li>
              <span className="step-num">2</span>
              <div className="step-body">
                <p>{t('install.laptopStep2')}</p>
                <span className="step-icons">
                  <IconInstall size={13} /> <IconDots size={13} />
                </span>
              </div>
            </li>
          </ol>

          <div className="install-hint">
            <IconCheck size={15} />
            {t('install.hintDesktop')}
          </div>
        </article>

        {/* Смартфон: тот же Wi-Fi, адрес ноутбука, меню браузера. */}
        <article className="install-card card glass">
          <header className="install-card-head">
            <span className="install-device install-device-teal">
              <IconPhone size={26} />
            </span>
            <div className="install-card-title">
              <h2>{t('install.phoneTitle')}</h2>
              <small className="install-tag">{t('install.phoneTag')}</small>
            </div>
          </header>

          <ol className="install-steps">
            <li>
              <span className="step-num">1</span>
              <div className="step-body">
                <p>{t('install.phoneStep1')}</p>
                <span className="step-icons">
                  <IconWifi size={13} />
                </span>
              </div>
            </li>
            <li>
              <span className="step-num">2</span>
              <p>{t('install.phoneStep2', { url })}</p>
            </li>
            <li>
              <span className="step-num">3</span>
              <div className="step-body">
                <p>{t('install.phoneStep3')}</p>
                <span className="step-icons">
                  <IconDots size={13} /> Chrome <i>·</i> <IconShare size={13} /> Safari
                </span>
              </div>
            </li>
          </ol>
        </article>
      </div>

      {/* Адрес приложения с кнопкой копирования. */}
      <div className="install-address card glass">
        <span className="install-address-label">{t('install.address')}</span>
        <code>{url}</code>
        <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
          {copied ? (
            <>
              <IconCheck size={15} /> {t('install.copied')}
            </>
          ) : (
            t('install.copy')
          )}
        </button>
      </div>

      <p className="install-note muted">{t('install.note')}</p>
    </div>
  )
}
