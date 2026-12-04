import { AI, OVERVIEW } from '@/utils/api-services'

// 查询所选自然年的年度回顾，只含该年，不含近五年对照
export const getAnnualReport = OVERVIEW.get('/annual-report')

// 按需生成年度文字。只有用户点击才会调用，成功占用每日智能解析次数
export const generateAnnualNarrative = AI.post('/annual-narrative')
