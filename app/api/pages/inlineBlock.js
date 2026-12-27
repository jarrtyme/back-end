const mongoose = require('mongoose')
const { DISPLAY_TYPE_VALUES } = require('../../../config/displayType')

const kinds = ['jump', 'benefits', 'explore', 'quote', 'split', 'mosaic', 'image', 'text', 'headline', 'metrics', 'spotlight', ...DISPLAY_TYPE_VALUES]
const textOnly = ['jump', 'benefits', 'explore', 'quote', 'headline', 'metrics', 'text', 'markdown', 'header', 'footer']
const single = ['split', 'image', 'spotlight', 'video']

const cardFields = {
  file: 500, category: 40, title: 100, subtitle: 100, badge: 50,
  colors: 120, description: 350, price: 100, detail: 1000, buy: 1000
}
const cardSchema = new mongoose.Schema(Object.fromEntries(
  Object.entries(cardFields).map(([key, maxlength]) => [key, { type: String, maxlength }])
), { _id: false, strict: 'throw' })

const schema = new mongoose.Schema({
  kind: { type: String, required: true, enum: kinds },
  imagePosition: { type: String, enum: ['left', 'right'] },
  text: { type: String, default: '', maxlength: 12000 },
  html: { type: String, maxlength: 80000 },
  imageLinks: {
    type: [new mongoose.Schema({
      file: { type: String, required: true, maxlength: 500 },
      link: { type: String, required: true, maxlength: 2048 }
    }, { _id: false, strict: 'throw' })],
    default: undefined
  },
  cards: { type: [cardSchema], default: undefined },
  files: { type: [String], default: [] }
}, { _id: false, strict: 'throw' })

function validateInline(value, ownerId) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(k => !['kind', 'text', 'html', 'files', 'cards', 'imageLinks', 'imagePosition'].includes(k))) return '组件内容格式无效'
  const { kind, text = '', files = [] } = value
  if (!kinds.includes(kind) || typeof text !== 'string' || text.length > 12000) return '组件类型或文字无效'
  if (value.html !== undefined && (typeof value.html !== 'string' || value.html.length > 80000)) return '组件富文本过长或格式无效'
  if (value.imagePosition !== undefined &&
      (kind !== 'split' || !['left', 'right'].includes(value.imagePosition))) return '图片位置无效'
  const max = textOnly.includes(kind) ? 0 : single.includes(kind) ? 1 : 30
  if (!Array.isArray(files) || files.length > max || new Set(files).size !== files.length) return '素材数量无效或存在重复'
  if (value.imageLinks !== undefined) {
    if (max <= 1 || !Array.isArray(value.imageLinks) || value.imageLinks.length > files.length) return '图片链接配置无效'
    const seen = new Set()
    for (const item of value.imageLinks) {
      if (!item || !files.includes(item.file) || typeof item.file !== 'string' ||
          !item.file.startsWith('/uploads/images/') || seen.has(item.file) ||
          Object.keys(item).some(key => !['file', 'link'].includes(key)) ||
          typeof item.link !== 'string' || !item.link) return '图片链接配置无效'
      seen.add(item.file)
    }
  }
  if (value.cards !== undefined) {
    if (kind !== 'scroll-snap' || !Array.isArray(value.cards) || value.cards.length > files.length) return '卡片配置无效'
    const seen = new Set()
    for (const card of value.cards) {
      if (!card || !files.includes(card.file) || seen.has(card.file)) return '卡片素材无效'
      seen.add(card.file)
      for (const [key, field] of Object.entries(card)) {
        if (!Object.hasOwn(cardFields, key) || typeof field !== 'string' || field.length > cardFields[key]) return '卡片字段无效或过长'
        if (['detail', 'buy'].includes(key) && field && !/^(https?:\/\/|\/(?!\/))/i.test(field)) return '请填写网页链接或站内路径'
      }
    }
  }
  for (const file of files) {
    if (typeof file !== 'string' || file.length > 500 || /[\\\x00-\x1f]/.test(file)) return '素材路径无效'
    const [, root, category, owner, name, ...rest] = file.split('/')
    if (!file.startsWith('/') || root !== 'uploads' || owner !== String(ownerId) ||
        !name || name === '.' || name === '..' || rest.length ||
        !['images', 'videos'].includes(category) ||
        (kind === 'video' && category !== 'videos') || (['image', 'spotlight', 'split', 'mosaic'].includes(kind) && category !== 'images')) {
      return '请选择本人上传的匹配素材'
    }
  }
}

function hasContent({ kind, text, files }) {
  return textOnly.includes(kind) ? !!text?.trim() : !!files?.length
}

module.exports = { schema, kinds, validateInline, hasContent }
