<template>
  <div class="assessments">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>测评管理</span>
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

      <div v-show="isSuperAdmin" class="deleted-toggle">
        <el-switch
          v-model="showDeleted"
          active-text="查看已删除"
          inactive-text=""
          @change="handleToggleDeleted"
        />
      </div>

      <DataTable
        :data="assessments"
        :columns="tableColumns"
        :loading="loading"
        :total="pagination.total"
        v-model:currentPage="pagination.page"
        v-model:pageSize="pagination.pageSize"
        :row-class-name="tableRowClassName"
        @page-change="fetchAssessments"
        @size-change="fetchAssessments"
      >
        <template #createdAt="{ row }">
          {{ formatDateOrDefault(row.createdAt) }}
        </template>
        <template #status="{ row }">
          <el-tag v-show="showDeleted && row.isDeleted" type="info" size="small">已删除</el-tag>
        </template>
        <template #actions="{ row }">
          <el-button type="primary" size="small" @click="handleView(row)">
            查看
          </el-button>
          <el-button v-show="showDeleted && row.isDeleted" type="warning" size="small" @click="handleRestore(row)">
            恢复
          </el-button>
          <el-button v-show="!showDeleted" type="danger" size="small" @click="handleDelete(row)">
            删除
          </el-button>
        </template>
      </DataTable>
    </el-card>

    <el-dialog v-model="dialogVisible" title="测评详情" width="800px">
      <el-descriptions v-if="currentAssessment" :column="2" border>
        <el-descriptions-item label="测评ID">{{ currentAssessment.id }}</el-descriptions-item>
        <el-descriptions-item label="用户ID">{{ currentAssessment.userId }}</el-descriptions-item>
        <el-descriptions-item label="访客ID">{{ currentAssessment.visitorId }}</el-descriptions-item>
        <el-descriptions-item label="版本">{{ currentAssessment.versionName }}</el-descriptions-item>
        <el-descriptions-item label="类型">{{ currentAssessment.typeName }}</el-descriptions-item>
        <el-descriptions-item label="类型编码">{{ currentAssessment.typeResult }}</el-descriptions-item>
        <el-descriptions-item label="得分">{{ currentAssessment.score }}</el-descriptions-item>
        <el-descriptions-item label="授权码">{{ currentAssessment.authCode || '未使用' }}</el-descriptions-item>
        <el-descriptions-item label="测评时间">
          {{ formatDateOrDefault(currentAssessment.createdAt) }}
        </el-descriptions-item>
      </el-descriptions>
      
      <!-- 报告内容 -->
      <div v-if="currentAssessment?.reportContent" class="report-section">
        <h3 class="report-title">测评报告</h3>
        
        <!-- 画像描述 -->
        <div class="report-block">
          <h4>📋 画像描述</h4>
          <p>{{ reportContent.portrait || '-' }}</p>
        </div>
        
        <!-- 核心特质 -->
        <div class="report-block">
          <h4>✨ 核心特质</h4>
          <p>{{ reportContent.traits || '-' }}</p>
        </div>
        
        <!-- 优势 -->
        <div class="report-block">
          <h4>🌟 优势</h4>
          <ul v-if="reportContent.advantages?.length">
            <li v-for="(adv, idx) in reportContent.advantages" :key="idx">{{ adv }}</li>
          </ul>
          <p v-else>-</p>
        </div>
        
        <!-- 劣势 -->
        <div class="report-block">
          <h4>🎯 待改进</h4>
          <ul v-if="reportContent.weaknesses?.length">
            <li v-for="(weak, idx) in reportContent.weaknesses" :key="idx">{{ weak }}</li>
          </ul>
          <p v-else>-</p>
        </div>
      </div>
      
      <!-- 答案详情 -->
      <div v-if="currentAssessment?.answers" class="answers-section">
        <h3 class="report-title">答题详情</h3>
        <pre class="answers-json">{{ JSON.stringify(currentAssessment.answers, null, 2) }}</pre>
      </div>
    </el-dialog>

    <!-- 删除确认对话框 -->
    <PasswordConfirmDialog
      v-model:visible="deleteDialogVisible"
      title="删除确认"
      confirm-text="确认删除"
      :loading="deleteLoading"
      @confirm="confirmDelete"
    >
      <template #extra>
        <el-form-item label="删除原因">
          <el-input v-model="deleteForm.reason" type="textarea" :rows="2" placeholder="请输入删除原因（可选）" />
        </el-form-item>
      </template>
    </PasswordConfirmDialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { formatDateOrDefault } from '@/utils/formatters'
import { logger } from '@/utils/logger'
import { useAdminStore } from '@/stores/admin'
import { ASSESSMENT_VERSION_OPTIONS } from '@/constants/versions'
import api from '@/api'
import FilterForm from '@/components/FilterForm.vue'
import DataTable from '@/components/DataTable.vue'
import PasswordConfirmDialog from '@/components/PasswordConfirmDialog.vue'

const adminStore = useAdminStore()

const loading = ref(false)
const assessments = ref([])
const dialogVisible = ref(false)
const deleteDialogVisible = ref(false)
const currentAssessment = ref(null)
const currentDeleteId = ref(null)
const deleteLoading = ref(false)
const showDeleted = ref(false)

// 解析报告内容
const reportContent = computed(() => {
  if (!currentAssessment.value?.reportContent) return null
  const content = currentAssessment.value.reportContent
  // 如果是字符串（JSON字符串），尝试解析
  if (typeof content === 'string') {
    try {
      return JSON.parse(content)
    } catch (e) {
      return null
    }
  }
  return content
})

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const filters = reactive({
  version: '',
  type: '',
  keyword: '',
  dateRange: null
})

const deleteForm = reactive({
  password: '',
  reason: ''
})

const filterFields = [
  { key: 'version', label: '版本', type: 'select', placeholder: '选择版本', width: '120px', options: ASSESSMENT_VERSION_OPTIONS },
  { key: 'type', label: '类型', type: 'select', placeholder: '选择类型', width: '160px', options: [
    { label: '任务驱动型', value: 'task_driven' },
    { label: '兴趣驱动型', value: 'interest_driven' },
    { label: '价值驱动型', value: 'value_driven' },
    { label: '监工型', value: 'supervisor' },
    { label: '悲情型', value: 'emotional' },
    { label: '放任无力型', value: 'laissez_faire' },
    { label: '教练支持型', value: 'coach' }
  ] },
  { key: 'dateRange', label: '日期范围', type: 'daterange' },
  { key: 'keyword', label: '关键词', type: 'text', placeholder: '搜索用户ID、访客ID或授权码' }
]

const tableColumns = [
  { prop: 'id', label: '测评ID', width: '100' },
  { prop: 'userId', label: '用户ID', width: '100' },
  { prop: 'visitorId', label: '访客ID', width: '200' },
  { prop: 'versionName', label: '版本', width: '120' },
  { prop: 'typeName', label: '类型' },
  { prop: 'score', label: '得分', width: '100' },
  { prop: 'authCode', label: '授权码', width: '150' },
  { prop: 'createdAt', label: '测评时间', slot: 'createdAt' },
  { prop: 'status', label: '状态', width: '100', slot: 'status' },
  { prop: 'actions', label: '操作', width: '200', slot: 'actions' }
]

const isSuperAdmin = computed(() => adminStore.userInfo?.isSuperAdmin)

function tableRowClassName({ row }) {
  return row.isDeleted ? 'deleted-row' : ''
}

async function fetchAssessments() {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      version: filters.version || undefined,
      type: filters.type || undefined,
      keyword: filters.keyword || undefined
    }
    
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const fetchFn = showDeleted.value ? api.getDeletedAssessments : api.getAssessments
    const res = await fetchFn(params)
    assessments.value = res.data?.assessments || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    logger.error('获取测评列表失败', e)
  } finally {
    loading.value = false
  }
}

function handleFilterChange() {
  pagination.page = 1
  fetchAssessments()
}

function handleResetFilters() {
  filters.version = ''
  filters.type = ''
  filters.keyword = ''
  filters.dateRange = null
  handleFilterChange()
}

function handleToggleDeleted() {
  pagination.page = 1
  fetchAssessments()
}

async function handleView(row) {
  try {
    const res = await api.getAssessment(row.id)
    currentAssessment.value = res.data || row
    dialogVisible.value = true
  } catch (e) {
    // Error handled by interceptor
  }
}

function handleDelete(row) {
  currentDeleteId.value = row.id
  deleteForm.password = ''
  deleteForm.reason = ''
  deleteDialogVisible.value = true
}

async function confirmDelete(password) {
  const pwd = password || deleteForm.password
  if (!pwd) {
    ElMessage.error('请输入管理员密码')
    return
  }
  
  deleteLoading.value = true
  try {
    await api.deleteAssessment(currentDeleteId.value, {
      password: pwd,
      reason: deleteForm.reason
    })
    ElMessage.success('删除成功')
    deleteDialogVisible.value = false
    fetchAssessments()
  } catch (e) {
    logger.error('删除测评失败', e)
  } finally {
    deleteLoading.value = false
  }
}

async function handleRestore(row) {
  try {
    await api.restoreAssessment(row.id)
    ElMessage.success('恢复成功')
    fetchAssessments()
  } catch (e) {
    logger.error('恢复测评失败', e)
    ElMessage.error('恢复失败')
  }
}

async function handleExport() {
  try {
    const params = {}
    if (filters.version) params.version = filters.version
    if (filters.type) params.type = filters.type
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const res = await api.exportAssessments(params)
    
    // 创建下载链接
    const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `测评记录_${new Date().toLocaleDateString()}.xlsx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(link.href)
    
    ElMessage.success('导出成功')
  } catch (e) {
    logger.error('导出测评数据失败', e)
  }
}

onMounted(fetchAssessments)
</script>

<style lang="scss" scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.deleted-toggle {
  margin-bottom: 15px;
  display: flex;
  align-items: center;
}

.answers-json {
  background-color: #f5f7fa;
  padding: 10px;
  border-radius: 4px;
  font-size: 12px;
  max-height: 200px;
  overflow-y: auto;
}

.report-section {
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}

.report-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 15px;
  color: #303133;
}

.report-block {
  margin-bottom: 15px;
  
  h4 {
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 8px;
    color: #606266;
  }
  
  p {
    margin: 0;
    line-height: 1.6;
    color: #606266;
  }
  
  ul {
    margin: 0;
    padding-left: 20px;
    
    li {
      margin-bottom: 6px;
      line-height: 1.5;
      color: #606266;
    }
  }
}

.answers-section {
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}
</style>

<style lang="scss">
.el-table .deleted-row {
  --el-table-tr-bg-color: #f5f5f5;
  color: #999;
}
</style>
