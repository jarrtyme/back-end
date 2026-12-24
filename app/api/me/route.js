import { actions, authenticated, success, failure } from '@/utils/endpoint'
import UserService from '@/app/api/users/service'
import MenuPermissionService from '@/app/api/permission-templates/service'
import getWorkspace from './service'

export const POST = actions({
  changePassword: authenticated(async (ctx) => {
    try {
      const userId = ctx.user._id
      const { oldPassword, newPassword } = ctx.data

      if (!oldPassword || !newPassword) {
        return failure('旧密码和新密码不能为空', 400)
      }

      if (newPassword.length < 6) {
        return failure('新密码至少6个字符', 400)
      }

      await UserService.changePassword(userId, oldPassword, newPassword)

      return success(null, '密码修改成功')
    } catch (error) {
      console.error('修改密码失败:', error)
      return failure(error.message || '修改密码失败', 400)
    }
  }),

  permissions: authenticated(async (ctx) => {
    try {
      const user = ctx.user
      const menuPermissions = MenuPermissionService.getUserMenuPermissions(user)
      const menuPermissionMode = user.menuPermissionMode || 'default'

      return success({ menuPermissions, menuPermissionMode }, '获取菜单权限成功')
    } catch (error) {
      console.error('获取菜单权限失败:', error)
      return failure(error.message || '获取菜单权限失败', 500)
    }
  }),

  profile: authenticated(async (ctx) => {
    try {
      const user = ctx.user.getPublicProfile()
      const menuPermissions = MenuPermissionService.getUserMenuPermissions(ctx.user)
      const workspace = ctx.data?.workspace === true ? await getWorkspace(ctx.user._id) : undefined
      return success({ user, menuPermissions, workspace }, '获取用户信息成功')
    } catch (error) {
      console.error('获取用户信息失败:', error)
      return failure('获取用户信息失败', 500)
    }
  }),

  update: authenticated(async (ctx) => {
    try {
      const userId = ctx.user._id
      const updateData = ctx.data

      // 不允许直接修改密码和角色
      delete updateData.password
      delete updateData.role

      const user = await UserService.updateUser(userId, updateData)

      return success({ user }, '更新用户信息成功')
    } catch (error) {
      console.error('更新用户信息失败:', error)
      return failure(error.message || '更新用户信息失败', 400)
    }
  })
})
