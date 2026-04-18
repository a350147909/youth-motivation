import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import App from './App.vue'
import { getVisitorId } from './utils/device'
import { useAuthStore } from './stores'
import './styles/main.scss'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

async function initApp() {
  try {
    const visitorId = await getVisitorId()
    const authStore = useAuthStore()
    const source = new URLSearchParams(window.location.search).get('source') || undefined
    await authStore.initDeviceAuth(visitorId, source)
  } catch {
    // Allowed
  }
  
  app.mount('#app')
}

initApp()