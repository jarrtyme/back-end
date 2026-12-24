const connect = require('../config/connection')
const { authenticate, requireAdmin, requireSuperAdmin } = require('./session')
const { success, failure } = require('./response')

const endpoint = (...steps) => steps
const authenticated = (...steps) => [authenticate, ...steps]

// 只执行当前业务显式声明的操作。上传保留原始流，交给 Busboy 处理。
function actions(handlers) {
  return async function POST(request) {
    try {
      const multipart = request.headers.get('content-type')?.startsWith('multipart/form-data')
      const body = multipart ? { action: 'upload' } : await request.json()
      if (!body || typeof body !== 'object' || Array.isArray(body)) return failure('需要 JSON 对象', 400)
      const { action, ...data } = body
      if (typeof action !== 'string' || !Object.hasOwn(handlers, action)) return failure('无效的 action', 400)
      for (const key of ['id', 'descriptionId', 'userId', 'templateId']) {
        if (key in data && typeof data[key] !== 'string') return failure('编号格式错误', 400)
      }
      const context = { request, action, data }
      await connect()
      for (const step of handlers[action]) {
        const response = await step(context)
        if (!response) continue
        if (context.newToken) response.headers.set('X-New-Token', context.newToken)
        return response
      }
      throw new Error('接口未返回响应')
    } catch (error) {
      if (error instanceof SyntaxError || error.name === 'CastError') return failure('请求参数无效', 400)
      console.error('API error', error)
      return failure('请求处理失败', 500)
    }
  }
}

module.exports = { actions, endpoint, authenticated, requireAdmin, requireSuperAdmin, success, failure }
