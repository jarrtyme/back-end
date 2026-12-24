import { actions, authenticated, success, failure, endpoint } from '@/utils/endpoint'
import UserService from '@/app/api/users/service'

export const POST = actions({
  verify: authenticated(async (ctx) => {
    try {
      // authenticateToken 中间件已经验证了 token 并将用户信息添加到 ctx.user
      const user = ctx.user.getPublicProfile()

      return success({ user }, 'Token验证成功')
    } catch (error) {
      console.error('Token验证失败:', error)
      return failure(error.message || 'Token验证失败', 401)
    }
  }),

  login: endpoint(async (ctx) => {
    try {
      const { username, password } = ctx.data

      if (!username || !password) {
        return failure('用户名和密码不能为空', 400)
      }

      const result = await UserService.login({ username, password })

      return success(result, '登录成功')
    } catch (error) {
      console.error('登录失败:', error)
      return failure(error.message || '登录失败', 401)
    }
  })
})
