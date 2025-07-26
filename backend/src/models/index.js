const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config/database');

// Initialize Sequelize
const sequelize = new Sequelize(config.url, {
  dialect: config.dialect,
  logging: config.logging,
  define: config.define,
  pool: config.pool
});

// Define models
const User = sequelize.define('User', {
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true }
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false
  },
  firstName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'first_name'
  },
  lastName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'last_name'
  },
  barNumber: {
    type: DataTypes.STRING,
    field: 'bar_number'
  },
  role: {
    type: DataTypes.STRING,
    defaultValue: 'attorney'
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    field: 'last_login_at'
  }
}, {
  tableName: 'users',
  timestamps: true,
  underscored: true
});

const Client = sequelize.define('Client', {
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: User, key: 'id' },
    field: 'user_id'
  },
  firstName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'first_name'
  },
  lastName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'last_name'
  },
  middleName: {
    type: DataTypes.STRING,
    field: 'middle_name'
  },
  dateOfBirth: {
    type: DataTypes.DATEONLY,
    field: 'date_of_birth'
  },
  ssn: {
    type: DataTypes.STRING
  },
  phoneNumber: {
    type: DataTypes.STRING,
    field: 'phone_number'
  },
  email: {
    type: DataTypes.STRING,
    validate: { isEmail: true }
  },
  address: {
    type: DataTypes.TEXT
  },
  emergencyContact: {
    type: DataTypes.STRING,
    field: 'emergency_contact'
  },
  emergencyPhone: {
    type: DataTypes.STRING,
    field: 'emergency_phone'
  },
  jailStatus: {
    type: DataTypes.STRING,
    defaultValue: 'unknown',
    field: 'jail_status'
  },
  jailFacility: {
    type: DataTypes.STRING,
    field: 'jail_facility'
  },
  bookingNumber: {
    type: DataTypes.STRING,
    field: 'booking_number'
  },
  bondAmount: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'bond_amount'
  },
  jailStatusUpdated: {
    type: DataTypes.DATE,
    field: 'jail_status_updated'
  },
  notes: {
    type: DataTypes.TEXT
  }
}, {
  tableName: 'clients',
  timestamps: true,
  underscored: true
});

const Case = sequelize.define('Case', {
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: User, key: 'id' },
    field: 'user_id'
  },
  clientId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: Client, key: 'id' },
    field: 'client_id'
  },
  caseNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: 'case_number'
  },
  courtDivision: {
    type: DataTypes.STRING,
    field: 'court_division'
  },
  judge: {
    type: DataTypes.STRING
  },
  prosecutor: {
    type: DataTypes.STRING
  },
  charges: {
    type: DataTypes.ARRAY(DataTypes.TEXT)
  },
  caseType: {
    type: DataTypes.STRING,
    field: 'case_type'
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'active'
  },
  arrestDate: {
    type: DataTypes.DATEONLY,
    field: 'arrest_date'
  },
  filingDate: {
    type: DataTypes.DATEONLY,
    field: 'filing_date'
  },
  disposition: {
    type: DataTypes.TEXT
  },
  sentence: {
    type: DataTypes.TEXT
  },
  notes: {
    type: DataTypes.TEXT
  },
  metadata: {
    type: DataTypes.JSONB
  }
}, {
  tableName: 'cases',
  timestamps: true,
  underscored: true
});

const Hearing = sequelize.define('Hearing', {
  caseId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: Case, key: 'id' },
    field: 'case_id'
  },
  hearingType: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'hearing_type'
  },
  scheduledDate: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'scheduled_date'
  },
  courtroom: {
    type: DataTypes.STRING
  },
  judge: {
    type: DataTypes.STRING
  },
  result: {
    type: DataTypes.STRING
  },
  notes: {
    type: DataTypes.TEXT
  },
  nextHearingDate: {
    type: DataTypes.DATE,
    field: 'next_hearing_date'
  },
  attended: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  tableName: 'hearings',
  timestamps: true,
  underscored: true
});

const CaseFile = sequelize.define('CaseFile', {
  caseId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: Case, key: 'id' },
    field: 'case_id'
  },
  fileName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'file_name'
  },
  filePath: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'file_path'
  },
  fileSize: {
    type: DataTypes.BIGINT,
    field: 'file_size'
  },
  mimeType: {
    type: DataTypes.STRING,
    field: 'mime_type'
  },
  fileType: {
    type: DataTypes.STRING,
    field: 'file_type'
  },
  description: {
    type: DataTypes.TEXT
  },
  uploadedBy: {
    type: DataTypes.INTEGER,
    references: { model: User, key: 'id' },
    field: 'uploaded_by'
  },
  metadata: {
    type: DataTypes.JSONB
  }
}, {
  tableName: 'case_files',
  timestamps: true,
  underscored: true
});

const ChatThread = sequelize.define('ChatThread', {
  caseId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: Case, key: 'id' },
    field: 'case_id'
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  context: {
    type: DataTypes.TEXT
  }
}, {
  tableName: 'chat_threads',
  timestamps: true,
  underscored: true
});

const ChatMessage = sequelize.define('ChatMessage', {
  threadId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: ChatThread, key: 'id' },
    field: 'thread_id'
  },
  role: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: { isIn: [['user', 'assistant']] }
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  metadata: {
    type: DataTypes.JSONB
  }
}, {
  tableName: 'chat_messages',
  updatedAt: false
});

const Task = sequelize.define('Task', {
  caseId: {
    type: DataTypes.INTEGER,
    references: { model: Case, key: 'id' },
    field: 'case_id'
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: User, key: 'id' },
    field: 'user_id'
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT
  },
  dueDate: {
    type: DataTypes.DATE,
    field: 'due_date'
  },
  priority: {
    type: DataTypes.STRING,
    defaultValue: 'medium',
    validate: { isIn: [['low', 'medium', 'high', 'critical']] }
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'pending',
    validate: { isIn: [['pending', 'in_progress', 'completed', 'cancelled']] }
  },
  category: {
    type: DataTypes.STRING
  },
  estimatedHours: {
    type: DataTypes.INTEGER,
    field: 'estimated_hours'
  },
  actualHours: {
    type: DataTypes.INTEGER,
    field: 'actual_hours'
  },
  completedAt: {
    type: DataTypes.DATE,
    field: 'completed_at'
  }
}, {
  tableName: 'tasks',
  timestamps: true,
  underscored: true
});

const Alert = sequelize.define('Alert', {
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: User, key: 'id' },
    field: 'user_id'
  },
  caseId: {
    type: DataTypes.INTEGER,
    references: { model: Case, key: 'id' },
    field: 'case_id'
  },
  clientId: {
    type: DataTypes.INTEGER,
    references: { model: Client, key: 'id' },
    field: 'client_id'
  },
  alertType: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'alert_type'
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  priority: {
    type: DataTypes.STRING,
    defaultValue: 'medium',
    validate: { isIn: [['low', 'medium', 'high', 'critical']] }
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'unread',
    validate: { isIn: [['unread', 'read', 'archived']] }
  },
  readAt: {
    type: DataTypes.DATE,
    field: 'read_at'
  },
  actionUrl: {
    type: DataTypes.STRING,
    field: 'action_url'
  },
  metadata: {
    type: DataTypes.JSONB
  }
}, {
  tableName: 'alerts',
  timestamps: true,
  underscored: true
});

// Define associations
User.hasMany(Client, { foreignKey: 'userId', as: 'clients' });
Client.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Case, { foreignKey: 'userId', as: 'cases' });
Case.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Client.hasMany(Case, { foreignKey: 'clientId', as: 'cases' });
Case.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

Case.hasMany(Hearing, { foreignKey: 'caseId', as: 'hearings' });
Hearing.belongsTo(Case, { foreignKey: 'caseId', as: 'case' });

Case.hasMany(CaseFile, { foreignKey: 'caseId', as: 'files' });
CaseFile.belongsTo(Case, { foreignKey: 'caseId', as: 'case' });

Case.hasMany(ChatThread, { foreignKey: 'caseId', as: 'chatThreads' });
ChatThread.belongsTo(Case, { foreignKey: 'caseId', as: 'case' });

ChatThread.hasMany(ChatMessage, { foreignKey: 'threadId', as: 'messages' });
ChatMessage.belongsTo(ChatThread, { foreignKey: 'threadId', as: 'thread' });

Case.hasMany(Task, { foreignKey: 'caseId', as: 'tasks' });
Task.belongsTo(Case, { foreignKey: 'caseId', as: 'case' });

User.hasMany(Task, { foreignKey: 'userId', as: 'tasks' });
Task.belongsTo(User, { foreignKey: 'userId', as: 'user' });

User.hasMany(Alert, { foreignKey: 'userId', as: 'alerts' });
Alert.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Case.hasMany(Alert, { foreignKey: 'caseId', as: 'alerts' });
Alert.belongsTo(Case, { foreignKey: 'caseId', as: 'case' });

Client.hasMany(Alert, { foreignKey: 'clientId', as: 'alerts' });
Alert.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

// Export models and sequelize instance
module.exports = {
  sequelize,
  User,
  Client,
  Case,
  Hearing,
  CaseFile,
  ChatThread,
  ChatMessage,
  Task,
  Alert
};