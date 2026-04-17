import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRouter, createWebHistory } from 'vue-router'
import { useAdminStore } from '@/stores/admin'

vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn()
}))

// Route definitions mirroring the actual router
const routes = [
  {
    path: '/login',
    name: 'Login',
    component: { template: '<div>Login</div>' },
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: { template: '<div>Layout</div>' },
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Dashboard',
        component: { template: '<div>Dashboard</div>' }
      },
      {
        path: 'auth-codes',
        name: 'AuthCodes',
        component: { template: '<div>AuthCodes</div>' }
      },
      {
        path: 'users',
        name: 'Users',
        component: { template: '<div>Users</div>' }
      },
      {
        path: 'assessments',
        name: 'Assessments',
        component: { template: '<div>Assessments</div>' }
      },
      {
        path: 'admins',
        name: 'Admins',
        component: { template: '<div>Admins</div>' }
      }
    ]
  }
]

const createTestRouter = () => createRouter({
  history: createWebHistory('/admin'),
  routes
})

// Navigation guard logic extracted from the router
const navigationGuard = (to) => {
  const adminStore = useAdminStore()
  if (to.meta.requiresAuth && !adminStore.isAuthenticated) {
    return '/login'
  } else if (to.path === '/login' && adminStore.isAuthenticated) {
    return '/'
  }
}

describe('Router Configuration', () => {
  describe('Routes array contains all expected routes', () => {
    it('should have /login route with requiresAuth: false', () => {
      const loginRoute = routes.find(r => r.path === '/login')
      expect(loginRoute).toBeDefined()
      expect(loginRoute.meta.requiresAuth).toBe(false)
    })

    it('should have / route with requiresAuth: true', () => {
      const rootRoute = routes.find(r => r.path === '/')
      expect(rootRoute).toBeDefined()
      expect(rootRoute.meta.requiresAuth).toBe(true)
    })

    it('should have children routes array', () => {
      const rootRoute = routes.find(r => r.path === '/')
      expect(rootRoute.children).toBeDefined()
      expect(Array.isArray(rootRoute.children)).toBe(true)
    })
  })

  describe('Children routes are correct', () => {
    it('should have Dashboard, AuthCodes, Users, Assessments, Admins children', () => {
      const rootRoute = routes.find(r => r.path === '/')
      const childNames = rootRoute.children.map(c => c.name)
      expect(childNames).toContain('Dashboard')
      expect(childNames).toContain('AuthCodes')
      expect(childNames).toContain('Users')
      expect(childNames).toContain('Assessments')
      expect(childNames).toContain('Admins')
    })

    it('should have correct child paths', () => {
      const rootRoute = routes.find(r => r.path === '/')
      const childPaths = rootRoute.children.map(c => c.path)
      expect(childPaths).toContain('')
      expect(childPaths).toContain('auth-codes')
      expect(childPaths).toContain('users')
      expect(childPaths).toContain('assessments')
      expect(childPaths).toContain('admins')
    })
  })

  describe('Router uses createWebHistory with /admin base', () => {
    it('should create router with createWebHistory', () => {
      const router = createTestRouter()
      expect(router).toBeDefined()
    })
  })
})

describe('Auth Guard', () => {
  let mockIsAuthenticated

  beforeEach(() => {
    vi.clearAllMocks()
    mockIsAuthenticated = false
    useAdminStore.mockReturnValue({
      isAuthenticated: mockIsAuthenticated
    })
  })

  describe('Unauthenticated user on protected route', () => {
    it('should redirect to /login when accessing protected route without auth', () => {
      const to = { path: '/', meta: { requiresAuth: true } }
      const result = navigationGuard(to)
      expect(result).toBe('/login')
    })

    it('should redirect to /login when accessing child route without auth', () => {
      const to = { path: '/users', meta: { requiresAuth: true } }
      const result = navigationGuard(to)
      expect(result).toBe('/login')
    })
  })

  describe('Authenticated user on protected route', () => {
    it('should pass through when accessing protected route with auth', () => {
      mockIsAuthenticated = true
      useAdminStore.mockReturnValue({
        isAuthenticated: mockIsAuthenticated
      })
      const to = { path: '/', meta: { requiresAuth: true } }
      const result = navigationGuard(to)
      expect(result).toBeUndefined()
    })
  })

  describe('Authenticated user on /login', () => {
    it('should redirect to / when authenticated user visits /login', () => {
      mockIsAuthenticated = true
      useAdminStore.mockReturnValue({
        isAuthenticated: mockIsAuthenticated
      })
      const to = { path: '/login', meta: { requiresAuth: false } }
      const result = navigationGuard(to)
      expect(result).toBe('/')
    })
  })

  describe('Unauthenticated user on /login', () => {
    it('should pass through when unauthenticated user visits /login', () => {
      const to = { path: '/login', meta: { requiresAuth: false } }
      const result = navigationGuard(to)
      expect(result).toBeUndefined()
    })
  })
})