import { actions, endpoint, failure } from '@/utils/endpoint'
import Content from '@/app/api/articles/model'
import { validId } from '@/app/api/pages/layoutService'
import { byId, list } from '@/app/api/articles/_content'

export const POST = actions({
  detail: endpoint(
    byId(async ({ id, ownerId }) => {
      if (ownerId !== undefined && !validId(ownerId)) return failure('用户 ID 无效', 400)
      const filter = { _id: id, publishedAt: { $ne: null } }
      if (ownerId) filter.ownerId = ownerId
      const row = await Content.findOne(filter).select('published publishedAt').lean()
      return row && { _id: row._id, ...row.published, publishedAt: row.publishedAt }
    })
  ),

  list: endpoint(list(true))
})
