<template>
  <div class="report-content">
    <ReportSummary
      :score="score || 0"
      :portrait="displayPortrait"
      :theme="theme"
    />

    <ReportSection
      :title="traitsTitle"
      icon="✨"
      :content="traits"
      :theme="theme"
      type="traits"
      :is-authorized="isAuthorized"
      @toggle-auth="$emit('toggle-auth')"
    />

    <ReportSection
      :title="advantagesTitle"
      icon="🌟"
      :items="advantages"
      :theme="theme"
      type="advantages"
      :is-authorized="isAuthorized"
      @toggle-auth="$emit('toggle-auth')"
    />

    <ReportSection
      :title="weaknessesTitle"
      icon="🎯"
      :items="weaknesses"
      :theme="theme"
      type="weaknesses"
      :is-authorized="isAuthorized"
      @toggle-auth="$emit('toggle-auth')"
    />

    <ReportAuthSection
      ref="authSectionRef"
      v-if="!isAuthorized"
      :assessment-id="assessmentId"
      :theme="theme"
      @success="$emit('auth-success', $event)"
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import ReportSummary from './ReportSummary.vue'
import ReportSection from './ReportSection.vue'
import ReportAuthSection from './ReportAuthSection.vue'

const authSectionRef = ref(null)

const props = defineProps({
  score: {
    type: Number,
    default: 0
  },
  portrait: {
    type: String,
    default: ''
  },
  typeName: {
    type: String,
    default: ''
  },
  traits: {
    type: [String, Array],
    default: ''
  },
  advantages: {
    type: Array,
    default: () => []
  },
  weaknesses: {
    type: Array,
    default: () => []
  },
  isAuthorized: {
    type: Boolean,
    default: false
  },
  assessmentId: {
    type: String,
    required: true
  },
  theme: {
    type: String,
    required: true
  }
})

defineEmits(['toggle-auth', 'auth-success'])

const displayPortrait = computed(() => {
  return props.portrait || props.typeName || '暂无描述'
})

const traitsTitle = computed(() => {
  const titles = {
    adventure: '探险特质',
    challenge: '核心特质',
    professional: '核心特质'
  }
  return titles[props.theme] || '核心特质'
})

const advantagesTitle = computed(() => {
  const titles = {
    adventure: '天赋优势',
    challenge: '优势天赋',
    professional: '教育优势'
  }
  return titles[props.theme] || '优势天赋'
})

const weaknessesTitle = computed(() => {
  const titles = {
    adventure: '成长建议',
    challenge: '进阶空间',
    professional: '提升建议'
  }
  return titles[props.theme] || '成长空间'
})

const toggleAuth = () => {
  authSectionRef.value?.toggle()
}

defineExpose({ toggleAuth })
</script>
