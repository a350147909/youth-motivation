<template>
  <div class="auth-codes">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>授权码管理</span>
          <el-button type="primary" @click="handleCreate">生成授权码</el-button>
        </div>
      </template>
      
      <!-- 筛选区域 -->
      <FilterForm
        :filters="filters"
        :fields="filterFields"
        @update:field="(key, val) => filters[key] = val"
        @filter="handleFilterChange"
        @reset="handleResetFilters"
      >
        <template #actions>
          <el-form-item>
            <el-button type="success" @click="handleExport">导出Excel</el-button>
          </el-form-item>
        </template>
      </FilterForm>

      <DataTable
        :data="codes"
        :columns="tableColumns"
        :loading="loading"
        :total="pagination.total"
        v-model:currentPage="pagination.page"
        v-model:pageSize="pagination.pageSize"
        @page-change="fetchCodes"
        @size-change="fetchCodes"
      >
        <template #status="{ row }">
          <el-tag :type="row.status === 'used' ? 'success' : 'info'">
            {{ getAuthCodeStatusText(row.status) }}
          </el-tag>
        </template>
        <template #createdAt="{ row }">
          {{ formatDateOrDefault(row.createdAt) }}
        </template>
        <template #usedAt="{ row }">
          <span v-if="row.version === 'C'">
            {{ getAuthCodeUsedAtDisplay(row.childUsedAt, row.status) }}
          </span>
          <span v-else>
            {{ formatDateOrDefault(row.usedAt) }}
          </span>
        </template>
        <template #parentUsedAt="{ row }">
          <span v-if="row.version === 'C'">
            {{ getAuthCodeUsedAtDisplay(row.parentUsedAt, row.status) }}
          </span>
          <span v-else>-</span>
        </template>
        <template #actions="{ row }">
          <el-button
            v-if="row.status !== 'used'"
            type="danger"
            size="small"
            @click="handleDelete(row.id)"
          >
            删除
          </el-button>
        </template>
      </DataTable>
    </el-card>

    <el-dialog v-model="dialogVisible" title="生成授权码" width="500px">
      <el-form ref="formRef" :model="form" label-width="80px">
        <el-form-item label="数量">
          <el-input-number v-model="form.count" :min="1" :max="1000" />
        </el-form-item>
        <el-form-item label="版本">
          <el-select v-model="form.version" placeholder="选择版本">
            <el-option
              v-for="item in VERSION_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">生成</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { logger } from '@/utils/logger'
import api from '@/api'
import { formatDateOrDefault, getAuthCodeStatusText, getAuthCodeUsedAtDisplay } from '@/utils/formatters'
import { VERSION_OPTIONS, AUTH_CODE_STATUS_OPTIONS } from '@/constants/versions'
import FilterForm from '@/components/FilterForm.vue'
import DataTable from '@/components/DataTable.vue'

const loading = ref(false)
const codes = ref([])
const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref(null)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const filters = reactive({
  version: '',
  status: '',
  keyword: '',
  dateRange: null
})

const BATCH_CONFIRM_THRESHOLD = 100

const form = reactive({
  count: 1,
  version: 'E'
})

const filterFields = [
  { key: 'version', label: '版本', type: 'select', placeholder: '选择版本', width: '120px', options: VERSION_OPTIONS },
  { key: 'status', label: '状态', type: 'select', placeholder: '选择状态', width: '120px', options: AUTH_CODE_STATUS_OPTIONS },
  { key: 'dateRange', label: '创建时间', type: 'daterange' },
  { key: 'keyword', label: '关键词', type: 'text', placeholder: '搜索授权码' }
]

const tableColumns = [
  { prop: 'code', label: '授权码', minWidth: '140' },
  { prop: 'versionName', label: '版本', minWidth: '80' },
  { prop: 'status', label: '状态', minWidth: '80', slot: 'status' },
  { prop: 'createdAt', label: '创建时间', minWidth: '140', slot: 'createdAt' },
  { prop: 'usedAt', label: '儿童/青少年版使用时间', minWidth: '160', slot: 'usedAt' },
  { prop: 'parentUsedAt', label: '家长版使用时间', minWidth: '140', slot: 'parentUsedAt' },
  { prop: 'actions', label: '操作', minWidth: '100', fixed: 'right', slot: 'actions' }
]

async function fetchCodes() {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      version: filters.version || undefined,
      status: filters.status || undefined,
      keyword: filters.keyword || undefined
    }
    
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const res = await api.getAuthCodes(params)
    codes.value = res.data?.codes || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    logger.error('获取授权码列表失败', e)
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  form.count = 1
  form.version = 'E'
  dialogVisible.value = true
}

function handleFilterChange() {
  pagination.page = 1
  fetchCodes()
}

function handleResetFilters() {
  filters.version = ''
  filters.status = ''
  filters.keyword = ''
  filters.dateRange = null
  handleFilterChange()
}

async function handleSubmit() {
  if (form.count > BATCH_CONFIRM_THRESHOLD) {
    try {
      await ElMessageBox.confirm(`即将生成 ${form.count} 个授权码，确认继续？`, '批量生成确认', {
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
  }
  submitting.value = true
  try {
    await api.createAuthCode(form)
    ElMessage.success('生成成功')
    dialogVisible.value = false
    fetchCodes()
  } catch (e) {
    logger.error('生成授权码失败', e)
  } finally {
    submitting.value = false
  }
}

async function handleDelete(id) {
  await ElMessageBox.confirm('确定要删除这个授权码吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  })
  try {
    await api.deleteAuthCode(id)
    ElMessage.success('删除成功')
    fetchCodes()
  } catch (e) {
    logger.error('删除授权码失败', e)
  }
}

async function handleExport() {
  try {
    const params = {
      version: filters.version || undefined,
      status: filters.status || undefined
    }
    
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const res = await api.exportAuthCodes(params)
    
    // 创建下载链接
    const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `授权码_${new Date().toLocaleDateString()}.xlsx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(link.href)
    
    ElMessage.success('导出成功')
  } catch (e) {
    logger.error('导出授权码失败', e)
  }
}

onMounted(fetchCodes)
</script>

<style lang="scss" scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
