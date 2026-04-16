import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Assessment from '../views/Assessment.vue'
import Report from '../views/Report.vue'
import AuthCode from '../views/AuthCode.vue'
import History from '../views/History.vue'
import AuthCodeLookup from '../views/AuthCodeLookup.vue'
import { storageGet } from '../utils/storage'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/assessment/:version',
    name: 'Assessment',
    component: Assessment
  },
  {
    path: '/report/:id',
    name: 'Report',
    component: Report,
    props: (route) => ({ assessmentId: route.params.id })
  },
  {
    path: '/auth-code',
    name: 'AuthCode',
    component: AuthCode,
    props: (route) => ({ assessmentId: route.query.assessmentId })
  },
  {
    path: '/auth-lookup',
    name: 'AuthCodeLookup',
    component: AuthCodeLookup
  },
  {
    path: '/history',
    name: 'History',
    component: History
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  }
})

router.beforeEach((to, from, next) => {
  const authRoutes = ['/history', '/auth-code']
  if (authRoutes.some(r => to.path.startsWith(r))) {
    const token = storageGet('visitorToken')
    if (!token) {
      return next('/')
    }
  }
  next()
})

export default router