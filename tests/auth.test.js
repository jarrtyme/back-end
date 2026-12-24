const request = require('supertest')
const app = require('./api')

describe('JWT认证API测试', () => {
  let authToken

  describe('用户注册', () => {
    test('应该成功注册新用户', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }

      const response = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
        .expect(201)

      expect(response.body.code).toBe(201)
      expect(response.body.message).toBe('注册成功')
      expect(response.body.data).toHaveProperty('user')
      expect(response.body.data).toHaveProperty('token')
      expect(response.body.data.user.username).toBe('testuser')
      expect(response.body.data.user.email).toBe('test@example.com')
      expect(response.body.data.user.password).toBeUndefined() // 密码不应返回
    })

    test('应该拒绝重复用户名', async () => {
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }

      // 先注册一个用户
      await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)

      // 尝试注册相同用户名
      const response = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
        .expect(400)

      expect(response.body.code).toBe(400)
      expect(response.body.message).toBe('用户名已存在')
    })

    test('应该拒绝无效数据', async () => {
      const response = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send({
          username: 'ab', // 太短
          email: 'invalid-email',
          password: '123' // 太短
        })
        .expect(400)

      expect(response.body.code).toBe(400)
    })
  })

  describe('用户登录', () => {
    beforeEach(async () => {
      // 创建测试用户
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }
      await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
    })

    test('应该成功登录', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'login' })
        .send({
          username: 'testuser',
          password: 'password123'
        })
        .expect(200)

      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('登录成功')
      expect(response.body.data).toHaveProperty('user')
      expect(response.body.data).toHaveProperty('token')
      expect(response.body.data.user.username).toBe('testuser')
    })

    test('应该支持邮箱登录', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'login' })
        .send({
          username: 'test@example.com', // 使用邮箱登录
          password: 'password123'
        })
        .expect(200)

      expect(response.body.code).toBe(200)
      expect(response.body.data.user.username).toBe('testuser')
    })

    test('应该拒绝错误密码', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'login' })
        .send({
          username: 'testuser',
          password: 'wrongpassword'
        })
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('用户名或密码错误')
    })

    test('应该拒绝不存在的用户', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'login' })
        .send({
          username: 'nonexistent',
          password: 'password123'
        })
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('用户名或密码错误')
    })
  })

  describe('获取用户信息', () => {
    beforeEach(async () => {
      // 注册并登录用户
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }
      
      const registerResponse = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
      
      authToken = registerResponse.body.data.token
    })

    test('应该成功获取用户信息', async () => {
      const response = await request(app)
        .post('/api/me').send({ action: 'profile' })
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('获取用户信息成功')
      expect(response.body.data.user.username).toBe('testuser')
      expect(response.body.data.user.password).toBeUndefined()
    })

    test('应该拒绝无token请求', async () => {
      const response = await request(app)
        .post('/api/me').send({ action: 'profile' })
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('访问令牌缺失')
    })

    test('应该拒绝无效token', async () => {
      const response = await request(app)
        .post('/api/me').send({ action: 'profile' })
        .set('Authorization', 'Bearer invalid-token')
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('无效的访问令牌')
    })
  })

  describe('验证token', () => {
    beforeEach(async () => {
      // 注册并登录用户
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }
      
      const registerResponse = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
      
      authToken = registerResponse.body.data.token
    })

    test('应该成功验证有效token', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'verify' })
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('Token验证成功')
      expect(response.body.data.user.username).toBe('testuser')
    })

    test('应该拒绝无效token', async () => {
      const response = await request(app)
        .post('/api/sessions').send({ action: 'verify' })
        .set('Authorization', 'Bearer invalid-token')
        .expect(401)

      expect(response.body.code).toBe(401)
    })
  })

  describe('受保护的路由测试', () => {
    beforeEach(async () => {
      // 注册并登录用户
      const userData = {
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123'
      }
      
      const registerResponse = await request(app)
        .post('/api/users').send({ action: 'register' })
        .send(userData)
      
      authToken = registerResponse.body.data.token
    })

    test('服装管理API应该需要鉴权', async () => {
      const response = await request(app)
        .post('/api/clothing').send({ action: 'stats' })
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('访问令牌缺失')
    })

    test('图片上传API应该需要鉴权', async () => {
      const response = await request(app)
        .post('/api/uploads').send({ action: 'list' })
        .expect(401)

      expect(response.body.code).toBe(401)
      expect(response.body.message).toBe('访问令牌缺失')
    })

    test('使用有效token应该可以访问受保护的路由', async () => {
      const response = await request(app)
        .post('/api/clothing').send({ action: 'stats' })
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('Inventory statistics retrieved successfully')
    })
  })
})
