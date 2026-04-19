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

      <DataTable
        :data="admins"
        :columns="tableColumns"
        :loading="loading"
        :total="admins.length"
        :page="1"
        :page-size="admins.length || 10"
      >
        <template #role="{ row }">
          <el-tag :type="row.isSuperAdmin ? 'danger' : 'info'">
            {{ getAdminRoleText(row.isSuperAdmin) }}
          </el-tag>
        </template>
        <template #status="{ row }">
          <el-tag :type="row.isActive ? 'success' : 'info'">
            {{ getAdminStatusText(row.isActive) }}
          </el-tag>
        </template>
        <template #lastLoginAt="{ row }">
          {{ formatDateOrDefault(row.lastLoginAt, '从未登录') }}
        </template>
        <template #createdAt="{ row }">
          {{ formatDateOrDefault(row.createdAt) }}
        </template>
        <template #actions="{ row }">
          <el-button 
            v-if="!row.isSuperAdmin"
            type="warning" 
            size="small" 
            link
            @click="handleResetPassword(row)"
          >
            重置密码
          </el-button>
          <el-button 
            v-if="!row.isSuperAdmin"
            type="danger" 
            size="small" 
            link
            @click="handleDelete(row)"
          >
            删除
          </el-button>
        </template>
      </DataTable>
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

    <!-- 重置密码对话框 -->
    <el-dialog v-model="resetPasswordDialogVisible" title="重置密码" width="400px">
      <p style="margin-bottom: 16px">
        确定要重置管理员 <strong>{{ selectedAdmin?.username }}</strong> 的密码吗？
      </p>
      <el-form ref="resetPasswordFormRef" :model="resetPasswordForm" :rules="resetPasswordRules" label-width="80px">
        <el-form-item label="新密码" prop="newPassword">
          <el-input 
            v-model="resetPasswordForm.newPassword" 
            type="password" 
            placeholder="请输入新密码（至少6位）"
            show-password
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input 
            v-model="resetPasswordForm.confirmPassword" 
            type="password" 
            placeholder="请再次输入新密码"
            show-password
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetPasswordDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="resetPasswordLoading" @click="handleResetPasswordSubmit">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import { formatDateOrDefault, getAdminRoleText, getAdminStatusText } from '@/utils/formatters'
import { logger } from '@/utils/logger'
import api from '@/api'
import DataTable from '@/components/DataTable.vue'

const adminStore = useAdminStore()
const loading = ref(false)
const admins = ref([])
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref(null)

const resetPasswordDialogVisible = ref(false)
const resetPasswordLoading = ref(false)
const resetPasswordFormRef = ref(null)
const selectedAdmin = ref(null)

const form = reactive({
  username: '',
  password: '',
  confirmPassword: '',
  isSuperAdmin: false
})

const resetPasswordForm = reactive({
  newPassword: '',
  confirmPassword: ''
})

const tableColumns = [
  { prop: 'id', label: 'ID', minWidth: '80' },
  { prop: 'username', label: '用户名', minWidth: '120' },
  { prop: 'isSuperAdmin', label: '角色', minWidth: '100', slot: 'role' },
  { prop: 'isActive', label: '状态', minWidth: '80', slot: 'status' },
  { prop: 'lastLoginAt', label: '最后登录', minWidth: '150', slot: 'lastLoginAt' },
  { prop: 'createdAt', label: '创建时间', minWidth: '150', slot: 'createdAt' }
]

if (adminStore.userInfo?.isSuperAdmin) {
  tableColumns.push({ prop: 'actions', label: '操作', minWidth: '150', fixed: 'right', slot: 'actions' })
}

const validateConfirmPassword = (rule, value, callback) => {
  if (value !== form.password) {
    callback(new Error('两次输入的密码不一致'))
  } else {
    callback()
  }
}

const validateResetConfirmPassword = (rule, value, callback) => {
  if (value !== resetPasswordForm.newPassword) {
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

const resetPasswordRules = {
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '密码长度至少6位', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请确认密码', trigger: 'blur' },
    { validator: validateResetConfirmPassword, trigger: 'blur' }
  ]
}

async function fetchAdmins() {
  loading.value = true
  try {
    if (!adminStore.userInfo?.isSuperAdmin) {
      admins.value = []
      loading.value = false
      return
    }
    const res = await api.getAdmins()
    admins.value = res.data || []
  } catch (e) {
    admins.value = []
    logger.error('获取管理员列表失败', e)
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
    logger.error('创建管理员失败', e)
  } finally {
    submitting.value = false
  }
}

function handleResetPassword(row) {
  selectedAdmin.value = row
  resetPasswordForm.newPassword = ''
  resetPasswordForm.confirmPassword = ''
  resetPasswordDialogVisible.value = true
}

async function handleResetPasswordSubmit() {
  const valid = await resetPasswordFormRef.value?.validate().catch(() => false)
  if (!valid) return

  resetPasswordLoading.value = true
  try {
    await api.changeAdminPassword(selectedAdmin.value.id, {
      newPassword: resetPasswordForm.newPassword
    })
    ElMessage.success('密码重置成功')
    resetPasswordDialogVisible.value = false
  } catch (e) {
    logger.error('重置管理员密码失败', e)
  } finally {
    resetPasswordLoading.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(
      `确定要删除管理员 "${row.username}" 吗？此操作不可恢复。`,
      '删除确认',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    await api.deleteAdmin(row.id)
    ElMessage.success('删除成功')
    fetchAdmins()
  } catch (e) {
    if (e !== 'cancel') {
      logger.error('删除管理员失败', e)
    }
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
