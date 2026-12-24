const mongoose = require('mongoose')

const blockSchema = new mongoose.Schema({
  componentId: mongoose.Schema.Types.ObjectId,
  inline: require('./inlineBlock').schema,
  contentId: mongoose.Schema.Types.ObjectId,
  enabled: { type: Boolean, default: true },
  props: {
    autoplay: Boolean,
    interval: { type: Number, min: 500, max: 60000 },
    columns: { type: Number, min: 1, max: 12 },
    widthMode: { type: String, enum: ['wide', 'narrow'] }
  },
  style: {
    paddingX: { type: Number, min: 0, max: 160 },
    paddingY: { type: Number, min: 0, max: 320 },
    marginTop: { type: Number, min: 0, max: 500 },
    height: { type: Number, min: 0, max: 4000 },
    borderRadius: { type: Number, min: 0, max: 500 },
    backgroundColor: { type: String, match: /^#[0-9a-f]{6}$/i }
  }
}, { strict: 'throw' })

module.exports = blockSchema
