import { pagination, escapeRegex } from '@/utils/listQuery'
import { actions, authenticated, success, failure } from '@/utils/endpoint'
import { validateBlocks, renderPages, blockSchema } from './layoutService'
import { loadPage, saveRevision } from './_layout'
import Page from './model'
import { hasContent, kinds } from './inlineBlock'
import { validPageId } from '@/utils/pageId'
import PageService from './service'
import { validate } from './_page'
import { DISPLAY_TYPE_VALUES } from '@/config/displayType'

export const POST = actions({
  draft: authenticated(loadPage, ({ page }) => {
    const { _id, name, description, order, ownerId, revision, isActive, isPublished } = page
    return success({
      revision,
      blocks: page.draftBlocks ?? page.blocks ?? [],
      hasDraft: !!page.draftBlocks,
      page: { _id, name, description, order, ownerId, isActive, isPublished }
    })
  }),

  saveDraft: authenticated(loadPage, async ({ page, data, user }) => {
    const error = await validateBlocks(data.blocks, user._id, data.id)
    if (error) return failure(error, 400)
    return saveRevision(page, { $set: { draftBlocks: data.blocks } })
  }),

  preview: authenticated(loadPage, async ({ page }) => {
    page.blocks = page.draftBlocks ?? page.blocks ?? []
    page.componentIds = page.blocks.map((b) => b.componentId).filter(Boolean)
    delete page.draftBlocks
    await Page.populate(page, {
      path: 'componentIds',
      match: { ownerId: page.ownerId, isActive: true },
      options: { lean: true }
    })
    await renderPages([page])
    return success(page)
  }),

  publish: authenticated(loadPage, async ({ page, user }) => {
    if (!page.draftBlocks) return failure('没有待发布的草稿', 409)
    const blocks = JSON.parse(JSON.stringify(page.draftBlocks))
    const error = await validateBlocks(blocks, user._id, page._id)
    if (error) return failure(error, 409)
    if (blocks.some((b) => b.enabled && b.inline && !hasContent(b.inline))) {
      return failure('请补全或隐藏空组件后再发布', 400)
    }
    const componentIds = blocks.map((b) => b.componentId).filter(Boolean)
    return saveRevision(page, {
      $set: { blocks, componentIds, isPublished: true },
      $unset: { draftBlocks: 1 }
    })
  }),

  unpublish: authenticated(loadPage, ({ page }) => {
    return saveRevision(page, { $set: { isPublished: false } })
  }),

  detail: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!validPageId(id)) {
        return failure('ID is required', 400)
      }

      const page = await PageService.findById(id, ctx.user._id)
      if (!page) {
        return failure('Page not found', 404)
      }

      return success(page, 'Page retrieved successfully')
    } catch (error) {
      console.error('Error finding page by ID:', error)
      return failure('Error finding page by ID', 500)
    }
  }),

  update: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data
      const updateFields = {}
      for (const key of ['name', 'description', 'order', 'isActive']) {
        if (ctx.data[key] !== undefined) updateFields[key] = ctx.data[key]
      }
      if (!validPageId(id)) {
        return failure('ID is required', 400)
      }

      if (ctx.data.componentIds !== undefined || ctx.data.isPublished !== undefined) {
        return failure('请使用草稿、发布或下线接口', 400)
      }

      // 处理 name
      if (updateFields.name) {
        updateFields.name = updateFields.name.trim()
      }

      // 处理 description
      if (updateFields.description !== undefined) {
        updateFields.description = updateFields.description.trim()
      }

      // 处理 order
      if (updateFields.order !== undefined) {
        updateFields.order = parseInt(updateFields.order, 10) || 0
      }

      // 处理 isActive
      if (updateFields.isActive !== undefined) {
        updateFields.isActive = Boolean(updateFields.isActive)
      }

      const { revision } = ctx.data
      if (revision !== undefined && (!Number.isSafeInteger(revision) || revision < 0)) {
        return failure('页面版本无效', 400)
      }
      const updatedPage = await PageService.update(id, updateFields, ctx.user._id, revision)
      if (!updatedPage) {
        if (revision !== undefined) return failure('页面已变更，请重新加载', 409)
        return failure('Page not found', 404)
      }

      return success(updatedPage, 'Page updated successfully')
    } catch (error) {
      if (error.code === 11000) return failure('页面名称已存在', 409)
      console.error('Error updating page:', error)
      return failure('Failed to update page', 500)
    }
  }),

  delete: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data

      // 单个删除模式
      if (!validPageId(id)) {
        return failure('ID is required', 400)
      }

      const deletedPage = await PageService.remove(id, ctx.user._id)
      if (!deletedPage) {
        return failure('Page not found', 404)
      }

      return success(deletedPage, 'Page deleted successfully')
    } catch (error) {
      console.error('Error deleting page:', error)
      return failure('Failed to delete page', 500)
    }
  }),

  create: authenticated(validate, async (ctx) => {
    try {
      const { name, description = '', order = 0, isActive = true, isPublished = false } = ctx.data

      if (!name || !name.trim()) {
        return failure('Page name is required', 400)
      }

      if (ctx.data.componentIds !== undefined) return failure('请通过页面编辑器保存布局', 400)

      const pageData = {
        ownerId: ctx.user._id,
        name: name.trim(),
        description: description.trim(),
        order: parseInt(order, 10) || 0,
        isActive: Boolean(isActive),
        isPublished: Boolean(isPublished)
      }

      const page = await PageService.create(pageData)

      return success(page, 'Page created successfully')
    } catch (error) {
      if (error.code === 11000) return failure('页面名称已存在', 409)
      console.error('Error creating page:', error)
      return failure('Failed to create page: ' + error.message, 500)
    }
  }),

  list: authenticated(validate, async (ctx) => {
    try {
      const { page = 1, limit = 10, isActive, isPublished, name } = ctx.data

      // 限制分页参数，防止查询过大
      const { pageNum, limitNum } = pagination(page, limit)

      // 构建查询条件
      const searchQuery = { ownerId: ctx.user._id }
      if (isActive !== undefined) {
        searchQuery.isActive = isActive
      }
      if (isPublished !== undefined) {
        searchQuery.isPublished = isPublished
      }
      if (name && name.trim()) {
        // 名称模糊查询
        searchQuery.name = {
          $regex: escapeRegex(name.trim()),
          $options: 'i'
        }
      }

      // 使用 Promise.all 并行执行查询和计数，提高性能
      const [pages, total] = await Promise.all([
        ctx.data.summary === true
          ? PageService.summaries(searchQuery, pageNum, limitNum)
          : PageService.find(searchQuery, pageNum, limitNum),
        PageService.count(searchQuery)
      ])

      return success(
        {
          list: pages,
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        },
        'Pages retrieved successfully'
      )
    } catch (error) {
      console.error('Error finding pages:', error)
      return failure('Error finding pages', 500)
    }
  }),

  batchDelete: authenticated(validate, async (ctx) => {
    try {
      const { ids } = ctx.data

      // 批量删除模式
      if (ids && Array.isArray(ids) && ids.length > 0) {
        const result = await PageService.batchRemove(ids, ctx.user._id)

        const statusCode = result.failCount === 0 ? 200 : 207 // 207 = Multi-Status
        return success(
          {
            success: result.success,
            failed: result.failed,
            total: result.total,
            successCount: result.successCount,
            failCount: result.failCount
          },
          `批量删除完成：成功 ${result.successCount} 个，失败 ${result.failCount} 个`,
          statusCode
        )
      }

      return failure('请提供待删除的 ID 列表', 400)
    } catch (error) {
      console.error('Error deleting page:', error)
      return failure('Failed to delete page', 500)
    }
  }),

  schema: authenticated((ctx) => {
    const fields = {}
    blockSchema.eachPath((key, path) => {
      if (!/^(props|style)\./.test(key)) return
      const { min, max, enum: choices, match } = path.options
      fields[key] = { type: path.instance.toLowerCase(), min, max, choices, pattern: match?.source }
    })
    return success({ inlineTypes: kinds, displayTypes: DISPLAY_TYPE_VALUES, fields, maxBlocks: 100 })
  })
})
