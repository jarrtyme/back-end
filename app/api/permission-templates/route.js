import { actions, authenticated, requireAdmin, success, failure, requireSuperAdmin } from '@/utils/endpoint'
import MenuPermissionService from './service'

export const POST = actions({
  assign: authenticated(requireAdmin, async (ctx) => {
    try {
      const { templateId } = ctx.data
      const { userIds } = ctx.data
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return failure('userIds必须是非空数组', 400)
      }
      const result = await MenuPermissionService.applyTemplateToUsers(templateId, userIds)
      return success(result, '模板应用成功')
    } catch (error) {
      console.error('应用模板失败:', error)
      return failure(error.message || '应用模板失败', 400)
    }
  }),

  update: authenticated(requireAdmin, async (ctx) => {
    try {
      const { templateId, ...changes } = ctx.data
      const template = await MenuPermissionService.updateTemplate(templateId, changes, ctx.user._id)
      return success({ template }, '更新模板成功')
    } catch (error) {
      console.error('更新模板失败:', error)
      return failure(error.message || '更新模板失败', 400)
    }
  }),

  delete: authenticated(requireSuperAdmin, async (ctx) => {
    try {
      const { templateId } = ctx.data
      await MenuPermissionService.deleteTemplate(templateId)
      return success(null, '删除模板成功')
    } catch (error) {
      console.error('删除模板失败:', error)
      return failure(error.message || '删除模板失败', 400)
    }
  }),

  create: authenticated(requireAdmin, async (ctx) => {
    try {
      const { name, description, menuPermissions } = ctx.data
      const template = await MenuPermissionService.createTemplate(
        {
          name,
          description,
          menuPermissions
        },
        ctx.user._id
      )
      return success({ template }, '创建模板成功')
    } catch (error) {
      console.error('创建菜单模板失败:', error)
      return failure(error.message || '创建菜单模板失败', 400)
    }
  }),

  list: authenticated(requireAdmin, async (ctx) => {
    try {
      const templates = await MenuPermissionService.getTemplates()
      return success({ templates }, '获取模板列表成功')
    } catch (error) {
      console.error('获取模板列表失败:', error)
      return failure(error.message || '获取模板列表失败', 500)
    }
  })
})
