import { actions, authenticated, failure } from '@/utils/endpoint'
import Content from './model'
import { byId, save, article, list } from './_content'
import Page from '@/app/api/pages/model'

export const POST = actions({
  publish: authenticated(
    byId(({ id, ownerId }) =>
      Content.findOneAndUpdate(
        { _id: id, ownerId },
        [{ $set: { published: '$draft', publishedAt: '$$NOW' } }],
        { new: true }
      )
    )
  ),

  unpublish: authenticated(
    byId(({ id, ownerId }) =>
      Content.findOneAndUpdate(
        { _id: id, ownerId },
        { $unset: { published: 1, publishedAt: 1 } },
        { new: true }
      )
    )
  ),

  detail: authenticated(byId(({ id, ownerId }) => Content.findOne({ _id: id, ownerId }))),

  update: authenticated(byId(save)),

  delete: authenticated(
    byId(async ({ id, ownerId }) => {
      if (
        await Page.exists({ ownerId, $or: [{ 'blocks.contentId': id }, { 'draftBlocks.contentId': id }] })
      ) {
        return failure('内容仍被页面引用', 409)
      }
      return Content.findOneAndDelete({ _id: id, ownerId })
    })
  ),

  create: authenticated(article((body) => save({ ...body, id: undefined }))),

  list: authenticated(list(false))
})
