const mongoose = require('mongoose')

// 每个账号独立保存站点偏好。
const SettingsSchema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  // 基本设置
  basic: {
    siteName: {
      type: String,
      default: '我的站点',
      trim: true
    }, // 网站名称
    siteDescription: {
      type: String,
      default: '',
      trim: true
    }, // 网站描述
    logo: {
      type: String,
      default: '',
      trim: true
    } // 网站Logo URL
  },
  // 安全设置
  security: {
    allowRegister: {
      type: Boolean,
      default: true
    }, // 允许注册
    requireEmailVerify: {
      type: Boolean,
      default: false
    }, // 需要邮箱验证
    minPasswordLength: {
      type: Number,
      default: 6,
      min: 6,
      max: 20
    }, // 密码最小长度
    sessionTimeout: {
      type: Number,
      default: 30,
      min: 5,
      max: 1440
    } // 会话超时时间（分钟）
  },
  // 通知设置
  notification: {
    emailNotification: {
      type: Boolean,
      default: true
    }, // 邮件通知
    smsNotification: {
      type: Boolean,
      default: false
    }, // 短信通知
    systemNotification: {
      type: Boolean,
      default: true
    } // 系统通知
  },
  createdAt: {
    type: Date,
    default: Date.now
  }, // 创建时间
  updatedAt: {
    type: Date,
    default: Date.now
  } // 更新时间
})

/**
 * 更新前中间件：自动更新修改时间
 */
SettingsSchema.pre('save', function (next) {
  this.updatedAt = new Date()
  next()
})

SettingsSchema.pre('findOneAndUpdate', function (next) {
  this.set({ updatedAt: new Date() })
  next()
})

// 创建 Mongoose 模型实例
SettingsSchema.index({ ownerId: 1 }, { unique: true, partialFilterExpression: { ownerId: { $type: 'objectId' } } })
const SettingsModel = mongoose.models.Settings || mongoose.model('Settings', SettingsSchema)

// 导出模型供其他模块使用
module.exports = SettingsModel
