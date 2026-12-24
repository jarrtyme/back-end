import { success, failure } from '@/utils/endpoint'
import Page from '@/app/api/pages/model'
import { validPageId } from '@/utils/pageId'

export async function loadPage(ctx) {
  const { id, revision } = ctx.data
  if (!validPageId(id)) return failure('页面 ID 无效', 400)
  const page = await Page.findOne({ _id: id, ownerId: ctx.user._id }).select('+draftBlocks').lean()
  if (!page) return failure('页面不存在', 404)
  if (['saveDraft', 'publish', 'unpublish'].includes(ctx.action)) {
    if (!Number.isSafeInteger(revision)) return failure('需要提供 revision', 400)
    if (revision !== page.revision) return failure('页面已变更，请重新加载', 409)
  }
  ctx.page = page
}

export async function saveRevision({ _id, ownerId, revision }, change) {
  try {
    const updated = await Page.findOneAndUpdate(
      { _id, ownerId, revision },
      { ...change, $inc: { revision: 1 } },
      { new: true, runValidators: true }
    ).select('+draftBlocks').lean()
    if (!updated) return failure('页面已变更，请重新加载', 409)
    return success({
      revision: updated.revision,
      blocks: updated.draftBlocks ?? updated.blocks,
      isPublished: updated.isPublished
    })
  } catch (error) {
    if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) {
      return failure(error.message, 400)
    }
    throw error
  }
}
