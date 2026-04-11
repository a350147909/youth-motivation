-- 创建数据库
CREATE DATABASE IF NOT EXISTS youth_motivation 
DEFAULT CHARACTER SET utf8mb4 
DEFAULT COLLATE utf8mb4_unicode_ci;

USE youth_motivation;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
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

-- 授权码表
CREATE TABLE IF NOT EXISTS auth_codes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(16) NOT NULL COMMENT '授权码',
    version ENUM('E', 'T', 'P', 'C') NOT NULL COMMENT 'E儿童/T青少年/P家长/C组合',
    status ENUM('unused', 'used') DEFAULT 'unused' COMMENT '状态',
    assessment_id BIGINT UNSIGNED COMMENT '绑定的测评记录ID',
    used_at TIMESTAMP NULL COMMENT '使用时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_code (code),
    KEY idx_version (version),
    KEY idx_status (status),
    KEY idx_assessment (assessment_id),
    CONSTRAINT fk_auth_codes_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='授权码表';

-- 测评记录表
CREATE TABLE IF NOT EXISTS assessments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    version ENUM('child', 'teen', 'parent') NOT NULL COMMENT '版本',
    answers JSON NOT NULL COMMENT '答题答案',
    score INT UNSIGNED COMMENT '总分',
    type_result VARCHAR(50) COMMENT '类型结果',
    auth_code_id BIGINT UNSIGNED COMMENT '绑定的授权码ID',
    report_content LONGTEXT COMMENT '报告内容快照',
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
    KEY idx_combo_parent (combo_parent_id) COMMENT '组合报告-家长版关联查询',
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (auth_code_id) REFERENCES auth_codes(id),
    FOREIGN KEY (combo_child_id) REFERENCES assessments(id) COMMENT '自关联-儿童/青少年版',
    FOREIGN KEY (combo_parent_id) REFERENCES assessments(id) COMMENT '自关联-家长版'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测评记录表';

CREATE INDEX idx_assessments_user_version ON assessments(user_id, version);

-- 题目库表
CREATE TABLE IF NOT EXISTS questions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    version ENUM('child', 'teen', 'parent') NOT NULL COMMENT '版本',
    question_no INT UNSIGNED NOT NULL COMMENT '题号',
    content TEXT NOT NULL COMMENT '题目内容',
    options JSON NOT NULL COMMENT '选项',
    illustration VARCHAR(255) COMMENT '插画文件名',
    is_base_info TINYINT(1) DEFAULT 0 COMMENT '是否基础信息题',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_version_no (version, question_no),
    KEY idx_version (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='题目库表';

-- 管理员表
CREATE TABLE IF NOT EXISTS admins (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL COMMENT '用户名',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
    is_active TINYINT(1) DEFAULT 1 COMMENT '是否启用',
    last_login_at TIMESTAMP NULL COMMENT '最后登录时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_username (username),
    KEY idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员表';

-- 审计日志表
CREATE TABLE IF NOT EXISTS audit_logs (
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
    KEY idx_created_at (created_at),
    FOREIGN KEY (admin_id) REFERENCES admins(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='审计日志表';

-- 限流记录表
CREATE TABLE IF NOT EXISTS rate_limits (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    key_type ENUM('ip', 'visitor', 'temp') NOT NULL COMMENT '限流维度',
    key_value VARCHAR(64) NOT NULL COMMENT '键值',
    count INT UNSIGNED DEFAULT 1 COMMENT '计数',
    reset_at TIMESTAMP NOT NULL COMMENT '重置时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_key_type_value (key_type, key_value),
    KEY idx_reset_at (reset_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='访问限流表';
