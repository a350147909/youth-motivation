# API接口设计文档

## 基础信息

- **Base URL**: `https://api.your-domain.com/v1`
- **Content-Type**: `application/json`
- **字符编码**: UTF-8

---

## 响应格式

```json
{
  "code": 0,
  "message": "success",
  "data": {}
}
```

### formatResponse 说明
- 成功时 `code` 为 `0`，错误时为对应 HTTP 状态码（400/401/403/404/409/429/500）
- `data` 字段在值为 `null` 时会被省略（如 `formatResponse(0, 'success')` 不含 `data` 字段）
- 错误码标识（如 `AUTH_CODE_USED`）放在 `data.error` 中
- 验证错误详情放在 `data.errors` 数组中（来自 express-validator）

### 状态码

| Code | 含义 |
|------|------|
| 0 | 成功 |
| 400 | 请求参数错误 |
| 401 | 未授权 |
| 403 | 禁止访问 |
| 404 | 资源不存在 |
| 409 | 资源冲突 |
| 429 | 请求过于频繁 |
| 500 | 服务器内部错误 |

---

## 用户端 API

### 1. 设备认证

#### POST /auth/device
设备指纹认证，获取访客Token

**请求参数**:
```json
{
  "visitorId": "string",      // 设备指纹ID（必填）
  "fingerprint": "object"     // 指纹详情（可选）
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "visitorToken": "string",   // 访客Token
    "isNew": true               // 是否新用户
  }
}
```

---

### 2. 获取题目

#### GET /questions/:version
获取指定版本的题目列表

**路径参数**:
- `version`: `child` | `teen` | `parent`

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "version": "child",
    "instruction": "欢迎，探险家！...",
    "questions": [
      {
        "id": 1,
        "questionNo": 1,
        "content": "登岛后看到三条路径，你会选择：",
        "illustration": "1-1 登岛后看到三条路径，你会选择.webp",
        "options": [
          {"label": "A", "text": "那条平坦、有清晰脚印的大路"},
          {"label": "B", "text": "那条指向远处神秘闪光的小径"},
          {"label": "C", "text": "那条沿着河流、能获取水源的路径"}
        ]
      }
    ]
  }
}
```

---

### 3. 提交测评

#### POST /assessments
提交测评答案

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**请求参数**:
```json
{
  "version": "child",           // 版本
  "answers": {                  // 答题答案
    "1": "A",
    "2": "B",
    "3": "C"
  }
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "assessmentId": "string",     // 测评ID
    "score": 28,                  // 总分
    "typeResult": "interest_driven",  // 类型结果
    "typeName": "兴趣驱动型探险家",    // 类型名称
    "portrait": "你是充满好奇心的奇遇发现者...",
    "isAuthorized": false         // 是否已授权查看完整报告
  }
}
```

---

### 4. 获取测评结果

#### GET /assessments/:id
获取测评结果

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "string",
    "version": "child",
    "score": 28,
    "typeResult": "interest_driven",
    "typeName": "兴趣驱动型探险家",
    "portrait": "你是充满好奇心的奇遇发现者...",
    "reportContent": "string",    // 完整报告内容（HTML）
    "isAuthorized": false,         // 是否已授权（已绑定授权码）
    "authCode": null,             // 使用的授权码（未授权时为null）
    "canViewCombo": false,        // 是否可以查看组合报告
    "createdAt": "2026-04-10T10:00:00Z"
  }
}
```

**错误码**:
- 403: 未授权，需要先验证授权码

---

### 5. 验证授权码

#### POST /auth-codes/validate
验证并绑定授权码

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**请求参数**:
```json
{
  "code": "E1234ABCD5678",      // 授权码
  "assessmentId": "string"      // 测评ID
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "valid": true,
    "version": "E",               // 授权码版本
    "versionName": "儿童版",
    "canViewCombo": false,         // 是否可以查看组合报告
    "assessmentId": "string"       // 测评ID（非C码首次绑定时返回）
  }
}
```

**C码响应示例**（首次使用）:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "valid": true,
    "version": "C",
    "versionName": "组合版",
    "unlockType": "single",
    "message": "C码首次使用，已解锁当前版本报告"
  }
}
```

**C码响应示例**（第二次使用，解锁组合报告）:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "valid": true,
    "version": "C",
    "versionName": "组合版",
    "unlockType": "combo",
    "message": "双版本测评完成，已解锁组合报告",
    "comboReport": {
      "childAssessmentId": "string",
      "parentAssessmentId": "string",
      "childType": "interest_driven",
      "parentType": "coach",
      "report": {}
    }
  }
}
```

**C码响应示例**（同一assessment重复验证）:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "valid": true,
    "version": "C",
    "versionName": "组合版",
    "unlockType": "combo",
    "canUnlockCombo": true,
    "comboStatus": {
      "canUnlock": true,
      "currentVersion": "child",
      "siblingVersion": "parent",
      "siblingCompleted": true,
      "hasComboReport": true,
      "siblingAssessmentId": "string"
    }
  }
}
```

**错误码**:
- 400: AUTH_CODE_INVALID - 授权码格式不正确
- 404: AUTH_CODE_NOT_FOUND - 授权码不存在
- 409: AUTH_CODE_USED - 授权码已被使用
- 400: AUTH_CODE_VERSION_MISMATCH - 授权码版本不匹配

---

### 6. 获取历史测评记录

#### GET /assessments/history
获取当前设备的历史测评记录

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "assessments": [
      {
        "id": "string",
        "version": "child",
        "typeName": "兴趣驱动型探险家",
        "score": 28,
        "isAuthorized": true,
        "createdAt": "2026-04-10T10:00:00Z"
      }
    ]
  }
}
```

---

### 7. 通过授权码查找报告

#### GET /assessments/by-auth-code/:code
通过已使用的授权码查找绑定的测评报告（用于清除数据后恢复报告查看）

**路径参数**:
- `code`: 授权码（格式：E/T/P/C + 8-15位字母数字）

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "string",
    "version": "child",
    "score": 28,
    "typeResult": "interest_driven",
    "typeName": "兴趣驱动型探险家",
    "portrait": "你是充满好奇心的奇遇发现者...",
    "createdAt": "2026-04-10T10:00:00Z",
    "isAuthorized": true,
    "isReclaimed": false,
    "reportContent": "string",
    "isComboCode": false
  }
}
```

**说明**:
- `isReclaimed`: 是否为跨设备找回（当测评所属用户ID与当前用户ID不同时为true）
- `isComboCode`: 是否为C码授权码
- 若为C码，响应还包含 `siblingAssessmentId`、`siblingVersion`、`canViewCombo` 及 `siblingReport` 字段

**错误码**:
- 400: 授权码格式不正确 / 该授权码尚未使用
- 404: 授权码不存在 / 绑定的测评记录不存在

---

### 8. 生成分享图

#### POST /assessments/:id/share-image
生成分享图片

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "imageUrl": "string"          // 图片URL（或Base64）
  }
}
```

---

### 9. 查询同类版本测评

#### GET /assessments/:id/sibling
查询同设备上另一版本的测评记录

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "siblingId": "string",        // 另一版本测评ID
    "version": "teen",             // 另一版本
    "canUnlockCombo": true         // 是否可以解锁组合报告
  }
}
```

---

### 10. 检查组合报告解锁资格

#### GET /assessments/:id/can-unlock-combo
检查是否可以解锁组合报告

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "canUnlock": true,             // 是否可以解锁
    "reason": "string",            // 原因说明
    "requiredVersions": ["child", "parent"]  // 需要的版本组合
  }
}
```

---

### 11. 获取组合报告

#### GET /assessments/:id/combo-report
获取亲子组合报告

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {visitorToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "assessmentId": "string",                // 当前测评ID
    "comboReport": {
      "matchLevel": "★★★",                  // 匹配星级
      "matchDescription": "中性适配（短期稳定，长期有风险）", // 匹配描述
      "childAdvice": {                       // 孩子专属成长支持方案
        "title": "孩子专属成长支持方案",
        "tips": ["建议1", "建议2", "建议3"]
      },
      "parentAdvice": {                      // 家长双向优化指南
        "title": "家长双向优化指南",
        "tips": ["建议1", "建议2", "建议3"]
      }
    },
    "childAssessment": {
      "id": "string",
      "version": "child|teen",
      "type": "task_driven|interest_driven|value_driven",
      "score": 28
    },
    "parentAssessment": {
      "id": "string",
      "version": "parent",
      "type": "supervisor|emotional|laissez_faire|coach",
      "score": 28
    }
  }
}
```

**错误码**:
- 403: 请先使用C码解锁组合报告
- 404: 测评记录不存在或未找到另一版本测评

---

## 管理后台 API

### 认证

#### POST /admin/auth/login
管理员登录

**请求参数**:
```json
{
  "username": "admin",
  "password": "password"
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": 1,                        // 管理员ID
    "accessToken": "string",      // Access Token（2小时有效期）
    "refreshToken": "string",     // Refresh Token（7天有效期）
    "expiresIn": 7200,
    "isSuperAdmin": true          // 是否为超级管理员
  }
}
```

#### POST /admin/auth/logout
管理员登出

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

---

### 数据统计

#### GET /admin/dashboard/stats
获取统计总览

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "totalAssessments": 1234,
    "totalUsers": 567,
    "todayAssessments": 89,
    "versionDistribution": {
      "child": 400,
      "teen": 300,
      "parent": 534
    },
    "typeDistribution": {
      "task_driven": 411,
      "interest_driven": 456,
      "value_driven": 367
    },
    "authCodeStats": {
      "total": 1000,
      "used": 567,
      "unused": 433
    }
  }
}
```

#### GET /admin/dashboard/trends
获取趋势数据

**查询参数**:
- `startDate`: 开始日期 (YYYY-MM-DD)
- `endDate`: 结束日期 (YYYY-MM-DD)
- `version`: 版本筛选（可选）

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "dates": ["2026-04-01", "2026-04-02", ...],
    "counts": [45, 67, 89, ...],
    "versionBreakdown": {
      "E": [20, 30, 40, ...],
      "T": [15, 20, 25, ...],
      "P": [10, 17, 24, ...],
      "C": [5, 8, 12, ...],
      "comboReport": [3, 5, 7, ...]
    }
  }
}
```

**说明**:
- `versionBreakdown` 使用授权码版本（E/T/P/C）而非测评版本（child/teen/parent），这是设计意图——按授权码类型统计可直观反映付费转化情况
- `comboReport` 数组统计每日生成组合报告的数量

#### GET /admin/dashboard/distribution
获取分布数据（按版本的类型分布与分数统计）

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "versionDistribution": {
      "child": 400,
      "teen": 300,
      "parent": 534
    },
    "typeDistribution": {
      "child": {
        "task_driven": 120,
        "interest_driven": 150,
        "value_driven": 130
      },
      "teen": {
        "task_driven": 100,
        "interest_driven": 110,
        "value_driven": 90
      },
      "parent": {
        "supervisor": 150,
        "emotional": 130,
        "laissez_faire": 120,
        "coach": 134
      }
    },
    "scoreDistribution": {
      "child": { "min": 15, "max": 45, "avg": 28.5 },
      "teen": { "min": 10, "max": 30, "avg": 20.2 },
      "parent": { "min": 8, "max": 24, "avg": 16.0 }
    }
  }
}
```

---

### 用户管理

#### GET /admin/users
获取用户列表

**查询参数**:
- `page`: 页码（默认1）
- `pageSize`: 每页数量（默认50）
- `keyword`: 搜索关键词（visitorId）
- `version`: 版本筛选
- `startDate`: 开始日期
- `endDate`: 结束日期

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "total": 567,
    "page": 1,
    "pageSize": 50,
    "users": [
      {
        "id": "string",
        "visitorId": "string",
        "ip": "xxx.xxx.xxx.xxx",
        "source": "share",
        "assessmentCount": 3,
        "createdAt": "2026-04-10T10:00:00Z",
        "lastActiveAt": "2026-04-10T12:00:00Z"
      }
    ]
  }
}
```

#### GET /admin/users/:id
获取用户详情

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "string",
    "visitorId": "string",
    "ip": "xxx.xxx.xxx.xxx",
    "userAgent": "...",
    "source": "share",
    "assessments": [
      {
        "id": "string",
        "version": "child",
        "score": 28,
        "typeResult": "interest_driven",
        "authCode": "E1234ABCD5678",
        "createdAt": "2026-04-10T10:00:00Z"
      }
    ],
    "createdAt": "2026-04-10T10:00:00Z"
  }
}
```

#### GET /admin/users/:id/assessments
获取指定用户的测评记录列表

**路径参数**:
- `id`: 用户ID

**查询参数**:
- `page`: 页码（默认1）
- `pageSize`: 每页数量（默认50）

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "total": 3,
    "page": 1,
    "pageSize": 50,
    "userId": 123,
    "visitorId": "string",
    "assessments": [
      {
        "id": "string",
        "version": "child",
        "versionName": "儿童版",
        "score": 28,
        "typeResult": "interest_driven",
        "typeName": "兴趣驱动型探险家",
        "authCode": "E1234ABCD5678",
        "createdAt": "2026-04-10T10:00:00Z"
      }
    ]
  }
}
```

**错误码**:
- 404: 用户不存在

---

### 授权码管理

#### POST /admin/auth-codes
批量生成授权码

**请求参数**:
```json
{
  "version": "E",               // E/T/P/C
  "count": 100                  // 生成数量（1-1000）
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "generated": 100,
    "codes": ["E1234ABCD5678", "E8765DCBA4321", ...]
  }
}
```

#### GET /admin/auth-codes
获取授权码列表

**查询参数**:
- `page`: 页码
- `pageSize`: 每页数量
- `version`: 版本筛选
- `status`: 状态筛选（unused/used）
- `keyword`: 搜索关键词
- `startDate`: 创建时间开始日期（ISO格式）
- `endDate`: 创建时间结束日期（ISO格式）

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "total": 1000,
    "page": 1,
    "pageSize": 50,
    "codes": [
      {
        "id": "string",
        "code": "E1234ABCD5678",
        "version": "E",
        "versionName": "儿童版",
        "status": "used",
        "assessmentId": "string",
        "usedAt": "2026-04-10T10:00:00Z",
        "childUsedAt": "2026-04-10T10:00:00Z",    // C码：儿童/青少年版使用时间
        "parentUsedAt": "2026-04-10T10:00:00Z",  // C码：家长版使用时间
        "createdAt": "2026-04-09T08:00:00Z"
      }
    ]
  }
}
```

**说明**:
- `childUsedAt`: 仅C码使用，记录儿童版或青少年版的使用时间
- `parentUsedAt`: 仅C码使用，记录家长版的使用时间
- 非C码授权码这两个字段为null

#### GET /admin/auth-codes/export
导出授权码

**查询参数**:
- `version`: 版本筛选
- `status`: 状态筛选
- `startDate`: 创建时间开始日期
- `endDate`: 创建时间结束日期

**响应**: Excel文件下载

#### DELETE /admin/auth-codes/:id
删除授权码（仅可删除未使用的授权码）

**路径参数**:
- `id`: 授权码ID

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

**错误码**:
- 400: 已使用的授权码无法删除
- 404: 授权码不存在

---

### 测评记录管理

#### GET /admin/assessments
获取测评记录列表

**查询参数**:
- `page`: 页码
- `pageSize`: 每页数量
- `version`: 版本筛选
- `type`: 类型筛选
- `startDate`: 开始日期
- `endDate`: 结束日期
- `keyword`: 搜索关键词（授权码）

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "total": 1234,
    "page": 1,
    "pageSize": 50,
    "assessments": [
      {
        "id": "string",
        "userId": "string",
        "visitorId": "string",
        "version": "child",
        "versionName": "儿童版",
        "score": 28,
        "typeResult": "interest_driven",
        "typeName": "兴趣驱动型探险家",
        "authCode": "E1234ABCD5678",
        "isDeleted": false,
        "createdAt": "2026-04-10T10:00:00Z"
      }
    ]
  }
}
```

#### GET /admin/assessments/:id
获取单个测评记录详情

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "string",
    "userId": 123,
    "visitorId": "string",
    "version": "child",
    "versionName": "儿童版",
    "score": 28,
    "typeResult": "interest_driven",
    "typeName": "兴趣驱动型探险家",
    "answers": { "1": "A", "2": "B", "3": "C" },
    "reportContent": "string",
    "authCode": "E1234ABCD5678",
    "isDeleted": false,
    "createdAt": "2026-04-10T10:00:00Z"
  }
}
```

**错误码**:
- 404: 测评记录不存在

#### DELETE /admin/assessments/:id
逻辑删除测评记录

**请求参数**:
```json
{
  "password": "admin_password",  // 管理员密码确认
  "reason": "删除原因（可选）"
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

#### PUT /admin/assessments/:id/restore
恢复已逻辑删除的测评记录（仅超级管理员可用）

**路径参数**:
- `id`: 测评ID

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

**错误码**:
- 403: 权限不足，仅超级管理员可恢复测评记录
- 404: 测评记录不存在或未被删除

---

### 数据导出

#### GET /admin/export/assessments
导出测评记录

**查询参数**:
- `startDate`: 开始日期
- `endDate`: 结束日期
- `version`: 版本筛选

**响应**: Excel文件下载

#### GET /admin/export/users/:id
导出指定用户数据

**响应**: Excel文件下载（包含用户信息、测评记录、授权码使用记录）

---

### 管理员管理（仅超级管理员可用）

#### GET /admin/admins
获取管理员列表

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": [
    {
      "id": "string",
      "username": "admin",
      "isSuperAdmin": true,
      "isActive": true,
      "lastLoginAt": "2026-04-10T10:00:00Z",
      "createdAt": "2026-04-10T08:00:00Z"
    }
  ]
}
```

#### POST /admin/admins
创建新管理员

**请求头**:
```
Authorization: Bearer {accessToken}
```

**请求参数**:
```json
{
  "username": "newadmin",       // 用户名（3-50字符）
  "password": "password123",    // 密码（至少6位）
  "isSuperAdmin": false         // 是否为超级管理员（可选，默认false）
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "string",
    "username": "newadmin",
    "isSuperAdmin": false
  }
}
```

**错误码**:
- 403: 权限不足，仅超级管理员可创建新管理员
- 400: 用户名已存在
- 400: 请求参数错误（用户名/密码不符合要求）

#### DELETE /admin/admins/:id
删除管理员（仅超级管理员可用）

**路径参数**:
- `id`: 管理员ID

**请求头**:
```
Authorization: Bearer {accessToken}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

**错误码**:
- 403: 权限不足，仅超级管理员可删除管理员
- 400: 不能删除自己
- 400: 不能删除超级管理员
- 404: 管理员不存在

#### PUT /admin/admins/:id/password
重置管理员密码（仅超级管理员可用）

**路径参数**:
- `id`: 管理员ID

**请求头**:
```
Authorization: Bearer {accessToken}
```

**请求参数**:
```json
{
  "newPassword": "newpassword123"  // 新密码（至少6位）
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

**错误码**:
- 403: 权限不足，仅超级管理员可重置密码
- 404: 管理员不存在

---

### 管理员个人操作

#### PUT /admin/admins/me/password
修改自己的密码（任何管理员）

**请求头**:
```
Authorization: Bearer {accessToken}
```

**请求参数**:
```json
{
  "oldPassword": "oldpassword",     // 原密码
  "newPassword": "newpassword123"   // 新密码（至少6位）
}
```

**响应**:
```json
{
  "code": 0,
  "message": "success"
}
```

**错误码**:
- 400: 原密码错误
- 400: 请求参数错误

---

## 接口限流

| 接口 | 限流策略 |
|------|---------|
| 通用接口 | 单IP 60次/分钟 |
| 授权码验证 | 单IP 30次/分钟 |
| 提交测评 | 单设备 100次/天 |
| 临时ID | 单IP 50次/天，单会话10次 |
| 管理员登录 | 5分钟内最多5次失败尝试 |

---

## 错误响应示例

> **注意**：所有错误响应遵循 `{ code, message, data }` 格式。错误码放在 `data.error` 中，验证错误详情放在 `data.errors` 数组中。当 `data` 为 null 时该字段可省略（参见 `formatResponse` 说明）。

### 授权码错误
```json
{
  "code": 409,
  "message": "该授权码已被使用，请重新输入",
  "data": {
    "error": "AUTH_CODE_USED"
  }
}
```

### 限流错误
```json
{
  "code": 429,
  "message": "操作过于频繁，请稍后再试"
}
```

### 参数错误（验证失败）
```json
{
  "code": 400,
  "message": "请求参数错误",
  "data": {
    "errors": [
      { "msg": "版本不能为空", "param": "version", "location": "body" }
    ]
  }
}
```
