import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider, setDefaultConfig, unstableSetRender } from 'antd-mobile'
import zhCN from 'antd-mobile/es/locales/zh-CN'
import enUS from 'antd-mobile/es/locales/en-US'
import '@/i18n'
import { getCurrentLocale, subscribeLocale, type Locale } from '@/i18n'
import { queryClient } from '@/queries/client'
import AppRouter from '@/router'
import '@/styles/index.css'
import '@/assets/iconfont/iconfont.css'

type ImperativeContainer = Element & { _reactRoot?: ReturnType<typeof createRoot> }

/** React 19 不再导出 ReactDOM.render，命令式 Dialog/Toast/ImageViewer 必须改走 createRoot */
unstableSetRender((node, container) => {
  const host = container as ImperativeContainer
  host._reactRoot ||= createRoot(host)
  const root = host._reactRoot
  root.render(node)
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    root.unmount()
  }
})

setDefaultConfig({ locale: getCurrentLocale() === 'en-US' ? enUS : zhCN })

function AppRoot() {
  const [locale, setLocale] = useState<Locale>(() => getCurrentLocale())

  useEffect(() => subscribeLocale(setLocale), [])
  useEffect(() => {
    setDefaultConfig({ locale: locale === 'en-US' ? enUS : zhCN })
  }, [locale])

  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={locale === 'en-US' ? enUS : zhCN}>
        <AppRouter />
      </ConfigProvider>
    </QueryClientProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRoot />
  </StrictMode>,
)
