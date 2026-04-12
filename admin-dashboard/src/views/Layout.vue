<template>
  <div class="layout-container">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2 class="sidebar-title">管理后台</h2>
      </div>
      <nav class="sidebar-nav">
        <router-link to="/" class="nav-item" exact-active-class="active">
          <span class="nav-icon">📊</span>
          <span class="nav-text">仪表盘</span>
        </router-link>
        <router-link to="/auth-codes" class="nav-item" active-class="active">
          <span class="nav-icon">🔑</span>
          <span class="nav-text">授权码</span>
        </router-link>
        <router-link to="/users" class="nav-item" active-class="active">
          <span class="nav-icon">👥</span>
          <span class="nav-text">用户</span>
        </router-link>
        <router-link to="/assessments" class="nav-item" active-class="active">
          <span class="nav-icon">📝</span>
          <span class="nav-text">评测</span>
        </router-link>
        <router-link to="/admins" class="nav-item" active-class="active">
          <span class="nav-icon">👤</span>
          <span class="nav-text">管理员</span>
        </router-link>
      </nav>
    </aside>
    <div class="main-container">
      <header class="header">
        <div class="header-left">
          <h3 class="page-title">{{ pageTitle }}</h3>
        </div>
        <div class="header-right">
          <span class="admin-name">{{ adminStore.userInfo?.username || '管理员' }}</span>
          <el-button type="danger" size="small" @click="handleLogout">退出</el-button>
        </div>
      </header>
      <main class="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import api from '@/api'

const route = useRoute()
const router = useRouter()
const adminStore = useAdminStore()

const pageTitle = computed(() => {
  const titles = {
    Dashboard: '仪表盘',
    AuthCodes: '授权码管理',
    Users: '用户管理',
    Assessments: '评测管理',
    Admins: '管理员管理'
  }
  return titles[route.name] || ''
})

async function handleLogout() {
  await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
  try {
    await api.logout()
  } catch (e) {
    // Ignore error
  }
  adminStore.logout()
  router.push('/login')
}
</script>

<style lang="scss" scoped>
.layout-container {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 220px;
  background: #304156;
  color: white;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 20px;
  border-bottom: 1px solid #3d4a5c;
}

.sidebar-title {
  font-size: 18px;
  font-weight: 600;
  color: white;
}

.sidebar-nav {
  flex: 1;
  padding: 16px 0;
}

.nav-item {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  color: #bfcbd9;
  text-decoration: none;
  transition: all 0.3s;

  &:hover {
    background: #3d4a5c;
    color: white;
  }

  &.active {
    background: #409eff;
    color: white;
  }
}

.nav-icon {
  font-size: 18px;
  margin-right: 12px;
}

.nav-text {
  font-size: 14px;
}

.main-container {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.header {
  height: 60px;
  background: white;
  border-bottom: 1px solid #e6e6e6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.admin-name {
  color: #333;
  font-size: 14px;
}

.content {
  flex: 1;
  padding: 24px;
  background: #f5f7fa;
  overflow-y: auto;
}
</style>