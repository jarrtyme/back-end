const mongoose = require('mongoose')
const { DISPLAY_TYPE_VALUES } = require('../../../config/displayType')

const kinds = ['image', 'text', 'headline', 'metrics', 'spotlight', ...DISPLAY_TYPE_VALUES]
const textOnly = ['headline', 'metrics', 'text', 'markdown', 'header', 'footer']
const single = ['image', 'spotlight', 'video']

const schema = new mongoose.Schema({
  kind: { type: String, required: true, enum: kinds },
  text: { type: String, default: '', maxlength: 12000 },
  files: { type: [String], default: [] }
}, { _id: false, strict: 'throw' })

function validateInline(value, ownerId) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(k => !['kind', 'text', 'files'].includes(k))) return '组件内容格式无效'
  const { kind, text = '', files = [] } = value
  if (!kinds.includes(kind) || typeof text !== 'string' || text.length > 12000) return '组件类型或文字无效'
  const max = textOnly.includes(kind) ? 0 : single.includes(kind) ? 1 : 30
  if (!Array.isArray(files) || files.length > max || new Set(files).size !== files.length) return '素材数量无效或存在重复'
  for (const file of files) {
    if (typeof file !== 'string' || file.length > 500 || /[\\\x00-\x1f]/.test(file)) return '素材路径无效'
    const [, root, category, owner, name, ...rest] = file.split('/')
    if (!file.startsWith('/') || root !== 'uploads' || owner !== String(ownerId) ||
        !name || name === '.' || name === '..' || rest.length ||
        !['images', 'videos'].includes(category) ||
        (kind === 'video' && category !== 'videos') || (['image', 'spotlight'].includes(kind) && category !== 'images')) {
      return '请选择本人上传的匹配素材'
    }
  }
}

function hasContent({ kind, text, files }) {
  return textOnly.includes(kind) ? !!text?.trim() : !!files?.length
}

module.exports = { schema, kinds, validateInline, hasContent }
