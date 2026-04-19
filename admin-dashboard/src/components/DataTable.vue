<template>
  <el-table
    v-loading="loading"
    :data="data"
    style="width: 100%"
    :row-class-name="rowClassName"
    @row-click="handleRowClick"
    @sort-change="handleSortChange"
  >
    <el-table-column
      v-for="col in columns"
      :key="col.prop || col.label"
      :prop="col.prop"
      :label="col.label"
      :width="col.width"
      :min-width="col.minWidth"
      :fixed="col.fixed"
      :align="col.align"
      :sortable="col.sortable"
    >
      <template v-if="col.slot" #default="scope">
        <slot :name="col.slot" v-bind="scope" />
      </template>
    </el-table-column>
  </el-table>
  <el-pagination
    v-model:current-page="currentPage"
    v-model:page-size="currentPageSize"
    :total="total"
    :page-sizes="[10, 20, 50, 100]"
    layout="total, sizes, prev, pager, next"
    style="margin-top: 20px"
    @size-change="handleSizeChange"
    @current-change="handlePageChange"
  />
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  data: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 50 },
  rowClassName: { type: [String, Function], default: '' }
})

const emit = defineEmits(['pageChange', 'sizeChange', 'sortChange', 'rowClick', 'update:page', 'update:pageSize'])

const currentPage = computed({
  get: () => props.page,
  set: (val) => emit('update:page', val)
})

const currentPageSize = computed({
  get: () => props.pageSize,
  set: (val) => emit('update:pageSize', val)
})

function handlePageChange(val) {
  emit('pageChange', val)
}

function handleSizeChange(val) {
  emit('sizeChange', val)
}

function handleSortChange(val) {
  emit('sortChange', val)
}

function handleRowClick(row) {
  emit('rowClick', row)
}
</script>
