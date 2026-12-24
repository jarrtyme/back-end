import { actions, authenticated, success, failure } from '@/utils/endpoint'
import settings from './service'

export const POST = actions({
  getBasic: authenticated(async ({ user }) => {
    return success(await settings.get(user._id, 'basic'))
  }),

  updateBasic: authenticated(async ({ user, data }) => {
    try {
      return success(await settings.update(user._id, 'basic', data))
    } catch (error) {
      if (['ValidationError', 'CastError'].includes(error.name)) return failure('设置格式错误', 400)
      throw error
    }
  }),

  getNotification: authenticated(async ({ user }) => {
    return success(await settings.get(user._id, 'notification'))
  }),

  updateNotification: authenticated(async ({ user, data }) => {
    try {
      return success(await settings.update(user._id, 'notification', data))
    } catch (error) {
      if (['ValidationError', 'CastError'].includes(error.name)) return failure('设置格式错误', 400)
      throw error
    }
  }),

  getSecurity: authenticated(async ({ user }) => {
    return success(await settings.get(user._id, 'security'))
  }),

  updateSecurity: authenticated(async ({ user, data }) => {
    try {
      return success(await settings.update(user._id, 'security', data))
    } catch (error) {
      if (['ValidationError', 'CastError'].includes(error.name)) return failure('设置格式错误', 400)
      throw error
    }
  })
})
