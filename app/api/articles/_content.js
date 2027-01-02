import { success, failure } from '@/utils/endpoint'
import Content from './model'
import { validId } from '@/app/api/pages/layoutService'

export function article(handler) {
  return async (ctx) => {
    try {
      const result = await handler({ ...ctx.data, ownerId: ctx.user?._id ?? ctx.data.ownerId })
      if (result instanceof Response) return result
      if (!result) return failure('内容不存在', 404)
      return success(result)
    } catch (error) {
      if (error.name === 'ValidationError') return failure(error.message, 400)
      throw error
    }
  }
}

export function list(publicOnly) {
  return article(async ({ page = 1, limit = 10, title = '', ownerId, diary = false, includeAll = false, diaryDate }) => {
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
        !Number.isInteger(limit) || limit < 1 || limit > 100 || typeof title !== 'string' || title.length > 120) {
      return failure('分页或标题参数无效', 400)
    }
    if (publicOnly && !validId(ownerId)) return failure('用户 ID 无效', 400)
    const filter = publicOnly ? { ownerId, publishedAt: { $ne: null } } : { ownerId }
    const field = publicOnly ? 'published' : 'draft'
    if (!publicOnly) {
      if (typeof includeAll !== 'boolean' || typeof diary !== 'boolean' || (diaryDate !== undefined && (!diary || !validDate(diaryDate)))) {
        return failure('日记筛选条件无效', 400)
      }
      if (!includeAll || diaryDate) filter['draft.diaryDate'] = diaryDate ?? { $exists: diary }
    }
    if (title) filter[field + '.title'] = new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    const [rows, total] = await Promise.all([
      Content.find(filter).select(field + '.title ' + field + '.summary ' + field + '.diaryDate publishedAt')
        .sort({ [publicOnly ? 'publishedAt' : diary ? 'draft.diaryDate' : 'updatedAt']: -1, _id: -1 })
        .skip((page - 1) * limit).limit(limit).lean(),
      Content.countDocuments(filter)
    ])
    return { list: rows.map(row => ({ _id: row._id, ...row[field], publishedAt: row.publishedAt })),
      total, page, limit, totalPages: Math.ceil(total / limit) }
  })
}

export function byId(handler) {
  return article((body) => validId(body.id) ? handler(body) : failure('内容 ID 无效', 400))
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function save({ id, ownerId, title, summary = '', markdown, html, diaryDate }) {
  if (diaryDate !== undefined && !validDate(diaryDate)) return failure('日记日期无效', 400)
  if (![title, summary, html ?? markdown].every(v => typeof v === 'string') || !(html ?? markdown).trim()) {
    return failure('请提供标题和正文', 400)
  }
  const draft = { title, summary, ...(html == null ? { markdown } : { html }) }
  if (diaryDate !== undefined) draft.diaryDate = diaryDate
  return id ? Content.findOneAndUpdate(
    { _id: id, ownerId, 'draft.diaryDate': { $exists: diaryDate !== undefined } },
    { $set: { draft } }, { new: true, runValidators: true }
  )
    : Content.create({ ownerId, draft })
}
