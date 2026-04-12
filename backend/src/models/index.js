const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config');

const sequelize = new Sequelize(
  config.database.database,
  config.database.username,
  config.database.password,
  {
    host: config.database.host,
    port: config.database.port,
    dialect: 'mysql',
    logging: config.env === 'development' ? console.log : false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    operatorsAliases: {
      $gte: Sequelize.Op.gte,
      $gt: Sequelize.Op.gt,
      $lte: Sequelize.Op.lte,
      $lt: Sequelize.Op.lt,
      $eq: Sequelize.Op.eq,
      $ne: Sequelize.Op.ne,
      $like: Sequelize.Op.like,
      $notLike: Sequelize.Op.notLike,
      $between: Sequelize.Op.between,
      $and: Sequelize.Op.and,
      $or: Sequelize.Op.or
    }
  }
);

const User = sequelize.define('User', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  visitorId: {
    type: DataTypes.STRING(64),
    allowNull: false,
    field: 'visitor_id'
  },
  ip: {
    type: DataTypes.STRING(45)
  },
  userAgent: {
    type: DataTypes.TEXT,
    field: 'user_agent'
  },
  source: {
    type: DataTypes.STRING(50),
    defaultValue: 'direct'
  },
  lastActiveAt: {
    type: DataTypes.DATE,
    field: 'last_active_at'
  }
}, {
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { name: 'idx_created_at', fields: ['created_at'] },
    { name: 'idx_last_active', fields: ['last_active_at'] }
  ]
});

const AuthCode = sequelize.define('AuthCode', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  code: {
    type: DataTypes.STRING(16),
    allowNull: false
  },
  version: {
    type: DataTypes.ENUM('E', 'T', 'P', 'C'),
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('unused', 'used'),
    defaultValue: 'unused'
  },
  assessmentId: {
    type: DataTypes.BIGINT.UNSIGNED,
    field: 'assessment_id'
  },
  usedAt: {
    type: DataTypes.DATE,
    field: 'used_at'
  },
  childUsedAt: {
    type: DataTypes.DATE,
    field: 'child_used_at'
  },
  parentUsedAt: {
    type: DataTypes.DATE,
    field: 'parent_used_at'
  }
}, {
  tableName: 'auth_codes',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { name: 'idx_version', fields: ['version'] },
    { name: 'idx_status', fields: ['status'] },
    { name: 'idx_assessment', fields: ['assessmentId'] }
  ]
});

const Assessment = sequelize.define('Assessment', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.BIGINT.UNSIGNED,
    allowNull: false,
    field: 'user_id'
  },
  version: {
    type: DataTypes.ENUM('child', 'teen', 'parent'),
    allowNull: false
  },
  answers: {
    type: DataTypes.JSON,
    allowNull: false
  },
  score: {
    type: DataTypes.INTEGER.UNSIGNED
  },
  typeResult: {
    type: DataTypes.STRING(50),
    field: 'type_result'
  },
  authCodeId: {
    type: DataTypes.BIGINT.UNSIGNED,
    field: 'auth_code_id'
  },
  reportContent: {
    type: DataTypes.TEXT('long'),
    field: 'report_content'
  },
  isDeleted: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0,
    field: 'is_deleted'
  },
  comboChildId: {
    type: DataTypes.BIGINT.UNSIGNED,
    field: 'combo_child_id'
  },
  comboParentId: {
    type: DataTypes.BIGINT.UNSIGNED,
    field: 'combo_parent_id'
  },
  hasComboReport: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0,
    field: 'has_combo_report'
  }
}, {
  tableName: 'assessments',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      name: 'idx_assessments_user_version',
      fields: ['user_id', 'version']
    },
    { name: 'idx_user_id', fields: ['user_id'] },
    { name: 'idx_version', fields: ['version'] },
    { name: 'idx_type_result', fields: ['type_result'] },
    { name: 'idx_auth_code', fields: ['auth_code_id'] },
    { name: 'idx_created_at', fields: ['created_at'] },
    { name: 'idx_is_deleted', fields: ['is_deleted'] },
    { name: 'idx_combo_child', fields: ['combo_child_id'] },
    { name: 'idx_combo_parent', fields: ['combo_parent_id'] }
  ]
});

const Question = sequelize.define('Question', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  version: {
    type: DataTypes.ENUM('child', 'teen', 'parent'),
    allowNull: false
  },
  questionNo: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'question_no'
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  options: {
    type: DataTypes.JSON,
    allowNull: false
  },
  illustration: {
    type: DataTypes.STRING(255)
  },
  isBaseInfo: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0,
    field: 'is_base_info'
  }
}, {
  tableName: 'questions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { unique: true, fields: ['version', 'question_no'] },
    { name: 'idx_version', fields: ['version'] }
  ]
});

const Admin = sequelize.define('Admin', {
  id: {
    type: DataTypes.INTEGER.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  passwordHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'password_hash'
  },
  isSuperAdmin: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0,
    field: 'is_super_admin'
  },
  isActive: {
    type: DataTypes.TINYINT(1),
    defaultValue: 1,
    field: 'is_active'
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    field: 'last_login_at'
  }
}, {
  tableName: 'admins',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    { name: 'idx_is_active', fields: ['isActive'] }
  ]
});

const AuditLog = sequelize.define('AuditLog', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  adminId: {
    type: DataTypes.INTEGER.UNSIGNED,
    allowNull: false,
    field: 'admin_id'
  },
  action: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  targetType: {
    type: DataTypes.STRING(50),
    field: 'target_type'
  },
  targetId: {
    type: DataTypes.STRING(50),
    field: 'target_id'
  },
  details: {
    type: DataTypes.JSON
  },
  ip: {
    type: DataTypes.STRING(45)
  }
}, {
  tableName: 'audit_logs',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    { name: 'idx_admin_id', fields: ['adminId'] },
    { name: 'idx_action', fields: ['action'] },
    { name: 'idx_created_at', fields: ['created_at'] }
  ]
});

const RateLimit = sequelize.define('RateLimit', {
  id: {
    type: DataTypes.BIGINT.UNSIGNED,
    primaryKey: true,
    autoIncrement: true
  },
  keyType: {
    type: DataTypes.ENUM('ip', 'visitor', 'temp'),
    allowNull: false,
    field: 'key_type'
  },
  keyValue: {
    type: DataTypes.STRING(64),
    allowNull: false,
    field: 'key_value'
  },
  count: {
    type: DataTypes.INTEGER.UNSIGNED,
    defaultValue: 1
  },
  resetAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'reset_at'
  }
}, {
  tableName: 'rate_limits',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    { name: 'idx_reset_at', fields: ['resetAt'] }
  ]
});

User.hasMany(Assessment, { foreignKey: 'userId', as: 'assessments' });
Assessment.belongsTo(User, { foreignKey: 'userId', as: 'user' });

AuthCode.belongsTo(Assessment, { foreignKey: 'assessmentId', as: 'assessment' });
Assessment.belongsTo(AuthCode, { foreignKey: 'authCodeId', as: 'authCode' });

Admin.hasMany(AuditLog, { foreignKey: 'adminId', as: 'auditLogs' });
AuditLog.belongsTo(Admin, { foreignKey: 'adminId', as: 'admin' });

Assessment.belongsTo(Assessment, { foreignKey: 'comboChildId', as: 'comboChild' });
Assessment.belongsTo(Assessment, { foreignKey: 'comboParentId', as: 'comboParent' });

module.exports = {
  sequelize,
  User,
  AuthCode,
  Assessment,
  Question,
  Admin,
  AuditLog,
  RateLimit
};
