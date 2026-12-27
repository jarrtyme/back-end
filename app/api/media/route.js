import { pagination, escapeRegex } from '@/utils/listQuery'
import { actions, authenticated, success, failure } from '@/utils/endpoint'
import MediaService from './service'
import GroupService from './groupService'
import { addFileUrl } from '@/utils/fileUrl'
import { isValidMediaType } from '@/config/mediaType'
import { normalizeUrlForStorage } from '@/utils/urlUtils'

export const POST = actions({
  deleteDescription: authenticated(async (ctx) => {
    try {
      const { id, descriptionId } = ctx.data
      if (!id) {
        return failure('Media ID is required', 400)
      }
      if (!descriptionId) {
        return failure('Description ID is required', 400)
      }

      const updatedMedia = await MediaService.removeDescription(id, descriptionId, ctx.user._id)

      // 添加完整URL
      const mediaWithUrl = addFileUrl(updatedMedia, ctx.request)

      return success(mediaWithUrl, 'Description removed successfully')
    } catch (error) {
      console.error('Error removing description:', error)
      return failure('Failed to remove description', 500)
    }
  }),

  updateDescription: authenticated(async (ctx) => {
    try {
      const { id, descriptionId, text } = ctx.data
      if (!id) {
        return failure('Media ID is required', 400)
      }
      if (!descriptionId) {
        return failure('Description ID is required', 400)
      }
      if (!text || !text.trim()) {
        return failure('Description text is required', 400)
      }

      const updatedMedia = await MediaService.updateDescription(id, descriptionId, text.trim(), ctx.user._id)

      // 添加完整URL
      const mediaWithUrl = addFileUrl(updatedMedia, ctx.request)

      return success(mediaWithUrl, 'Description updated successfully')
    } catch (error) {
      console.error('Error updating description:', error)
      return failure('Failed to update description', 500)
    }
  }),

  addDescription: authenticated(async (ctx) => {
    try {
      const { id, text } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }
      if (!text || !text.trim()) {
        return failure('Description text is required', 400)
      }

      const updatedMedia = await MediaService.addDescription(id, text.trim(), ctx.user._id)

      // 添加完整URL
      const mediaWithUrl = addFileUrl(updatedMedia, ctx.request)

      return success(mediaWithUrl, 'Description added successfully')
    } catch (error) {
      console.error('Error adding description:', error)
      return failure('Failed to add description', 500)
    }
  }),

  setDescriptions: authenticated(async (ctx) => {
    try {
      const { id, descriptions } = ctx.data
      if (!id) {
        return failure('Media ID is required', 400)
      }
      if (!Array.isArray(descriptions)) {
        return failure('Descriptions must be an array', 400)
      }

      const updatedMedia = await MediaService.saveDescriptions(id, descriptions, ctx.user._id)

      // 添加完整URL
      const mediaWithUrl = addFileUrl(updatedMedia, ctx.request)

      return success(mediaWithUrl, 'Descriptions saved successfully')
    } catch (error) {
      console.error('Error saving descriptions:', error)
      return failure('Failed to save descriptions: ' + error.message, 500)
    }
  }),

  detail: authenticated(async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const mediaItem = await MediaService.findById(id, ctx.user._id)
      if (!mediaItem) {
        return failure('Media item not found', 404)
      }

      // 添加完整URL
      const mediaWithUrl = addFileUrl(mediaItem, ctx.request)

      return success(mediaWithUrl, 'Media item retrieved successfully')
    } catch (error) {
      console.error('Error finding media item by ID:', error)
      return failure('Error finding media item by ID', 500)
    }
  }),

  update: authenticated(async (ctx) => {
    try {
      const { id } = ctx.data
      const updateFields = {}
      for (const key of ['type', 'url', 'filename', 'size', 'mimetype', 'descriptions', 'isAddedToLibrary']) {
        if (ctx.data[key] !== undefined) updateFields[key] = ctx.data[key]
      }
      if (!id) {
        return failure('ID is required', 400)
      }

      const updatedMedia = await MediaService.update(id, updateFields, ctx.user._id)
      if (!updatedMedia) {
        return failure('Media item not found', 404)
      }

      // 添加完整URL
      const mediaWithUrl = addFileUrl(updatedMedia, ctx.request)

      return success(mediaWithUrl, 'Media item updated successfully')
    } catch (error) {
      console.error('Error updating media item:', error)
      return failure('Failed to update media item', 500)
    }
  }),

  delete: authenticated(async (ctx) => {
    try {
      const { id } = ctx.data

      // 单个删除模式
      if (!id) {
        return failure('ID is required', 400)
      }

      const deletedMedia = await MediaService.remove(id, ctx.user._id)
      if (!deletedMedia) {
        return failure('Media item not found', 404)
      }

      return success(deletedMedia, 'Media item deleted successfully')
    } catch (error) {
      console.error('Error deleting media item:', error)
      return failure('Failed to delete media item', 500)
    }
  }),

  batchCreate: authenticated(async (ctx) => {
    try {
      const { items } = ctx.data

      if (!Array.isArray(items) || items.length === 0) {
        return failure('Items array is required and cannot be empty', 400)
      }

      const result = await MediaService.batchCreate(items, ctx.user._id)

      // 为成功的媒体记录添加完整URL
      const successWithUrls = result.success.map((item) => {
        if (item.media) {
          return {
            ...item,
            media: addFileUrl(item.media, ctx.request)
          }
        }
        return item
      })

      const responseData = {
        success: successWithUrls,
        failed: result.failed,
        total: result.total,
        successCount: result.successCount,
        failCount: result.failCount
      }

      const statusCode = result.failCount === 0 ? 200 : 207 // 207 = Multi-Status
      const message = `批量添加到媒体库完成：成功 ${result.successCount} 个，失败 ${result.failCount} 个`

      return success(responseData, message, statusCode)
    } catch (error) {
      console.error('Error batch creating media items:', error)
      return failure('Failed to batch create media items: ' + error.message, 500)
    }
  }),

  batchDescriptions: authenticated(async (ctx) => {
    try {
      const { items } = ctx.data

      if (!Array.isArray(items) || items.length === 0) {
        return failure('Items array is required and cannot be empty', 400)
      }

      const result = await MediaService.batchAddDescription(items, ctx.user._id)

      // 为成功的媒体记录添加完整URL
      const successWithUrls = await Promise.all(
        result.success.map(async (item) => {
          try {
            const media = await MediaService.findById(item.id, ctx.user._id)
            if (media) {
              return {
                ...item,
                media: addFileUrl(media, ctx.request)
              }
            }
            return item
          } catch (error) {
            return item
          }
        })
      )

      const responseData = {
        success: successWithUrls,
        failed: result.failed,
        total: result.total,
        successCount: result.successCount,
        failCount: result.failCount
      }

      const statusCode = result.failCount === 0 ? 200 : 207 // 207 = Multi-Status
      const message = `批量添加描述完成：成功 ${result.successCount} 个，失败 ${result.failCount} 个`

      return success(responseData, message, statusCode)
    } catch (error) {
      console.error('Error batch adding descriptions:', error)
      return failure('Failed to batch add descriptions: ' + error.message, 500)
    }
  }),

  create: authenticated(async (ctx) => {
    try {
      const { type, url, filename, size, mimetype, descriptions = [] } = ctx.data

      if (!type || !url) {
        return failure('Type and URL are required', 400)
      }

      if (!isValidMediaType(type)) {
        return failure(
          'Invalid file type. Supported types: image, video, document, archive, text, other',
          400
        )
      }

      const normalizedUrl = normalizeUrlForStorage(url)

      const mediaData = {
        type,
        url: normalizedUrl, // 使用标准化后的 URL 存储
        filename: filename || '',
        size: size || 0,
        mimetype: mimetype || '',
        descriptions: descriptions.map((text) => ({ text }))
      }

      // 直接调用 create，内部会处理重复检查和更新逻辑
      const media = await MediaService.create(mediaData, ctx.user._id)

      // 检查是否是新创建的记录（通过比较创建时间和当前时间）
      // 如果记录的创建时间接近当前时间（2秒内），认为是新创建的
      const now = Date.now()
      const createdAt = new Date(media.createdAt || now).getTime()
      const isNew = now - createdAt < 2000 // 2秒内认为是新创建的

      // 添加完整URL
      const mediaWithUrl = addFileUrl(media, ctx.request)

      if (isNew) {
        return success(mediaWithUrl, 'Media item created successfully')
      } else {
        return success(mediaWithUrl, 'Media item already exists in library')
      }
    } catch (error) {
      console.error('Error creating media item:', error)
      // 如果是重复键错误，返回更友好的错误信息
      if (error.code === 11000 || error.message.includes('duplicate')) {
        return failure('This media item already exists in the library', 409)
      }
      return failure('Failed to create media item: ' + error.message, 500)
    }
  }),

  list: authenticated(async (ctx) => {
    try {
      const { page = 1, limit = 10, type, description } = ctx.data

      // 限制分页参数，防止查询过大
      const { pageNum, limitNum } = pagination(page, limit)

      // 构建查询条件
      const searchQuery = { ownerId: ctx.user._id }
      const groupId = await GroupService.filter(ctx.user._id, ctx.data.groupId)
      if (groupId !== undefined) searchQuery.groupId = groupId
      if (type) {
        searchQuery.type = type
      }

      // 如果提供了描述搜索关键词，支持 | 分隔的多个关键词查询
      if (description && description.trim()) {
        const keywords = description
          .split('|')
          .map((k) => k.trim())
          .filter((k) => k.length > 0)
          .slice(0, 10) // 限制最多10个关键词，防止查询过慢

        if (keywords.length > 0) {
          if (keywords.length === 1) {
            // 单个关键词：如果以^开头，使用前缀匹配（可以利用索引）
            const keyword = keywords[0]
            if (keyword.startsWith('^')) {
              // 前缀匹配，可以使用索引
              searchQuery['descriptions.text'] = {
                $regex: `^${escapeRegex(keyword.substring(1))}`,
                $options: 'i'
              }
            } else {
              // 普通模糊匹配
              searchQuery['descriptions.text'] = {
                $regex: escapeRegex(keyword),
                $options: 'i'
              }
            }
          } else {
            // 多个关键词使用 $or 查询，匹配任意一个关键词
            // 注意：$or 会与顶层查询条件进行 AND 操作
            searchQuery.$or = keywords.map((keyword) => {
              const escapedKeyword = escapeRegex(keyword)
              return {
                'descriptions.text': {
                  $regex: escapedKeyword,
                  $options: 'i'
                }
              }
            })
          }
        }
      }

      // 使用 Promise.all 并行执行查询和计数，提高性能
      const [mediaItems, total] = await Promise.all([
        MediaService.find(searchQuery, pageNum, limitNum),
        MediaService.count(searchQuery)
      ])

      // 为每个媒体添加完整URL
      const mediaWithUrls = addFileUrl(mediaItems, ctx.request)

      return success(
        {
          list: mediaWithUrls,
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        },
        'Media items retrieved successfully'
      )
    } catch (error) {
      if (error.groupStatus) return failure(error.message, error.groupStatus)
      console.error('Error finding media items:', error)
      return failure('Error finding media items', 500)
    }
  }),

  batchDelete: authenticated(async (ctx) => {
    try {
      const { ids } = ctx.data

      // 批量删除模式
      if (ids && Array.isArray(ids) && ids.length > 0) {
        const results = []
        const errors = []

        for (let i = 0; i < ids.length; i++) {
          try {
            const mediaId = ids[i]
            const deletedMedia = await MediaService.remove(mediaId, ctx.user._id)
            if (deletedMedia) {
              results.push({
                id: mediaId,
                success: true
              })
            } else {
              errors.push({
                id: mediaId,
                error: 'Media item not found'
              })
            }
          } catch (error) {
            errors.push({
              id: ids[i],
              error: error.message
            })
          }
        }

        const statusCode = errors.length === 0 ? 200 : 207 // 207 = Multi-Status
        return success(
          {
            success: results,
            failed: errors,
            total: ids.length,
            successCount: results.length,
            failCount: errors.length
          },
          `批量删除完成：成功 ${results.length} 个，失败 ${errors.length} 个`,
          statusCode
        )
      }

      return failure('请提供待删除的 ID 列表', 400)
    } catch (error) {
      console.error('Error deleting media item:', error)
      return failure('Failed to delete media item', 500)
    }
  })
})
