import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from '@/router'

import './style.css'
import App from './App.vue'

import 'element-plus/dist/index.css'
import 'markstream-vue/index.css'
import './styles/ledger.scss'
import './assets/iconfont/iconfont.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')