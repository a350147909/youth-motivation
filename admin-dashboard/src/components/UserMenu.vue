<template>
  <el-dropdown @command="handleCommand">
    <span class="admin-name">
      {{ adminStore.userInfo?.username || '管理员' }} ▼
    </span>
    <template #dropdown>
      <el-dropdown-menu>
        <el-dropdown-item command="changePassword">修改密码</el-dropdown-item>
        <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup>
import { ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import { useAdminStore } from '@/stores/admin'
import api from '@/api'

const router = useRouter()
const adminStore = useAdminStore()

const emit = defineEmits(['change-password'])

function handleCommand(command) {
  if (command === 'logout') {
    handleLogout()
  } else if (command === 'changePassword') {
    emit('change-password')
  }
}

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

<style scoped>
.admin-name {
  color: #333;
  font-size: 14px;
}
</style>
