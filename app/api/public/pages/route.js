import { pagination, escapeRegex } from '@/utils/listQuery'
import { actions, endpoint, success, failure } from '@/utils/endpoint'
import { validId } from '@/app/api/pages/layoutService'
import { domainHome } from '@/app/api/sites/service'
import PageService from '@/app/api/pages/service'

export const POST = actions({
  detail: endpoint(async (ctx) => {
    try {
      const { id } = ctx.data
      if (typeof id !== 'string' || !id.trim()) {
        return failure('ID or name is required', 400)
      }

      const { ownerId } = ctx.data
      if (ownerId !== undefined && !validId(ownerId)) return failure('用户 ID 无效', 400)
      const bound = id === 'home' && !ownerId ? await domainHome(ctx.request) : null
      const page = await PageService.findPublicById(bound?.id || id, bound?.ownerId || ownerId)
      if (!page) {
        return failure('Page not found or not published', 404)
      }

      return success(page, 'Public page retrieved successfully')
    } catch (error) {
      console.error('Error finding public page by ID or name:', error)
      return failure('Error finding public page by ID or name', 500)
    }
  }),

  list: endpoint(async (ctx) => {
    try {
      const { page = 1, limit = 10, name } = ctx.data

      // 限制分页参数，防止查询过大
      const { pageNum, limitNum } = pagination(page, limit)

      // 构建查询条件
      const { ownerId } = ctx.data
      if (!validId(ownerId)) return failure('用户 ID 无效', 400)
      const searchQuery = { ownerId }
      if (name && name.trim()) {
        // 名称模糊查询
        searchQuery.name = {
          $regex: escapeRegex(name.trim()),
          $options: 'i'
        }
      }

      // 使用 Promise.all 并行执行查询和计数，提高性能
      const [pages, total] = await Promise.all([
        PageService.findPublic(searchQuery, pageNum, limitNum),
        PageService.count({
          ...searchQuery,
          isPublished: true,
          isActive: true
        })
      ])

      return success(
        {
          list: pages,
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum)
        },
        'Public pages retrieved successfully'
      )
    } catch (error) {
      console.error('Error finding public pages:', error)
      return failure('Error finding public pages', 500)
    }
  })
})
