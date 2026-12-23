import { request } from './http'

export function getAnnualReport(params: Record<string, unknown>) {
  return request({ url: 'overview/annual-report', method: 'GET', params })
}

export function generateAnnualNarrative(data: Record<string, unknown>) {
  return request({ url: 'ai/annual-narrative', method: 'POST', data })
}
