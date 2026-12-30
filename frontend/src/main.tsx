import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { App as AntdApp, ConfigProvider } from 'antd'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'
import { useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { getLocale, useLocale, type Locale } from '@/i18n'
import { antdTheme } from './antd-theme'
import { queryClient } from '@/queries/client'
import { routeTree } from './routeTree.gen'
import './styles.css'
import 'markstream-react/index.css'
import './styles/assistant.css'

function antdLocaleOf(locale: Locale) {
  return locale === 'en-US' ? enUS : zhCN
}

function configureStaticAntd(locale: Locale) {
  /** 静态 Modal.confirm / message 不走 React 树，必须单独套主题与语言 */
  ConfigProvider.config({
    theme: antdTheme,
    holderRender: (children) => (
      <ConfigProvider locale={antdLocaleOf(locale)} theme={antdTheme}>
        <AntdApp>{children}</AntdApp>
      </ConfigProvider>
    ),
  })
}

configureStaticAntd(getLocale())

/** hash 书签回退：#/login → /login */
if (typeof window !== 'undefined' && window.location.hash.startsWith('#/')) {
  const next = window.location.hash.slice(1)
  window.history.replaceState(null, '', `${window.location.pathname.replace(/\/$/, '')}${next}`)
}

/** 生产挂在 /pc/，路由必须吃掉同一前缀，否则 /pc/login 会落到 404 */
const routerBasepath = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

const router = createRouter({
  routeTree,
  basepath: routerBasepath,
  scrollRestoration: true,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

function AppRoot() {
  const locale = useLocale()
  useEffect(() => {
    configureStaticAntd(locale)
  }, [locale])

  return (
    <ConfigProvider locale={antdLocaleOf(locale)} theme={antdTheme}>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>
  )
}

const rootElement = document.getElementById('app')!

if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(<AppRoot />)
}
