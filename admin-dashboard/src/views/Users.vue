<template>
  <div class="users">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>用户管理</span>
        </div>
      </template>

      <!-- 筛选区域 -->
      <FilterForm
        :filters="filters"
        :fields="filterFields"
        @update:field="(key, val) => filters[key] = val"
        @filter="handleFilterChange"
        @reset="handleResetFilters"
      />

      <DataTable
        :data="users"
        :columns="tableColumns"
        :loading="loading"
        :total="pagination.total"
        v-model:currentPage="pagination.page"
        v-model:pageSize="pagination.pageSize"
        @page-change="fetchUsers"
        @size-change="fetchUsers"
      >
        <template #createdAt="{ row }">
          {{ formatDateOrDefault(row.createdAt) }}
        </template>
        <template #lastActiveAt="{ row }">
          {{ formatDateOrDefault(row.lastActiveAt) }}
        </template>
        <template #actions="{ row }">
          <el-button type="primary" size="small" @click="handleView(row)">
            查看
          </el-button>
          <el-button type="success" size="small" @click="handleExport(row)">
            导出
          </el-button>
        </template>
      </DataTable>
    </el-card>

    <el-dialog v-model="dialogVisible" title="用户详情" width="700px">
      <el-descriptions v-if="currentUser" :column="2" border>
        <el-descriptions-item label="用户ID">{{ currentUser.id }}</el-descriptions-item>
        <el-descriptions-item label="访客ID">{{ currentUser.visitorId }}</el-descriptions-item>
        <el-descriptions-item label="IP地址">{{ currentUser.ip }}</el-descriptions-item>
        <el-descriptions-item label="来源">{{ currentUser.source }}</el-descriptions-item>
        <el-descriptions-item label="测评次数">{{ currentUser.assessmentCount }}</el-descriptions-item>
        <el-descriptions-item label="注册时间">
          {{ formatDateOrDefault(currentUser.createdAt) }}
        </el-descriptions-item>
        <el-descriptions-item label="最后活跃">
          {{ formatDateOrDefault(currentUser.lastActiveAt) }}
        </el-descriptions-item>
      </el-descriptions>
      
      <div v-if="currentUser?.assessments?.length" class="assessments-section">
        <h4>测评记录</h4>
        <el-table :data="currentUser.assessments" style="width: 100%">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div v-if="row.answers" class="answers-expand">
                <h5>答题详情</h5>
                <pre class="answers-json">{{ formatAnswers(row.answers) }}</pre>
              </div>
              <div v-else class="answers-expand">
                <span class="no-answers">暂无答题数据</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="id" label="测评ID" width="100" />
          <el-table-column prop="version" label="版本" width="120" />
          <el-table-column prop="score" label="分数" width="100" />
          <el-table-column prop="typeResult" label="类型" />
          <el-table-column label="测评时间">
            <template #default="{ row }">
              {{ formatDateOrDefault(row.createdAt) }}
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { formatDateOrDefault } from '@/utils/formatters'
import { logger } from '@/utils/logger'
import api from '@/api'
import FilterForm from '@/components/FilterForm.vue'
import DataTable from '@/components/DataTable.vue'

const loading = ref(false)
const users = ref([])
const dialogVisible = ref(false)
const currentUser = ref(null)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const filters = reactive({
  keyword: '',
  dateRange: null
})

const filterFields = [
  { key: 'keyword', label: '关键词', type: 'text', placeholder: '搜索访客ID或用户ID' },
  { key: 'dateRange', label: '日期范围', type: 'daterange' }
]

const tableColumns = [
  { prop: 'id', label: '用户ID', width: '100' },
  { prop: 'visitorId', label: '访客ID', width: '200' },
  { prop: 'ip', label: 'IP地址', width: '150' },
  { prop: 'source', label: '来源', width: '120' },
  { prop: 'assessmentCount', label: '测评次数', width: '100' },
  { prop: 'createdAt', label: '注册时间', slot: 'createdAt' },
  { prop: 'lastActiveAt', label: '最后活跃', slot: 'lastActiveAt' },
  { prop: 'actions', label: '操作', width: '200', slot: 'actions' }
]

async function fetchUsers() {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword || undefined
    }
    
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const res = await api.getUsers(params)
    users.value = res.data?.users || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    logger.error('获取用户列表失败', e)
  } finally {
    loading.value = false
  }
}

function handleFilterChange() {
  pagination.page = 1
  fetchUsers()
}

function handleResetFilters() {
  filters.keyword = ''
  filters.dateRange = null
  handleFilterChange()
}

function formatAnswers(answers) {
  if (!answers) return ''
  if (typeof answers === 'string') return answers
  return JSON.stringify(answers, null, 2)
}

async function handleView(row) {
  try {
    const res = await api.getUser(row.id)
    currentUser.value = res.data || row
    dialogVisible.value = true
  } catch (e) {
    logger.error('获取用户详情失败', e)
  }
}

async function handleExport(row) {
  try {
    const res = await api.exportUserData(row.id)
    
    // 创建下载链接
    const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `用户_${row.id}_数据_${new Date().toLocaleDateString()}.xlsx`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(link.href)
    
    ElMessage.success('导出成功')
  } catch (e) {
    logger.error('导出用户数据失败', e)
  }
}

onMounted(fetchUsers)
</script>

<style lang="scss" scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.assessments-section {
  margin-top: 20px;
  
  h4 {
    margin-bottom: 15px;
    padding-bottom: 10px;
    border-bottom: 1px solid #e4e7ed;
  }
}

.answers-expand {
  padding: 10px 20px;

  h5 {
    font-size: 13px;
    font-weight: 500;
    margin-bottom: 8px;
    color: #606266;
  }
}

.answers-json {
  background-color: #f5f7fa;
  padding: 10px;
  border-radius: 4px;
  font-size: 12px;
  max-height: 200px;
  overflow-y: auto;
}

.no-answers {
  color: #c0c4cc;
  font-size: 13px;
}
</style>
