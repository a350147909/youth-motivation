<template>
  <div class="assessments">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>测评管理</span>
        </div>
      </template>

      <!-- 筛选区域 -->
      <el-form :inline="true" :model="filters" class="filter-form">
        <el-form-item label="版本">
          <el-select
            v-model="filters.version"
            placeholder="选择版本"
            clearable
            style="width: 120px"
            @change="handleFilterChange"
          >
            <el-option
              v-for="item in ASSESSMENT_VERSION_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="类型">
          <el-select
            v-model="filters.type"
            placeholder="选择类型"
            clearable
            style="width: 160px"
            @change="handleFilterChange"
          >
            <el-option label="任务驱动型" value="task_driven" />
            <el-option label="兴趣驱动型" value="interest_driven" />
            <el-option label="价值驱动型" value="value_driven" />
            <el-option label="监工型" value="supervisor" />
            <el-option label="悲情型" value="emotional" />
            <el-option label="放任无力型" value="laissez_faire" />
            <el-option label="教练支持型" value="coach" />
          </el-select>
        </el-form-item>
        <el-form-item label="日期范围">
          <el-date-picker
            v-model="filters.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            @change="handleFilterChange"
          />
        </el-form-item>
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            placeholder="搜索用户ID、访客ID或授权码"
            clearable
            @keyup.enter="handleFilterChange"
            @clear="handleFilterChange"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleFilterChange">搜索</el-button>
          <el-button @click="handleResetFilters">重置</el-button>
        </el-form-item>
        <el-form-item>
          <el-button type="success" @click="handleExport">导出Excel</el-button>
        </el-form-item>
      </el-form>

      <div v-show="isSuperAdmin" class="deleted-toggle">
        <el-switch
          v-model="showDeleted"
          active-text="查看已删除"
          inactive-text=""
          @change="handleToggleDeleted"
        />
      </div>

      <el-table v-loading="loading" :data="assessments" style="width: 100%" :row-class-name="tableRowClassName">
        <el-table-column prop="id" label="测评ID" width="100" />
        <el-table-column prop="userId" label="用户ID" width="100" />
        <el-table-column prop="visitorId" label="访客ID" width="200" />
        <el-table-column prop="versionName" label="版本" width="120" />
        <el-table-column prop="typeName" label="类型" />
        <el-table-column prop="score" label="得分" width="100" />
        <el-table-column prop="authCode" label="授权码" width="150" />
        <el-table-column label="测评时间">
          <template #default="{ row }">
            {{ formatDateOrDefault(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag v-show="showDeleted && row.isDeleted" type="info" size="small">已删除</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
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
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        style="margin-top: 20px"
        @size-change="fetchAssessments"
        @current-change="fetchAssessments"
      />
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
    <el-dialog v-model="deleteDialogVisible" title="删除确认" width="400px">
      <el-form :model="deleteForm" label-width="80px">
        <el-form-item label="管理员密码" required>
          <el-input v-model="deleteForm.password" type="password" show-password placeholder="请输入密码确认删除" />
        </el-form-item>
        <el-form-item label="删除原因">
          <el-input v-model="deleteForm.reason" type="textarea" :rows="2" placeholder="请输入删除原因（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="deleteDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="deleteLoading" @click="confirmDelete">确认删除</el-button>
      </template>
    </el-dialog>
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

async function confirmDelete() {
  if (!deleteForm.password) {
    ElMessage.error('请输入管理员密码')
    return
  }
  
  deleteLoading.value = true
  try {
    await api.deleteAssessment(currentDeleteId.value, {
      password: deleteForm.password,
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

.filter-form {
  margin-bottom: 20px;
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
