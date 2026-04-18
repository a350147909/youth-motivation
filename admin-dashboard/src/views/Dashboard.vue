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
      <el-col :span="8">
        <div class="stat-card">
          <div class="stat-icon">📊</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.shareConversionRate.toFixed(1) }}%</div>
            <div class="stat-label">分享转化率</div>
          </div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="stat-card">
          <div class="stat-icon">🔗</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.shareUsers }}</div>
            <div class="stat-label">分享用户数</div>
          </div>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="stat-card">
          <div class="stat-icon">📱</div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.directUsers }}</div>
            <div class="stat-label">直接用户数</div>
          </div>
        </div>
      </el-col>
    </el-row>
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card>
          <template #header>
            <span>版本分布</span>
          </template>
          <el-row :gutter="20">
            <el-col :span="6">
              <div class="distribution-item">
                <div class="distribution-value">{{ distribution.child || 0 }}</div>
                <div class="distribution-label">儿童版</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="distribution-item">
                <div class="distribution-value">{{ distribution.teen || 0 }}</div>
                <div class="distribution-label">青少年版</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="distribution-item">
                <div class="distribution-value">{{ distribution.parent || 0 }}</div>
                <div class="distribution-label">家长版</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="distribution-item">
                <div class="distribution-value">{{ distribution.combo || 0 }}</div>
                <div class="distribution-label">组合版</div>
              </div>
            </el-col>
          </el-row>
        </el-card>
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
            <el-table-column prop="date" width="120" align="center">
              <template #header>
                <div class="header-cell">日期</div>
              </template>
            </el-table-column>
            <el-table-column prop="E" align="center">
              <template #header>
                <div class="header-cell">儿童版<div class="header-sub">（E码测评数）</div></div>
              </template>
            </el-table-column>
            <el-table-column prop="T" align="center">
              <template #header>
                <div class="header-cell">青少年版<div class="header-sub">（T码测评数）</div></div>
              </template>
            </el-table-column>
            <el-table-column prop="P" align="center">
              <template #header>
                <div class="header-cell">家长版<div class="header-sub">（P码测评数）</div></div>
              </template>
            </el-table-column>
            <el-table-column prop="C" align="center">
              <template #header>
                <div class="header-cell">组合版<div class="header-sub">（C码测评数）</div></div>
              </template>
            </el-table-column>
            <el-table-column prop="comboReport" align="center">
              <template #header>
                <div class="header-cell">组合报告<div class="header-sub">（已生成份数）</div></div>
              </template>
            </el-table-column>
            <el-table-column prop="total" align="center">
              <template #header>
                <div class="header-cell">总计<div class="header-sub">（全部测评数）</div></div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '@/api'
import { logger } from '@/utils/logger'


const stats = ref({
  totalUsers: 0,
  totalCodes: 0,
  usedCodes: 0,
  totalAssessments: 0,
  shareConversionRate: 0,
  shareUsers: 0,
  directUsers: 0
})

const dateRange = ref([])
const trendsData = ref([])
const distribution = ref({})

const fetchDistribution = async () => {
  try {
    const res = await api.getDistribution()
    if (res.code === 0 && res.data) {
      distribution.value = res.data.versionDistribution || {}
    }
  } catch (e) {
    logger.error('获取版本分布数据失败', e)
  }
}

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
    logger.error('获取仪表盘趋势数据失败', e)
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
      totalAssessments: data.totalAssessments || 0,
      shareConversionRate: data.shareConversionRate || 0,
      shareUsers: data.shareUsers || 0,
      directUsers: data.directUsers || 0
    }
    await fetchTrends()
    await fetchDistribution()
  } catch (e) {
    logger.error('获取仪表盘统计数据失败', e)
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

.header-cell {
  text-align: center;
  line-height: 1.3;
}

.header-sub {
  font-size: 12px;
  color: #909399;
  font-weight: 400;
}

.distribution-item {
  text-align: center;
  padding: 16px;
}

.distribution-value {
  font-size: 28px;
  font-weight: 600;
  color: #409eff;
}

.distribution-label {
  font-size: 14px;
  color: #666;
  margin-top: 8px;
}
</style>