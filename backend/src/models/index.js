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
    underscored: true,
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
    allowNull: false
  },
  ip: {
    type: DataTypes.STRING(45)
  },
  userAgent: {
    type: DataTypes.TEXT
  },
  source: {
    type: DataTypes.STRING(50),
    defaultValue: 'direct'
  },
  lastActiveAt: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'users',
  timestamps: true,
  underscored: true,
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
    type: DataTypes.BIGINT.UNSIGNED
  },
  usedAt: {
    type: DataTypes.DATE
  },
  childUsedAt: {
    type: DataTypes.DATE
  },
  parentUsedAt: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'auth_codes',
  timestamps: true,
  underscored: true,
  indexes: [
    { name: 'idx_version', fields: ['version'] },
    { name: 'idx_status', fields: ['status'] },
    { name: 'idx_assessment', fields: ['assessment_id'] }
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
    allowNull: false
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
    type: DataTypes.STRING(50)
  },
  authCodeId: {
    type: DataTypes.BIGINT.UNSIGNED
  },
  reportContent: {
    type: DataTypes.TEXT('long')
  },
  isDeleted: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0
  },
  comboChildId: {
    type: DataTypes.BIGINT.UNSIGNED
  },
  comboParentId: {
    type: DataTypes.BIGINT.UNSIGNED
  },
  hasComboReport: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0
  }
}, {
  tableName: 'assessments',
  timestamps: true,
  underscored: true,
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
    allowNull: false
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
    defaultValue: 0
  }
}, {
  tableName: 'questions',
  timestamps: true,
  underscored: true,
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
    allowNull: false
  },
  isSuperAdmin: {
    type: DataTypes.TINYINT(1),
    defaultValue: 0
  },
  isActive: {
    type: DataTypes.TINYINT(1),
    defaultValue: 1
  },
  lastLoginAt: {
    type: DataTypes.DATE
  }
}, {
  tableName: 'admins',
  timestamps: true,
  underscored: true,
  indexes: [
    { name: 'idx_is_active', fields: ['is_active'] }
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
    allowNull: false
  },
  action: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  targetType: {
    type: DataTypes.STRING(50)
  },
  targetId: {
    type: DataTypes.STRING(50)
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
  underscored: true,
  updatedAt: false,
  indexes: [
    { name: 'idx_admin_id', fields: ['admin_id'] },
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
    allowNull: false
  },
  keyValue: {
    type: DataTypes.STRING(64),
    allowNull: false
  },
  count: {
    type: DataTypes.INTEGER.UNSIGNED,
    defaultValue: 1
  },
  resetAt: {
    type: DataTypes.DATE,
    allowNull: false
  }
}, {
  tableName: 'rate_limits',
  timestamps: true,
  underscored: true,
  updatedAt: false,
  indexes: [
    { name: 'idx_reset_at', fields: ['reset_at'] }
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
