import { isValidDisplayType } from '@/config/displayType'
import { isValidMediaType } from '@/config/mediaType'
import { actions, authenticated, success, failure } from '@/utils/endpoint'
import PageComponentService from './service'
import { validId } from '@/app/api/pages/layoutService'
import { validate } from './_pageComponent'

export const POST = actions({
  detail: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!validId(id)) {
        return failure('ID is required', 400)
      }

      const component = await PageComponentService.findById(id, ctx.user._id)
      if (!component) {
        return failure('Page component not found', 404)
      }

      return success(component, 'Page component retrieved successfully')
    } catch (error) {
      console.error('Error finding page component by ID:', error)
      return failure('Error finding page component by ID', 500)
    }
  }),

  update: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data
      const updateFields = {}
      for (const key of ['name', 'displayType', 'items', 'order', 'isActive', 'link', 'widthMode']) {
        if (ctx.data[key] !== undefined) updateFields[key] = ctx.data[key]
      }
      if (!validId(id)) {
        return failure('ID is required', 400)
      }

      // 验证 displayType（如果提供）
      if (updateFields.displayType) {
        if (!isValidDisplayType(updateFields.displayType)) {
          return failure('Invalid display type', 400)
        }
      }

      // 验证 items（如果提供）
      if (updateFields.items) {
        if (!Array.isArray(updateFields.items)) {
          return failure('Items must be an array', 400)
        }

        for (const item of updateFields.items) {
          if (!item.media || !item.media.url || !item.media.type) {
            return failure('Each item must have media with url and type', 400)
          }
          if (!isValidMediaType(item.media.type)) {
            return failure('Media type must be "image" or "video"', 400)
          }
          if (!Array.isArray(item.descriptions)) {
            return failure('Descriptions must be an array', 400)
          }
        }

        // 格式化 items
        updateFields.items = updateFields.items.map((item) => ({
          media: {
            mediaId: item.media.mediaId || null,
            url: item.media.url,
            type: item.media.type,
            filename: item.media.filename || ''
          },
          descriptions: (item.descriptions || []).map((desc) => ({
            text: typeof desc === 'string' ? desc : desc.text || '',
            createdAt: desc.createdAt || new Date()
          })),
          link: item.link ? item.link.trim() : ''
        }))
      }

      // 处理 name
      if (updateFields.name) {
        updateFields.name = updateFields.name.trim()
      }

      // 处理 order
      if (updateFields.order !== undefined) {
        updateFields.order = parseInt(updateFields.order, 10) || 0
      }

      // 处理 isActive
      if (updateFields.isActive !== undefined) {
        updateFields.isActive = Boolean(updateFields.isActive)
      }

      // 处理 link
      if (updateFields.link !== undefined) {
        updateFields.link = typeof updateFields.link === 'string' ? updateFields.link.trim() : ''
      }

      // 处理 widthMode（仅当 displayType 为 scroll-snap 时）
      if (updateFields.widthMode !== undefined) {
        if (updateFields.displayType === 'scroll-snap' || updateFields.displayType === undefined) {
          // 验证 widthMode 值
          if (!['wide', 'narrow'].includes(updateFields.widthMode)) {
            return failure('widthMode must be "wide" or "narrow"', 400)
          }
          updateFields.widthMode = updateFields.widthMode.trim()
        } else {
          // 如果不是 scroll-snap 类型，移除 widthMode
          delete updateFields.widthMode
        }
      }

      const updatedComponent = await PageComponentService.update(id, updateFields, ctx.user._id)
      if (!updatedComponent) {
        return failure('Page component not found', 404)
      }

      return success(updatedComponent, 'Page component updated successfully')
    } catch (error) {
      console.error('Error updating page component:', error)
      // 如果是名称重复错误，返回400状态码
      if (error.message.includes('组件名称已存在') || error.message.includes('duplicate key')) {
        return failure(error.message || '组件名称已存在，请使用其他名称', 400)
      }
      return failure('Failed to update page component', 500)
    }
  }),

  delete: authenticated(validate, async (ctx) => {
    try {
      const { id } = ctx.data

      // 单个删除模式
      if (!validId(id)) {
        return failure('ID is required', 400)
      }

      const deletedComponent = await PageComponentService.remove(id, ctx.user._id)
      if (!deletedComponent) {
        return failure('Page component not found', 404)
      }

      return success(deletedComponent, 'Page component deleted successfully')
    } catch (error) {
      console.error('Error deleting page component:', error)
      return failure('Failed to delete page component', 500)
    }
  }),

  create: authenticated(validate, async (ctx) => {
    try {
      const { name, displayType, items = [], order = 0, isActive = true, link = '' } = ctx.data

      if (!name || !name.trim()) {
        return failure('Component name is required', 400)
      }

      if (!displayType) {
        return failure('Display type is required', 400)
      }

      if (!isValidDisplayType(displayType)) {
        return failure('Invalid display type', 400)
      }

      // 验证 items 格式
      if (!Array.isArray(items)) {
        return failure('Items must be an array', 400)
      }

      // 验证每个 item 的格式
      for (const item of items) {
        if (!item.media || !item.media.url || !item.media.type) {
          return failure('Each item must have media with url and type', 400)
        }
        if (!isValidMediaType(item.media.type)) {
          return failure('Media type must be "image" or "video"', 400)
        }
        if (!Array.isArray(item.descriptions)) {
          return failure('Descriptions must be an array', 400)
        }
      }

      const componentData = {
        ownerId: ctx.user._id,
        name: name.trim(),
        displayType,
        items: items.map((item) => ({
          media: {
            mediaId: item.media.mediaId || null,
            url: item.media.url,
            type: item.media.type,
            filename: item.media.filename || ''
          },
          descriptions: (item.descriptions || []).map((desc) => ({
            text: typeof desc === 'string' ? desc : desc.text || '',
            createdAt: desc.createdAt || new Date()
          })),
          link: item.link ? item.link.trim() : ''
        })),
        order: parseInt(order, 10) || 0,
        isActive: Boolean(isActive),
        link: typeof link === 'string' ? link.trim() : ''
      }

      // 如果是滚动快照类型，添加 widthMode
      if (displayType === 'scroll-snap' && ctx.data.widthMode) {
        componentData.widthMode = ctx.data.widthMode
      }

      const component = await PageComponentService.create(componentData)

      return success(component, 'Page component created successfully')
    } catch (error) {
      console.error('Error creating page component:', error)
      // 如果是名称重复错误，返回400状态码
      if (error.message.includes('组件名称已存在') || error.message.includes('duplicate key')) {
        return failure(error.message || '组件名称已存在，请使用其他名称', 400)
      }
      return failure('Failed to create page component: ' + error.message, 500)
    }
  }),

  list: authenticated(validate, async (ctx) => {
    try {
      const { page = 1, limit = 10, isActive, displayType, name } = ctx.data

      // 限制分页参数，防止查询过大
      const pageNum = Math.max(1, parseInt(page, 10))
      const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10))) // 最大每页100条

      // 构建查询条件
      const searchQuery = { ownerId: ctx.user._id }
      if (isActive !== undefined) {
        searchQuery.isActive = isActive
      }
      if (displayType) {
        searchQuery.displayType = displayType
      }
      if (name && name.trim()) {
        // 名称模糊查询
        searchQuery.name = {
          $regex: name.trim(),
          $options: 'i'
        }
      }

      // 使用 Promise.all 并行执行查询和计数，提高性能
      const [components, total] = await Promise.all([
        PageComponentService.find(searchQuery, pageNum, limitNum),
        PageComponentService.count(searchQuery)
      ])

      return success(
        {
          list: components,
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        },
        'Page components retrieved successfully'
      )
    } catch (error) {
      console.error('Error finding page components:', error)
      return failure('Error finding page components', 500)
    }
  }),

  batchDelete: authenticated(validate, async (ctx) => {
    try {
      const { ids } = ctx.data

      // 批量删除模式
      if (ids && Array.isArray(ids) && ids.length > 0) {
        const result = await PageComponentService.batchRemove(ids, ctx.user._id)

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
      console.error('Error deleting page component:', error)
      return failure('Failed to delete page component', 500)
    }
  })
})
