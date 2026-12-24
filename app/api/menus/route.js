import { actions, authenticated, success, failure } from '@/utils/endpoint'
import MenuPermissionService from '@/app/api/permission-templates/service'

export const POST = actions({
  list: authenticated(async (ctx) => {
    try {
      const menuItems = MenuPermissionService.getAllMenuItems()
      return success({ menuItems }, '获取菜单配置成功')
    } catch (error) {
      console.error('获取菜单配置失败:', error)
      return failure(error.message || '获取菜单配置失败', 500)
    }
  })
})
