import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider, unstableSetRender } from 'antd-mobile'
import zhCN from 'antd-mobile/es/locales/zh-CN'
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider locale={zhCN}>
        <AppRouter />
      </ConfigProvider>
    </QueryClientProvider>
  </StrictMode>,
)
