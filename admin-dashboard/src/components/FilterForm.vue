<template>
  <el-form :inline="true" class="filter-form">
    <el-form-item
      v-for="field in fields"
      :key="field.key"
      :label="field.label"
    >
      <el-select
        v-if="field.type === 'select'"
        :model-value="filters[field.key]"
        :placeholder="field.placeholder"
        clearable
        :style="{ width: field.width || '120px' }"
        @update:model-value="updateField(field.key, $event)"
        @change="emitFilter"
      >
        <el-option
          v-for="opt in field.options"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        />
      </el-select>
      <el-date-picker
        v-else-if="field.type === 'daterange'"
        :model-value="filters[field.key]"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        @update:model-value="updateField(field.key, $event)"
        @change="emitFilter"
      />
      <el-input
        v-else
        :model-value="filters[field.key]"
        :placeholder="field.placeholder"
        clearable
        @update:model-value="updateField(field.key, $event)"
        @keyup.enter="emitFilter"
        @clear="emitFilter"
      />
    </el-form-item>
    <el-form-item>
      <el-button type="primary" @click="emitFilter">搜索</el-button>
      <el-button @click="emitReset">重置</el-button>
    </el-form-item>
    <slot name="actions" />
  </el-form>
</template>

<script setup>
defineProps({
  filters: { type: Object, required: true },
  fields: { type: Array, required: true }
})

const emit = defineEmits(['update:field', 'filter', 'reset'])

function updateField(key, value) {
  emit('update:field', key, value)
}

function emitFilter() {
  emit('filter')
}

function emitReset() {
  emit('reset')
}
</script>

<style lang="scss" scoped>
.filter-form {
  margin-bottom: 20px;
}
</style>
