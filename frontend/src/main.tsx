import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { App as AntdApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import ReactDOM from 'react-dom/client'
import { antdTheme } from './antd-theme'
import { queryClient } from '@/queries/client'
import { routeTree } from './routeTree.gen'
import './styles.css'
import 'markstream-react/index.css'
import './styles/assistant.css'

dayjs.locale('zh-cn')

/** 静态 Modal.confirm / message 不走 React 树，必须单独套主题 */
ConfigProvider.config({
  theme: antdTheme,
  holderRender: (children) => (
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <AntdApp>{children}</AntdApp>
    </ConfigProvider>
  ),
})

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

const rootElement = document.getElementById('app')!

if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>,
  )
}
