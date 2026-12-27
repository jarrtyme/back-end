const mongoose = require('mongoose')
const Component = require('../components/model')
const Content = require('../articles/model')

const { validateInline, hasContent } = require('./inlineBlock')
const blockSchema = require('./blockSchema')

const validId = value => typeof value === 'string' && mongoose.isObjectIdOrHexString(value)
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value)

const { validPageId } = require('../../../utils/pageId')

function externalLink(value) {
  if (!/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password
  } catch {
    return false
  }
}

async function activeTargets(ownerId, ids) {
  if (!ids.size) return new Set()
  const pages = await require('./model').find({
    ownerId, _id: { $in: [...ids] }, isActive: true, isPublished: true
  }).select('_id').lean()
  return new Set(pages.map(page => page._id))
}

async function validateBlocks(blocks, ownerId, pageId) {
  const targets = new Set()
  if (!Array.isArray(blocks) || blocks.length > 100) return 'blocks 必须是最多 100 项的数组'
  for (const block of blocks) {
    if (!isRecord(block) || (block.inline === undefined ? !validId(block.componentId) : block.componentId !== undefined || block.contentId !== undefined) ||
        (block.contentId != null && !validId(block.contentId)) ||
        (block._id !== undefined && !validId(block._id)) ||
        (block.enabled !== undefined && typeof block.enabled !== 'boolean')) return '无效的组件实例'
    if (block.inline !== undefined) {
      const error = validateInline(block.inline, ownerId)
      if (error) return error
    }
    const links = block.inline?.imageLinks?.map(item => item.link) || []
    if (block.destination !== undefined) links.push(block.destination)
    for (const target of links) {
      if (typeof target !== 'string' || target.length > 2048) return '跳转地址无效'
      if (validPageId(target)) {
        if (target === pageId) return '请选择其他页面'
        targets.add(target)
      } else if (!externalLink(target)) return '请输入完整的 HTTP 或 HTTPS 地址'
    }
    for (const key of ['props', 'style']) {
      if (block[key] === undefined) continue
      if (!isRecord(block[key])) return '配置必须是对象'
      for (const [name, value] of Object.entries(block[key])) {
        if (['buttonX', 'buttonY'].includes(name) && (value < 0 || value > 100)) return '按钮位置须在 0 到 100 之间'
        if (name === 'buttonText' && (typeof value !== 'string' || value.length > 24)) return '按钮文字过长'
        if (name === 'buttonTheme' && !['blue', 'light', 'dark'].includes(value)) return '按钮颜色无效'
        const type = blockSchema.path(key + '.' + name)?.instance
        if (!type || typeof value !== type.toLowerCase() ||
            (type === 'Number' && !Number.isInteger(value))) return '配置字段或类型无效'
      }
    }
    if (Object.keys(block).some(key => !['_id', 'destination', 'inline', 'componentId', 'contentId', 'enabled', 'props', 'style'].includes(key))) {
      return '未知组件实例字段'
    }
  }
  if ((await activeTargets(ownerId, targets)).size !== targets.size) return '跳转页面须为本人已发布且启用的页面'
  const ids = blocks.map(b => b._id).filter(Boolean).map(id => id.toLowerCase())
  if (new Set(ids).size !== ids.length) return '组件实例 ID 重复'
  const components = new Set(blocks.filter(b => b.componentId).map(b => b.componentId.toLowerCase()))
  const contents = new Set(blocks.filter(b => b.contentId).map(b => b.contentId.toLowerCase()))
  const [componentCount, contentCount] = await Promise.all([
    Component.countDocuments({ ownerId, _id: { $in: [...components] } }),
    Content.countDocuments({ ownerId, _id: { $in: [...contents] } })
  ])
  if (componentCount !== components.size || contentCount !== contents.size) return '引用的组件或内容不存在'
}

// 按实例顺序组装，重复使用同一个组件时不修改共享对象。
async function renderPages(pages) {
  // 列表按单一 ownerId 查询，详情最多一页。
  const ids = pages.flatMap(page => (page.blocks || []).map(b => b.contentId).filter(Boolean))
  const articles = ids.length ? await Content.find({
    ownerId: pages[0]?.ownerId ?? null, _id: { $in: ids }, publishedAt: { $ne: null }
  }).select('published publishedAt').lean() : []
  const content = new Map(articles.map(a => [String(a._id), { _id: a._id, ...a.published, publishedAt: a.publishedAt }]))
  const targets = new Set(pages.flatMap(page => (page.blocks || []).flatMap(b => [b.destination, ...(b.inline?.imageLinks || []).map(item => item.link)])).filter(validPageId))
  const allowed = await activeTargets(pages[0]?.ownerId, targets)
  for (const page of pages) {
    const components = new Map(page.componentIds.map(c => [String(c._id), c]))
    page.componentIds = (page.blocks || []).flatMap((block, order) => {
      if (!block.enabled) return []
      const destination = allowed.has(block.destination) || externalLink(block.destination) ? block.destination : undefined
      if (block.inline) {
        if (!hasContent(block.inline)) return []
        const inline = { ...block.inline }
        if (inline.imageLinks) {
          inline.imageLinks = inline.imageLinks.filter(item => allowed.has(item.link) || externalLink(item.link))
        }
        return [{ _id: block._id, instanceId: block._id, destination, displayType: block.inline.kind,
          inline, isActive: true, order, props: block.props || {}, style: block.style || {} }]
      }
      const component = components.get(String(block.componentId))
      const article = content.get(String(block.contentId))
      if (!component || (block.contentId && !article)) return []
      return [{ ...component, order, widthMode: block.props?.widthMode || component.widthMode, instanceId: block._id, destination, props: block.props || {},
        style: block.style || {}, content: article }]
    })
    delete page.blocks
  }
  return pages
}

module.exports = { blockSchema, validId, validateBlocks, renderPages }
