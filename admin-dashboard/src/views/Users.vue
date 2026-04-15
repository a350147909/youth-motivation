<template>
  <div class="users">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>用户管理</span>
        </div>
      </template>

      <!-- 筛选区域 -->
      <el-form :inline="true" :model="filters" class="filter-form">
        <el-form-item label="关键词">
          <el-input
            v-model="filters.keyword"
            placeholder="搜索访客ID或用户ID"
            clearable
            @keyup.enter="handleFilterChange"
            @clear="handleFilterChange"
          />
        </el-form-item>
        <el-form-item label="版本">
          <el-select v-model="filters.version" placeholder="选择版本" clearable style="width: 120px" @change="handleFilterChange">
            <el-option label="全部" value="" />
            <el-option label="儿童版" value="E" />
            <el-option label="青少年版" value="T" />
            <el-option label="家长版" value="P" />
            <el-option label="组合版" value="C" />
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
        <el-form-item>
          <el-button type="primary" @click="handleFilterChange">搜索</el-button>
          <el-button @click="handleResetFilters">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="users" style="width: 100%">
        <el-table-column prop="id" label="用户ID" width="100" />
        <el-table-column prop="visitorId" label="访客ID" width="200" />
        <el-table-column prop="ip" label="IP地址" width="150" />
        <el-table-column prop="source" label="来源" width="120" />
        <el-table-column prop="assessmentCount" label="测评次数" width="100" />
        <el-table-column label="注册时间">
          <template #default="{ row }">
            {{ row.createdAt ? formatDate(row.createdAt) : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="最后活跃">
          <template #default="{ row }">
            {{ row.lastActiveAt ? formatDate(row.lastActiveAt) : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button type="primary" size="small" @click="handleView(row)">
              查看
            </el-button>
            <el-button type="success" size="small" @click="handleExport(row)">
              导出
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
        @size-change="fetchUsers"
        @current-change="fetchUsers"
      />
    </el-card>

    <el-dialog v-model="dialogVisible" title="用户详情" width="700px">
      <el-descriptions v-if="currentUser" :column="2" border>
        <el-descriptions-item label="用户ID">{{ currentUser.id }}</el-descriptions-item>
        <el-descriptions-item label="访客ID">{{ currentUser.visitorId }}</el-descriptions-item>
        <el-descriptions-item label="IP地址">{{ currentUser.ip }}</el-descriptions-item>
        <el-descriptions-item label="来源">{{ currentUser.source }}</el-descriptions-item>
        <el-descriptions-item label="测评次数">{{ currentUser.assessmentCount }}</el-descriptions-item>
        <el-descriptions-item label="注册时间">{{ currentUser.createdAt ? formatDate(currentUser.createdAt) : '-' }}</el-descriptions-item>
        <el-descriptions-item label="最后活跃">{{ currentUser.lastActiveAt ? formatDate(currentUser.lastActiveAt) : '-' }}</el-descriptions-item>
      </el-descriptions>
      
      <div v-if="currentUser?.assessments?.length" class="assessments-section">
        <h4>测评记录</h4>
        <el-table :data="currentUser.assessments" style="width: 100%">
          <el-table-column prop="id" label="测评ID" width="100" />
          <el-table-column prop="version" label="版本" width="120" />
          <el-table-column prop="score" label="分数" width="100" />
          <el-table-column prop="typeResult" label="类型" />
          <el-table-column label="测评时间">
          <template #default="{ row }">
            {{ row.createdAt ? formatDate(row.createdAt) : '-' }}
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
import api from '@/api'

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
  version: '',
  dateRange: null
})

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

async function fetchUsers() {
  loading.value = true
  try {
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      keyword: filters.keyword || undefined,
      version: filters.version || undefined
    }
    
    if (filters.dateRange && filters.dateRange.length === 2) {
      params.startDate = filters.dateRange[0]?.toISOString()
      params.endDate = filters.dateRange[1]?.toISOString()
    }
    
    const res = await api.getUsers(params)
    users.value = res.data?.users || []
    pagination.total = res.data?.total || 0
  } catch (e) {
    // Error handled by interceptor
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
  filters.version = ''
  filters.dateRange = null
  handleFilterChange()
}

async function handleView(row) {
  try {
    const res = await api.getUser(row.id)
    currentUser.value = res.data || row
    dialogVisible.value = true
  } catch (e) {
    // Error handled by interceptor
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
    // Error handled by interceptor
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

.filter-form {
  margin-bottom: 20px;
}

.assessments-section {
  margin-top: 20px;
  
  h4 {
    margin-bottom: 15px;
    padding-bottom: 10px;
    border-bottom: 1px solid #e4e7ed;
  }
}
</style>
