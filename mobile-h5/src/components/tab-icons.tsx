import type { ReactNode } from 'react'

/** 底部 Tab 轮廓图标，语义对齐 Vant：orders-o / add-o / user-o 等 */

function OutlineIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  )
}

/** 账本 / 记账：orders-o */
export function billsTabIcon() {
  return (
    <OutlineIcon>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4.5" />
    </OutlineIcon>
  )
}

/** 记一笔：add-o */
export function addTabIcon() {
  return (
    <OutlineIcon>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 8.2v7.6M8.2 12h7.6" />
    </OutlineIcon>
  )
}

/** 我的：user-o */
export function mineTabIcon() {
  return (
    <OutlineIcon>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.2 19.2c.5-3.3 3.2-5.4 6.8-5.4s6.3 2.1 6.8 5.4" />
    </OutlineIcon>
  )
}

/** 概览：chart-trending-o */
export function overviewTabIcon() {
  return (
    <OutlineIcon>
      <path d="M4.5 16.5 9 12l3.2 3.2L19.5 8" />
      <path d="M14.5 8h5v5" />
    </OutlineIcon>
  )
}

/** 预算：balance-list-o */
export function budgetTabIcon() {
  return (
    <OutlineIcon>
      <rect x="4.5" y="4" width="15" height="16" rx="2" />
      <path d="M8 9h8M8 12.5h8M8 16h5" />
    </OutlineIcon>
  )
}

/** 计划：todo-list-o */
export function planTabIcon() {
  return (
    <OutlineIcon>
      <rect x="4.5" y="4" width="15" height="16" rx="2" />
      <path d="M8 9.2 9.6 10.8 12.4 8M8 13.2 9.6 14.8 12.4 12" />
      <path d="M14.2 9.5h2.4M14.2 13.5h2.4" />
    </OutlineIcon>
  )
}

/** 资产：gold-coin-o */
export function assetTabIcon() {
  return (
    <OutlineIcon>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.6v8.8M9.4 9.4c.6-.7 1.5-1 2.6-1 2 0 3.2 1.1 3.2 2.6 0 3.2-6.4 1.6-6.4 4.2 0 1.4 1.3 2.6 3.3 2.6 1.2 0 2.1-.4 2.7-1.1" />
    </OutlineIcon>
  )
}
