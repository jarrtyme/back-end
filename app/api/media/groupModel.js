const mongoose = require('mongoose')

const schema = new mongoose.Schema({
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  name: { type: String, required: true, maxlength: 60 },
  nameKey: { type: String, required: true }
}, { timestamps: true })
schema.index({ ownerId: 1, nameKey: 1 }, { unique: true })

module.exports = mongoose.models.MediaGroup || mongoose.model('MediaGroup', schema)
