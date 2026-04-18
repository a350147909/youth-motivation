# 数据库设计文档

## 数据库: youth_motivation_assessment

---

## 1. 用户表 (users)

存储匿名用户信息，基于设备指纹

```sql
CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    visitor_id VARCHAR(64) NOT NULL COMMENT '设备指纹ID',
    ip VARCHAR(45) COMMENT 'IP地址',
    user_agent TEXT COMMENT '浏览器UA',
    source VARCHAR(50) DEFAULT 'direct' COMMENT '来源：direct/share',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_visitor_id (visitor_id),
    KEY idx_created_at (created_at),
    KEY idx_last_active (last_active_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';
```

---

## 2. 测评记录表 (assessments)

存储测评答题记录和结果

```sql
CREATE TABLE assessments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    version ENUM('child', 'teen', 'parent') NOT NULL COMMENT '版本：child儿童/teen青少年/parent家长',
    answers JSON NOT NULL COMMENT '答题答案 {题号: 选项}',
    score INT UNSIGNED COMMENT '总分',
    type_result VARCHAR(50) COMMENT '类型结果：task_driven/interest_driven/value_driven',
    auth_code_id BIGINT UNSIGNED COMMENT '绑定的授权码ID',
    report_content LONGTEXT COMMENT '报告内容快照（HTML/JSON），读取时动态生成最新内容',
    is_deleted TINYINT(1) DEFAULT 0 COMMENT '逻辑删除标记',
    combo_child_id BIGINT UNSIGNED NULL COMMENT '组合报告-儿童/青少年版测评ID',
    combo_parent_id BIGINT UNSIGNED NULL COMMENT '组合报告-家长版测评ID',
    has_combo_report TINYINT(1) DEFAULT 0 COMMENT '是否已生成组合报告',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_user_id (user_id),
    KEY idx_version (version),
    KEY idx_type_result (type_result),
    KEY idx_auth_code (auth_code_id),
    KEY idx_created_at (created_at),
    KEY idx_is_deleted (is_deleted),
    KEY idx_user_version (user_id, version) COMMENT '同用户不同版本查询优化',
    KEY idx_combo_child (combo_child_id) COMMENT '组合报告-儿童版关联查询',
    KEY idx_combo_parent (combo_parent_id) COMMENT '组合报告-家长版关联查询'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评记录表';
```

---

## 3. 授权码表 (auth_codes)

存储授权码信息

```sql
CREATE TABLE auth_codes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(16) NOT NULL COMMENT '授权码',
    version ENUM('E', 'T', 'P', 'C') NOT NULL COMMENT 'E儿童/T青少年/P家长/C组合',
    status ENUM('unused', 'used') DEFAULT 'unused' COMMENT '状态',
    assessment_id BIGINT UNSIGNED COMMENT '绑定的测评记录ID',
    used_at TIMESTAMP NULL COMMENT '使用时间',
    child_used_at TIMESTAMP NULL COMMENT '儿童/青少年版使用时间（C码专用）',
    parent_used_at TIMESTAMP NULL COMMENT '家长版使用时间（C码专用）',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_code (code),
    KEY idx_version (version),
    KEY idx_status (status),
    KEY idx_assessment (assessment_id),
    KEY idx_child_used_at (child_used_at),
    KEY idx_parent_used_at (parent_used_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='授权码表';
```

**字段说明**:
- `used_at`: 通用使用时间字段，所有版本授权码首次使用时记录
- `child_used_at`: C码专用字段，记录儿童版或青少年版的使用时间
- `parent_used_at`: C码专用字段，记录家长版的使用时间

---

## 4. 题目库表 (questions)

存储三版本的题目内容

```sql
CREATE TABLE questions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    version ENUM('child', 'teen', 'parent') NOT NULL COMMENT '版本',
    question_no INT UNSIGNED NOT NULL COMMENT '题号',
    content TEXT NOT NULL COMMENT '题目内容',
    options JSON NOT NULL COMMENT '选项 [{label, text, score}]',
    illustration VARCHAR(255) COMMENT '插画文件名（仅儿童版）',
    is_base_info TINYINT(1) DEFAULT 0 COMMENT '是否基础信息题（仅家长版）',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_version_no (version, question_no),
    KEY idx_version (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='题目库表';
```

---

## 5. 报告模板表 (reports) - 预留

v2.3+版本使用，本期仅静态展示

```sql
CREATE TABLE reports (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    version ENUM('child', 'teen', 'parent', 'combo') NOT NULL COMMENT '版本',
    type VARCHAR(50) NOT NULL COMMENT '类型标识',
    content_json JSON COMMENT '报告内容JSON模板',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_version_type (version, type),
    KEY idx_version (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='报告模板表（预留）';
```

---

## 6. 管理员表 (admins)

后台管理账号

```sql
CREATE TABLE admins (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL COMMENT '用户名',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
    is_super_admin TINYINT(1) DEFAULT 0 COMMENT '是否为超级管理员',
    is_active TINYINT(1) DEFAULT 1 COMMENT '是否启用',
    last_login_at TIMESTAMP NULL COMMENT '最后登录时间',
    login_attempts INT NOT NULL DEFAULT 0 COMMENT '连续登录失败次数',
    locked_until DATETIME NULL COMMENT '账户锁定截止时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_username (username),
    KEY idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员表';
```

**字段说明**:
- `is_super_admin`: 超级管理员标志，仅超级管理员可以创建新管理员账号
- 默认第一个管理员账号（admin/admin123）为超级管理员
- `login_attempts`: 连续登录失败次数，登录成功后重置为0
- `locked_until`: 账户锁定截止时间，超过此时间后自动解锁（NULL表示未锁定）

---

## 7. 审计日志表 (audit_logs)

记录管理员操作

```sql
CREATE TABLE audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    admin_id INT UNSIGNED NOT NULL COMMENT '管理员ID',
    action VARCHAR(50) NOT NULL COMMENT '操作类型',
    target_type VARCHAR(50) COMMENT '目标类型',
    target_id VARCHAR(50) COMMENT '目标ID',
    details JSON COMMENT '操作详情',
    ip VARCHAR(45) COMMENT 'IP地址',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY idx_admin_id (admin_id),
    KEY idx_action (action),
    KEY idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='审计日志表';
```

---

## 8. 访问限流表 (rate_limits)

记录IP/设备访问频次（用于限流）

```sql
CREATE TABLE rate_limits (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    key_type ENUM('ip', 'visitor', 'temp') NOT NULL COMMENT '限流维度',
    key_value VARCHAR(64) NOT NULL COMMENT '键值',
    count INT UNSIGNED DEFAULT 1 COMMENT '计数',
    reset_at TIMESTAMP NOT NULL COMMENT '重置时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_key_type_value (key_type, key_value),
    KEY idx_reset_at (reset_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='访问限流表';
```

---

## 数据关系图

> 注：表间关联由 Sequelize ORM 在应用层管理（hasMany/belongsTo），数据库层面不使用外键约束。

```
users ||--o{ assessments : has
assessments ||--o| auth_codes : uses
auth_codes ||--o| assessments : binds_to
admins ||--o{ audit_logs : creates
```

---

## 索引策略

1. **高频查询字段**: 添加单列索引
2. **组合查询**: 添加联合索引
3. **关联字段**: 为关联查询常用的字段手动创建索引
4. **时间范围查询**: 为created_at添加索引

---

## 数据保留策略

| 数据类型 | 保留时长 | 处理方式 |
|---------|---------|---------|
| 用户数据（匿名）| 30天 | 逻辑删除，90天后物理删除 |
| 测评记录（匿名）| 30天 | 逻辑删除，90天后物理删除 |
| 授权码记录 | 永久 | 不删除 |
| 审计日志 | 2年 | 定期清理 |
| 限流记录 | 24小时 | 自动过期 |

---

## 版本更新记录

### 2026-04-12 - v2.6更新
- **auth_codes表**: 新增 `child_used_at` 和 `parent_used_at` 字段，用于C码（组合版授权码）分别记录儿童/青少年版和家长版的使用时间
- **admins表**: 新增 `is_super_admin` 字段，用于区分超级管理员和普通管理员，仅超级管理员可创建新管理员账号

### 2026-04-18 - v2.7更新
- **admins表**: 新增 `login_attempts` 和 `locked_until` 字段，用于管理员登录安全机制（连续失败锁定）
- **迁移脚本**: `database/migrations/003_add_login_attempts.sql`
