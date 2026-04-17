# 分享图实现计划

**基于**: `docs/superpowers/specs/2026-04-15-share-image-design.md`
**文件**: `frontend-h5/src/utils/share-canvas.js`

---

## 1. 任务概览

将现有分享图从"渐变+星星+分数卡片"风格重新设计为"杂志封面式"风格。

**关键变更**:
- 移除渐变背景、星星图标、分数卡片
- 改用白色/浅灰底 + 极简留白布局
- 支持组合版融合展示（水平并排类型名）
- 支持锁定骨架屏状态

---

## 2. 详细任务

### 2.1 更新 THEMES 配置

**文件**: `frontend-h5/src/utils/share-canvas.js`

添加 `combo` 主题，修改现有主题去掉渐变：

```javascript
const THEMES = {
  child: {
    primary: '#FF6B35',
    secondary: '#FFD93D',
    bg: '#FFFFFF',
    typeColor: '#FF6B35',
    textColor: '#333333',
    ...
  },
  teen: {
    primary: '#3B82F6',
    secondary: '#06B6D4',
    bg: '#FFFFFF',
    typeColor: '#3B82F6',
    textColor: '#333333',
    ...
  },
  parent: {
    primary: '#1E3A5F',
    secondary: '#0D9488',
    bg: '#F5F5F5',
    typeColor: '#1E3A5F',
    textColor: '#333333',
    ...
  },
  combo: {
    primary: '#1E3A5F',      // 家长主色
    secondary: '#FF6B35',    // 儿童辅色
    bg: '#F5F5F5',
    typeColor: '#1E3A5F',
    textColor: '#333333',
    ...
  }
}
```

### 2.2 重写 `generateShareImage` 函数

**新签名**:
```javascript
export async function generateShareImage(version, result, reportUrl, options = {}) {
  // options: { isLocked, lockMessage, comboSecondType, tags, versionCode, versionName }
}
```

**新布局顺序** (y坐标):
- 0-200px: 顶部留白15%
- 200px: 品牌标题 "少年学习动力觉醒™" (10px, #666)
- 210px: 分隔线 (1px, #E5E5E5, 居中, 宽度60%)
- 230px: 类型名大 (48px, 版本主色, 加粗)
- 290px: 类型名小 如"× 教练型" (32px, 版本次色, 仅combo)
- 360px: 封面语 (18px, #333)
- 430px: 标签行 (#标签 胶囊形状)
- 520px: 分数条 (单版本) 或跳过
- 620px: 二维码 (60×60px)
- 700px: "扫码查看完整报告"
- 1250px: 底部版本色条 + 版本标识

**底部留白15%**: 1250px以下

### 2.3 添加锁定骨架屏渲染

```javascript
function drawSkeletonLayout(ctx, theme, options) {
  // 版本图标占位 (灰色圆角矩形 40×40)
  // 类型名占位 (灰色块)
  // 组合版两个灰色块
  // 引导文案 (16px, #666)
  // 二维码 (始终显示)
  // 底部灰色填充
}
```

### 2.4 更新 Report.vue

**文件**: `frontend-h5/src/views/Report.vue`

找到 `handleShare` 函数，传递新参数:

```javascript
const handleShare = async () => {
  const shouldShareCombo = isComboMode.value || (showComboModal.value && comboData.value)

  // Compute combo display types following design spec: parent type × child type
  let resultTypeName = mergedResult.value.typeName || '探索者'
  let comboSecondType = undefined
  if (shouldShareCombo) {
    if (comboData.value) {
      resultTypeName = comboData.value.parentType || mergedResult.value.typeName || '探索者'
      comboSecondType = comboData.value.childType || siblingResult.value?.typeName
    } else {
      const isParentView = currentVersion.value === 'parent'
      resultTypeName = isParentView ? mergedResult.value.typeName : siblingResult.value?.typeName
      comboSecondType = isParentView ? siblingResult.value?.typeName : mergedResult.value.typeName
    }
  }

  const shareOptions = {
    isLocked: !isAuthorized.value,
    lockMessage: missingVersions.value?.length > 0
      ? `邀请${missingVersions.value.map(v => v.label).join('和')}完成测评，解锁组合报告`
      : undefined,
    comboSecondType,  // 组合版第二类型
    tags: result.tags,  // 特质标签数组
    versionCode: shouldShareCombo ? 'C' :
                 currentVersion.value === 'child' ? 'E' :
                 currentVersion.value === 'teen' ? 'T' :
                 currentVersion.value === 'parent' ? 'P' : 'C',
    versionName: shouldShareCombo ? '组合版' : versionDisplayName.value
  }
  shareImageUrl.value = await generateShareImage(
    shouldShareCombo ? 'combo' : currentVersion.value,
    result,
    reportUrl,
    shareOptions
  )
}
```

**关键约束**:
- 二维码 URL 必须携带 `siblingVersion`（与 `siblingId` 同时存在时）
- 组合版主次排序严格为 **家长类型 × 孩子类型**
- `share-canvas.js` 中 QRCode 生成失败需通过 `logger.js` 记录

### 2.5 验证

- [ ] `npm run build` in frontend-h5 成功
- [ ] 生成的分享图符合杂志封面式布局
- [ ] 锁定状态显示骨架屏
- [ ] 组合版显示双类型并排

---

## 3. 技术约束

- 保持 750×1334 画布
- 保持对 `qrcode` 库的依赖
- 保持 Web Share API 集成
- 不破坏现有 API 兼容性（通过 options 参数）

---

## 4. 实施顺序

1. 更新 THEMES 配置（添加 combo，修改结构）
2. 重写 generateShareImage 主函数
3. 添加 drawSkeletonLayout 辅助函数
4. 添加 drawTags、drawScoreBar 等辅助函数
5. 更新 Report.vue 的调用
6. 构建验证
