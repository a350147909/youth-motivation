const { verifyToken, verifyVisitorToken } = require('../utils/helpers');
const { User, Admin } = require('../models');
const config = require('../config');

// 验证访客Token
async function validateVisitorToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ code: 401, message: '未提供认证Token' });
    }

    const token = authHeader.replace('Bearer ', '');
    let visitorId = verifyVisitorToken(token);
    
    if (!visitorId) {
      visitorId = token;
    }
    
    const user = await User.findOne({ where: { visitorId } });
    
    if (!user) {
      return res.status(401).json({ code: 401, message: '无效的Token' });
    }

    req.user = user;
    req.visitorId = visitorId;
    next();
  } catch (error) {
    console.error('Visitor token validation error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误' });
  }
}

// 验证管理员Token
async function validateAdminToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ code: 401, message: '未提供认证Token' });
    }

    const token = authHeader.replace('Bearer ', '');
    const decoded = verifyToken(token);
    
    if (!decoded) {
      return res.status(401).json({ code: 401, message: 'Token已过期或无效' });
    }

    const admin = await Admin.findByPk(decoded.adminId);
    if (!admin || !admin.isActive) {
      return res.status(401).json({ code: 401, message: '管理员账号无效' });
    }

    req.admin = decoded;
    next();
  } catch (error) {
    console.error('Admin token validation error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误' });
  }
}

async function requireSuperAdmin(req, res, next) {
  try {
    const admin = await Admin.findByPk(req.admin.adminId);
    if (!admin || !admin.isSuperAdmin) {
      return res.status(403).json({ code: 403, message: '权限不足，仅超级管理员可执行此操作' });
    }
    next();
  } catch (error) {
    console.error('Super admin check error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误' });
  }
}

module.exports = {
  validateVisitorToken,
  validateAdminToken,
  requireSuperAdmin
};