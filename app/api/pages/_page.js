import { failure } from '@/utils/endpoint'
import { validPageId } from '@/utils/pageId'

export const validate = (ctx) => {
  const { ids } = ctx.data
  if (ids !== undefined && (!Array.isArray(ids) || !ids.every(validPageId))) return failure('页面 ID 无效', 400)
  for (const key of ['isPublished', 'isActive']) {
    if (ctx.data[key] !== undefined && typeof ctx.data[key] !== 'boolean') {
      return failure(key + ' 必须是布尔值', 400)
    }
  }
}
