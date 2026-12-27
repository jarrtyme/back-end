import { escapeRegex, pagination } from '@/utils/listQuery'
import { actions, authenticated, requireAdmin, success, failure, endpoint } from '@/utils/endpoint'
import MenuPermissionService from '@/app/api/permission-templates/service'
import { isValidRole } from '@/config/role'
import UserService from './service'

export const POST = actions({
  getPermissions: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data
      const data = await MenuPermissionService.getUserMenuConfig(userId)
      return success(data, '获取用户菜单权限成功')
    } catch (error) {
      console.error('获取用户菜单权限失败:', error)
      return failure(error.message || '获取用户菜单权限失败', 400)
    }
  }),

  setPermissions: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data
      const { menuPermissions, mode } = ctx.data

      const allowedModes = ['default', 'custom', 'template']
      const menuPermissionMode = allowedModes.includes(mode) ? mode : undefined

      if (menuPermissions && !Array.isArray(menuPermissions)) {
        return failure('menuPermissions必须是数组', 400)
      }

      const user = await MenuPermissionService.updateUserMenuPermissions(
        userId,
        menuPermissions,
        menuPermissionMode
      )

      return success({ user }, '更新菜单权限成功')
    } catch (error) {
      console.error('更新菜单权限失败:', error)
      return failure(error.message || '更新菜单权限失败', 400)
    }
  }),

  setRole: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data
      const { role } = ctx.data
      const currentUser = ctx.user

      if (!role || !isValidRole(role)) {
        return failure('角色必须是super_admin、admin、vip或user', 400)
      }

      // 安全检查：只有 super_admin 可以将用户升级为 super_admin
      if (role === 'super_admin' && currentUser.role !== 'super_admin') {
        return failure('只有超级管理员可以将用户升级为超级管理员', 403)
      }

      const user = await UserService.updateUser(userId, { role })

      return success({ user }, '更新用户角色成功')
    } catch (error) {
      console.error('更新用户角色失败:', error)
      return failure(error.message || '更新用户角色失败', 400)
    }
  }),

  update: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId, ...updateData } = ctx.data

      // 不允许修改密码（密码修改有单独的接口）
      delete updateData.password

      const user = await UserService.updateUser(userId, updateData)

      return success({ user }, '更新用户信息成功')
    } catch (error) {
      console.error('更新用户信息失败:', error)
      return failure(error.message || '更新用户信息失败', 400)
    }
  }),

  delete: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data

      // 不能删除自己
      if (userId === ctx.user._id.toString()) {
        return failure('不能删除自己的账户', 400)
      }

      await UserService.deleteUser(userId)

      return success(null, '用户删除成功')
    } catch (error) {
      console.error('删除用户失败:', error)
      return failure(error.message || '删除用户失败', 400)
    }
  }),

  setStatus: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data
      const { isActive } = ctx.data

      if (typeof isActive !== 'boolean') {
        return failure('isActive必须是布尔值', 400)
      }

      const user = await UserService.updateUser(userId, { isActive })

      return success({ user }, `用户已${isActive ? '启用' : '禁用'}`)
    } catch (error) {
      console.error('更新用户状态失败:', error)
      return failure(error.message || '更新用户状态失败', 400)
    }
  }),

  setVipLevel: authenticated(requireAdmin, async (ctx) => {
    try {
      const { userId } = ctx.data
      const { vipLevel } = ctx.data

      if (typeof vipLevel !== 'number' || vipLevel < 0 || vipLevel > 10) {
        return failure('VIP等级必须是0-10之间的数字', 400)
      }

      const user = await MenuPermissionService.updateUserVipLevel(userId, vipLevel)

      return success({ user }, '更新VIP等级成功')
    } catch (error) {
      console.error('更新VIP等级失败:', error)
      return failure(error.message || '更新VIP等级失败', 400)
    }
  }),

  register: endpoint(async (ctx) => {
    try {
      const { username, email, password, role } = ctx.data

      // 基本验证
      if (!username || !email || !password) {
        return failure('用户名、邮箱和密码不能为空', 400)
      }

      if (password.length < 6) {
        return failure('密码至少6个字符', 400)
      }

      if (role !== undefined && role !== 'user') {
        return failure('公开注册仅支持普通用户', 400)
      }

      const result = await UserService.register({ username, email, password, role })

      return success(result, '注册成功', 201)
    } catch (error) {
      console.error('注册失败:', error)
      return failure(error.message || '注册失败', 400)
    }
  }),

  list: authenticated(requireAdmin, async (ctx) => {
    try {
      const { page = 1, limit = 10, username, email, ...query } = ctx.data

      // 构建查询条件
      const searchQuery = { ...query }

      // 如果提供了搜索关键词（用户名或邮箱），使用 $or 查询
      if (username || email) {
        const searchKeyword = escapeRegex(String(username || email))
        searchQuery.$or = [
          { username: { $regex: searchKeyword, $options: 'i' } },
          { email: { $regex: searchKeyword, $options: 'i' } }
        ]
      }

      const { pageNum, limitNum } = pagination(page, limit)
      const result = await UserService.getUserList(searchQuery, pageNum, limitNum)

      return success(
        {
          users: result.users,
          total: result.pagination.total,
          page: result.pagination.page,
          limit: result.pagination.limit,
          pages: result.pagination.pages
        },
        '获取用户列表成功'
      )
    } catch (error) {
      console.error('获取用户列表失败:', error)
      return failure('获取用户列表失败', 500)
    }
  })
})
