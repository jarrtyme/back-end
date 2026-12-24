const jwt = require('jsonwebtoken')
const User = require('../app/api/users/model')
const { failure } = require('./response')

function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  if (process.env.NODE_ENV === 'test') return 'local-test-secret'
  throw new Error('请配置 JWT_SECRET')
}

function generateToken(user) {
  return jwt.sign({ userId: user._id, username: user.username, role: user.role }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '15d'
  })
}

async function authenticate(context) {
  const token = context.request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) return failure('访问令牌缺失', 401)
  let claims
  const key = secret()
  try {
    claims = jwt.verify(token, key)
  } catch (error) {
    return failure(error.name === 'TokenExpiredError' ? '访问令牌已过期' : '无效的访问令牌', 401)
  }
  const user = await User.findById(claims.userId)
  if (!user) return failure('用户不存在', 401)
  if (!user.isAccountActive()) return failure('账户已被禁用', 401)
  context.user = user
  if (claims.exp - Date.now() / 1000 < 3600) context.newToken = generateToken(user)
}

const allow = (...roles) => ({ user }) => {
  if (!roles.includes(user.role)) return failure('权限不足', 403)
}
module.exports = {
  authenticate, generateToken,
  requireAdmin: allow('admin', 'super_admin'),
  requireSuperAdmin: allow('super_admin')
}
