import { createRouter, createWebHistory } from 'vue-router'
import { useAdminStore } from '@/stores/admin'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('@/views/Layout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue')
      },
      {
        path: 'auth-codes',
        name: 'AuthCodes',
        component: () => import('@/views/AuthCodes.vue')
      },
      {
        path: 'users',
        name: 'Users',
        component: () => import('@/views/Users.vue')
      },
      {
        path: 'assessments',
        name: 'Assessments',
        component: () => import('@/views/Assessments.vue')
      },
      {
        path: 'admins',
        name: 'Admins',
        component: () => import('@/views/Admins.vue'),
        meta: { requiresSuperAdmin: true }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory('/admin'),
  routes
})

router.beforeEach((to) => {
  const adminStore = useAdminStore()
  if (to.meta.requiresAuth && !adminStore.isAuthenticated) {
    return '/login'
  } else if (to.path === '/login' && adminStore.isAuthenticated) {
    return '/'
  } else if (to.meta.requiresSuperAdmin && !adminStore.userInfo?.isSuperAdmin) {
    return '/'
  }
})

export default router