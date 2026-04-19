<template>
  <ShareModal
    :visible="showShareModal"
    :share-image-url="shareImageUrl"
    :theme="buttonTheme"
    :assessment-id="assessmentId"
    :type-name="mergedResult?.typeName"
    :score="mergedResult?.score"
    @close="showShareModal = false"
  />
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import ShareModal from './ShareModal.vue'
import { generateShareImage } from '../../utils/share-canvas.js'

const props = defineProps({
  isComboMode: {
    type: Boolean,
    default: false
  },
  currentVersion: {
    type: String,
    default: 'child'
  },
  mergedResult: {
    type: Object,
    default: () => ({})
  },
  siblingResult: {
    type: Object,
    default: null
  },
  comboData: {
    type: Object,
    default: null
  },
  isAuthorized: {
    type: Boolean,
    default: false
  },
  missingVersions: {
    type: Array,
    default: () => []
  },
  displayedData: {
    type: Object,
    default: () => ({})
  },
  assessmentId: {
    type: String,
    required: true
  },
  isComboModalOpen: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['share-complete'])

const route = useRoute()

const showShareModal = ref(false)
const shareImageUrl = ref('')

const buttonTheme = computed(() => {
  const mapping = {
    child: 'adventure',
    teen: 'challenge',
    parent: 'professional'
  }
  return mapping[props.currentVersion] || 'adventure'
})

const generate = async () => {
  const shouldShareCombo = props.isComboMode || (props.isComboModalOpen && props.comboData)

  // Compute combo display types following design spec: parent type × child type
  let resultTypeName = props.mergedResult?.typeName || '探索者'
  let comboSecondType = undefined
  if (shouldShareCombo) {
    if (props.comboData) {
      resultTypeName = props.comboData.parentType || props.mergedResult?.typeName || '探索者'
      comboSecondType = props.comboData.childType || props.siblingResult?.typeName
    } else {
      const isParentView = props.currentVersion === 'parent'
      resultTypeName = isParentView ? props.mergedResult?.typeName : props.siblingResult?.typeName
      comboSecondType = isParentView ? props.siblingResult?.typeName : props.mergedResult?.typeName
    }
  }

  const result = {
    typeName: resultTypeName,
    score: props.mergedResult?.score ?? 0,
    portrait: props.mergedResult?.portrait || props.mergedResult?.typeDescription || '通过测评了解你的学习动力类型'
  }

  // Generate QR code locally pointing to this report page
  const queryParams = new URLSearchParams()
  queryParams.set('source', 'share')
  if (shouldShareCombo) queryParams.set('combo', 'true')
  if (route.query?.siblingId) queryParams.set('siblingId', route.query.siblingId)
  if (route.query?.siblingVersion) queryParams.set('siblingVersion', route.query.siblingVersion)
  const queryString = queryParams.toString()
  const reportUrl = `${window.location.origin}/report/${props.assessmentId}${queryString ? '?' + queryString : ''}`

  // Compute version code and name
  const versionCodeMap = { child: 'E', teen: 'T', parent: 'P' }
  const versionNameMap = { child: '儿童版', teen: '青少年版', parent: '家长版' }
  const versionCode = shouldShareCombo ? 'C' : (versionCodeMap[props.currentVersion] || 'E')
  const versionName = shouldShareCombo ? '组合版' : (versionNameMap[props.currentVersion] || '儿童版')

  // Compute lock state and message
  const isLocked = !props.isAuthorized
  const lockMessage = shouldShareCombo && props.missingVersions?.length > 0
    ? `邀请${props.missingVersions.map(v => v.label).join('和')}完成测评，解锁组合报告`
    : undefined

  // Compute tags from traits (extract first 3 keywords)
  let tags = []
  const traits = props.displayedData?.traits || props.displayedData?.reportContent?.traits
  if (traits) {
    if (Array.isArray(traits)) {
      tags = traits.slice(0, 3)
    } else if (typeof traits === 'string') {
      // Extract meaningful phrases from traits string (comma/semicolon separated)
      const parts = traits.split(/[,，;；]/).map(s => s.trim()).filter(s => s.length > 0 && s.length < 10)
      tags = parts.slice(0, 3)
    }
  }

  const versionMaxScore = {
    child: 50,
    teen: 30,
    parent: 8
  }

  shareImageUrl.value = await generateShareImage(
    shouldShareCombo ? 'combo' : props.currentVersion,
    result,
    reportUrl,
    {
      isLocked,
      lockMessage,
      comboSecondType,
      tags,
      versionCode,
      versionName,
      maxScore: versionMaxScore[props.currentVersion] || 100
    }
  )
  showShareModal.value = true
  emit('share-complete', shareImageUrl.value)
  return shareImageUrl.value
}

defineExpose({ generate })
</script>
