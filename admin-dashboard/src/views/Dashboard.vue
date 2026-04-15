<template>
  <div class="dashboard">
    <el-row :gutter="20">
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalUsers }}</div>
            <div class="stat-label">用户总数</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-icon">🔑</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalCodes }}</div>
            <div class="stat-label">授权码总数</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-icon">✅</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.usedCodes }}</div>
            <div class="stat-label">已使用</div>
          </div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="stat-card">
          <div class="stat-icon">📝</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalAssessments }}</div>
            <div class="stat-label">评测总数</div>
          </div>
        </div>
      </el-col>
    </el-row>
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card class="chart-card">
          <template #header>
            <div class="trends-header">
              <span>评测趋势</span>
              <el-date-picker
                v-model="dateRange"
                type="daterange"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                @change="fetchTrends"
              />
            </div>
          </template>
          <el-table :data="trendsData" style="width: 100%">
            <el-table-column prop="date" label="日期" width="120" />
            <el-table-column prop="E" label="儿童版" />
            <el-table-column prop="T" label="青少年版" />
            <el-table-column prop="P" label="家长版" />
            <el-table-column prop="C" label="组合版" />
            <el-table-column prop="comboReport" label="组合报告" />
            <el-table-column prop="total" label="总计" />
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '@/api'
import dayjs from 'dayjs'

const stats = ref({
  totalUsers: 0,
  totalCodes: 0,
  usedCodes: 0,
  totalAssessments: 0
})

const dateRange = ref([])
const trendsData = ref([])

const fetchTrends = async () => {
  try {
    const params = {}
    if (dateRange.value && dateRange.value.length === 2) {
      params.startDate = dateRange.value[0]
      params.endDate = dateRange.value[1]
    }
    const res = await api.getDashboardTrends(params)
    if (res.code === 0 && res.data) {
      const { dates, counts, versionBreakdown } = res.data
      trendsData.value = dates.map((date, index) => ({
        date,
        E: versionBreakdown.E[index] || 0,
        T: versionBreakdown.T[index] || 0,
        P: versionBreakdown.P[index] || 0,
        C: versionBreakdown.C[index] || 0,
        comboReport: versionBreakdown.comboReport[index] || 0,
        total: counts[index] || 0
      }))
    }
  } catch (e) {
    // Handle error
  }
}

onMounted(async () => {
  try {
    const res = await api.getDashboardStats()
    const data = res.data || {}
    stats.value = {
      totalUsers: data.totalUsers || 0,
      totalCodes: data.authCodeStats?.total || 0,
      usedCodes: data.authCodeStats?.used || 0,
      totalAssessments: data.totalAssessments || 0
    }
    await fetchTrends()
  } catch (e) {
    // Handle error
  }
})
</script>

<style lang="scss" scoped>
.dashboard {
  padding: 0;
}

.stat-card {
  background: white;
  border-radius: 8px;
  padding: 24px;
  display: flex;
  align-items: center;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.stat-icon {
  font-size: 40px;
  margin-right: 20px;
}

.stat-value {
  font-size: 32px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}

.chart-card {
  height: 100%;
}

.trends-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>