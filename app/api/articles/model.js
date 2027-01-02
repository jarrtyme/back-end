const mongoose = require('mongoose')

const article = new mongoose.Schema({
  diaryDate: String,
  title: { type: String, required: true, trim: true, maxlength: 120 },
  summary: { type: String, default: '', maxlength: 500 },
  markdown: { type: String, maxlength: 80000 },
  html: { type: String, maxlength: 80000 }
}, { _id: false })

const schema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  draft: { type: article, required: true },
  published: article,
  publishedAt: Date
}, { timestamps: true })

schema.index({ ownerId: 1, publishedAt: -1 })
module.exports = mongoose.models.Content || mongoose.model('Content', schema)
