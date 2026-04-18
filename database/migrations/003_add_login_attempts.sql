-- Migration: Add login attempt tracking and account lockout fields to admins table
-- Created: 2026-04-18

ALTER TABLE admins
ADD COLUMN IF NOT EXISTS login_attempts INT NOT NULL DEFAULT 0 COMMENT '连续登录失败次数' AFTER last_login_at,
ADD COLUMN IF NOT EXISTS locked_until DATETIME NULL COMMENT '账户锁定截止时间' AFTER login_attempts;
