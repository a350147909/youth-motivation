-- Migration: Add combo usage tracking fields for C codes and super admin support
-- Created: 2026-04-12

-- Add new columns to auth_codes table for C code usage tracking
ALTER TABLE auth_codes 
ADD COLUMN IF NOT EXISTS child_used_at DATETIME NULL COMMENT '儿童/青少年版使用时间' AFTER used_at,
ADD COLUMN IF NOT EXISTS parent_used_at DATETIME NULL COMMENT '家长版使用时间' AFTER child_used_at;

-- Add is_super_admin column to admins table
ALTER TABLE admins 
ADD COLUMN IF NOT EXISTS is_super_admin TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否为超级管理员' AFTER password_hash;

-- Update existing admin to be super admin
UPDATE admins SET is_super_admin = 1 WHERE username = 'admin';

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_child_used_at ON auth_codes(child_used_at);
CREATE INDEX IF NOT EXISTS idx_parent_used_at ON auth_codes(parent_used_at);
