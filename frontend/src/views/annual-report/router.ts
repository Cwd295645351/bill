import { RouteRecordRaw } from 'vue-router'

const AnnualReport = () => import('./AnnualReport.vue')

const routes: Array<RouteRecordRaw> = [
  { path: 'bill/:billId/annual-report', name: 'AnnualReport', component: AnnualReport },
]

export default routes
