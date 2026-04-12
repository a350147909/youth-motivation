<template>
  <div class="admins">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>管理员管理</span>
          <el-button 
            v-if="adminStore.userInfo?.isSuperAdmin" 
            type="primary" 
            @click="handleCreate"
          >
            新增管理员
          </el-button>
        </div>
      </template>

      <el-alert
        v-if="!adminStore.userInfo?.isSuperAdmin"
        title="提示：仅超级管理员可以创建新管理员账号"
        type="info"
        :closable="false"
        style="margin-bottom: 20px"
      />

      <el-table v-loading="loading" :data="admins" style="width: 100%">
        <el-table-column prop="id" label="ID" min-width="80" />
        <el-table-column prop="username" label="用户名" min-width="120" />
        <el-table-column prop="isSuperAdmin" label="角色" min-width="100">
          <template #default="{ row }">
            <el-tag :type="row.isSuperAdmin ? 'danger' : 'info'">
              {{ row.isSuperAdmin ? '超级管理员' : '普通管理员' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="isActive" label="状态" min-width="80">
          <template #default="{ row }">
            <el-tag :type="row.isActive ? 'success' : 'info'">
              {{ row.isActive ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="最后登录" min-width="150">
          <template #default="{ row }">
            {{ row.lastLoginAt ? formatDate(row.lastLoginAt) : '从未登录' }}
          </template>
        </el-table-column>
        <el-table-column label="创建时间" min-width="150">
          <template #default="{ row }">
            {{ row.createdAt ? formatDate(row.createdAt) : '-' }}
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 创建管理员对话框 -->
    <el-dialog v-model="dialogVisible" title="新增管理员" width="500px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名（3-50字符）" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input 
            v-model="form.password" 
            type="password" 
            placeholder="请输入密码（至少6位）"
            show-password
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input 
            v-model="form.confirmPassword" 
            type="password" 
            placeholder="请再次输入密码"
            show-password
          />
        </el-form-item>
        <el-form-item label="角色">
          <el-radio-group v-model="form.isSuperAdmin">
            <el-radio :label="false">普通管理员</el-radio>
            <el-radio :label="true">超级管理员</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import api from '@/api'

const adminStore = useAdminStore()
const loading = ref(false)
const admins = ref([])
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref(null)

const form = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  isSuperAdmin: false
})

const validateConfirmPassword = (rule, value, callback) => {
  if (value !== form.password) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 50, message: '用户名长度必须在3-50之间', trigger: 'blur' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码长度至少6位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    { validator: validateConfirmPassword, trigger: 'blur' }
  ]
}

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const seconds = String(d.getSeconds()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

async function fetchAdmins() {
  loading.value = true
  try {
    // 使用现有API获取管理员列表（这里需要后端支持，暂时模拟数据）
    // 实际应该调用 api.getAdmins()
    const res = await api.getAdmins?.() || { data: [] }
    admins.value = res.data || []
  } catch (e) {
    // 如果API不存在，显示当前登录的管理员信息
    admins.value = [{
      id: adminStore.userInfo?.id || 1,
      username: adminStore.userInfo?.username || 'admin',
      isSuperAdmin: adminStore.userInfo?.isSuperAdmin || true,
      isActive: true,
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    }]
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  if (!adminStore.userInfo?.isSuperAdmin) {
    ElMessage.warning('只有超级管理员才能创建新管理员')
    return
  }
  form.username = ''
  form.password = ''
  form.confirmPassword = ''
  form.isSuperAdmin = false
  dialogVisible.value = true
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await api.createAdmin({
      username: form.username,
      password: form.password,
      isSuperAdmin: form.isSuperAdmin
    })
    ElMessage.success('创建成功')
    dialogVisible.value = false
    fetchAdmins()
  } catch (e) {
    // Error handled by interceptor
  } finally {
    submitting.value = false
  }
}

onMounted(fetchAdmins)
</script>

<style lang="scss" scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
