const mongoose = require('mongoose')
const { pattern } = require('../../../utils/pageId')

const menuItem = new mongoose.Schema({
  pageId: { type: String, match: pattern, required: true },
  label: { type: String, trim: true, maxlength: 32, required: true }
}, { _id: false })

const schema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  name: { type: String, trim: true, required: true, maxlength: 60 },
  domain: { type: String, lowercase: true, trim: true, unique: true, sparse: true },
  showDesktopNav: { type: Boolean, default: true },
  showMobileNav: { type: Boolean, default: true },
  mobileNavHeight: { type: Number, min: 44, max: 64, default: 44 },
  items: [menuItem]
}, { timestamps: true, optimisticConcurrency: true })

// 一个页面只属于一个站点，首项作为站点首页。
schema.index({ 'items.pageId': 1 }, { unique: true })
module.exports = process.env.NODE_ENV === 'development'
  ? mongoose.model('Site', schema, undefined, { overwriteModels: true })
  : mongoose.models.Site || mongoose.model('Site', schema)
