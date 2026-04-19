<template>
  <el-dialog
    :model-value="visible"
    :title="title"
    width="400px"
    @update:model-value="handleCancel"
  >
    <el-form :model="form" label-width="80px">
      <el-form-item label="管理员密码" required>
        <el-input
          v-model="form.password"
          type="password"
          show-password
          placeholder="请输入密码确认操作"
        />
      </el-form-item>
      <slot name="extra" />
    </el-form>
    <template #footer>
      <el-button @click="handleCancel">取消</el-button>
      <el-button
        type="danger"
        :loading="loading"
        @click="handleConfirm"
      >
        {{ confirmText }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { reactive, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '确认操作' },
  confirmText: { type: String, default: '确认' },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['confirm', 'cancel', 'update:visible'])

const form = reactive({
  password: ''
})

watch(() => props.visible, (val) => {
  if (val) {
    form.password = ''
  }
})

function handleConfirm() {
  emit('confirm', form.password)
}

function handleCancel() {
  emit('update:visible', false)
  emit('cancel')
}
</script>
