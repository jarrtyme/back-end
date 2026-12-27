const request = require('supertest')
const app = require('./api')
const User = require('../app/api/users/model')
const { generateToken } = require('../utils/session')
let client, user
beforeEach(async () => {
  user = await User.create({ username: 'tester', email: 'test@example.com', password: 'test-password' })
  client = request.agent(app).set('Authorization', 'Bearer ' + generateToken(user))
})
const path = require('path')
const fs = require('fs')

describe('图片上传API测试', () => {
  
  describe('批量上传图片', () => {
    test('应该成功上传多个图片文件', async () => {
      // 创建测试图片文件
      const testImage1 = Buffer.from('fake-image-1-data')
      const testImage2 = Buffer.from('fake-image-2-data')
      
      const response = await client
        .post('/api/uploads')
        .attach('files', testImage1, 'test1.jpg')
        .attach('files', testImage2, 'test2.png')
        .expect(200)
      
      expect(response.body.code).toBe(200)
      expect(response.body.message).toContain('成功上传 2 个文件')
      expect(response.body.data.files).toHaveLength(2)
      expect(response.body.data.count).toBe(2)
      expect(response.body.data.files[0]).toHaveProperty('filename')
      expect(response.body.data.files[0]).toHaveProperty('path')
      expect(response.body.data.files[0].path).toMatch(/^\/uploads\//)
    })

    test('应该拒绝没有文件的上传请求', async () => {
      const response = await client
        .post('/api/uploads').send({ action: 'upload' })
        .expect(400)
      
      expect(response.body.code).toBe(400)
      expect(response.body.message).toBe('请选择要上传的文件')
    })

    test('统一接口支持文本素材', async () => {
      const response = await client.post('/api/uploads').attach('files', Buffer.from('hello'), 'test.txt').expect(200)
      expect(response.body.data.path).toContain('/' + user._id + '/')
    })
  })

  describe('单个图片上传', () => {
    test('应该成功上传单个图片文件', async () => {
      const testImage = Buffer.from('fake-image-data')
      
      const response = await client
        .post('/api/uploads')
        .attach('files', testImage, 'single-test.jpg')
        .expect(200)
      
      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('文件上传成功')
      expect(response.body.data).toHaveProperty('filename')
      expect(response.body.data).toHaveProperty('path')
      expect(response.body.data.path).toMatch(/^\/uploads\//)
    })

    test('未登录不可上传', async () => {
      await request(app).post('/api/uploads').send({ action: 'upload' }).expect(401)
    })
  })

  describe('获取图片列表', () => {
    test('其他文件按描述筛选并返回关联媒体信息', async () => {
      const uploaded = await client.post('/api/uploads')
        .attach('files', Buffer.from('hello'), 'notes.txt').expect(200)
      const media = await require('../app/api/media/model').create({
        ownerId: user._id, type: 'text', url: uploaded.body.data.path,
        descriptions: [{ text: '说明[1]' }]
      })
      const result = await client.post('/api/uploads')
        .send({ action: 'list', fileType: 'non-media', description: '[1]' }).expect(200)
      expect(result.body.data.list.map(file => file.mediaId)).toEqual([String(media._id)])
    })

    test('应该成功获取图片列表', async () => {
      const response = await client
        .post('/api/uploads').send({ action: 'list' })
        .expect(200)
      
      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('获取文件列表成功')
      expect(response.body.data).toMatchObject({ list: [], total: 0 })
      for (const key of ['images', 'files', 'count']) expect(response.body.data).not.toHaveProperty(key)
    })
  })

  describe('删除图片', () => {
    let uploadedFilename

    beforeEach(async () => {
      // 先上传一个测试图片
      const testImage = Buffer.from('fake-image-for-delete')
      const uploadResponse = await client
        .post('/api/uploads')
        .attach('files', testImage, 'delete-test.jpg')
      
      uploadedFilename = uploadResponse.body.data.filename
    })

    test('应该成功删除图片文件', async () => {
      const response = await client
        .post('/api/uploads').send({ action: 'delete' })
        .send({ filename: uploadedFilename })
        .expect(200)
      
      expect(response.body.code).toBe(200)
      expect(response.body.message).toBe('文件删除成功')
      expect(response.body.data.filename).toBe(uploadedFilename)
    })

    test('应该处理不存在的文件', async () => {
      const response = await client
        .post('/api/uploads').send({ action: 'delete' })
        .send({ filename: 'nonexistent.jpg' })
        .expect(404)
      
      expect(response.body.code).toBe(404)
      expect(response.body.message).toBe('文件不存在')
    })

    test('应该拒绝无效的文件名', async () => {
      const response = await client
        .post('/api/uploads').send({ action: 'delete' })
        .send({ filename: '../../../etc/passwd' })
        .expect(400)
      
      expect(response.body.code).toBe(400)
      expect(response.body.message).toBe('无效的文件名格式')
    })
  })

  afterEach(() => {
    const { uploadsDir } = require('../config/paths')
    for (const category of ['images', 'texts', 'documents', 'others']) {
      fs.rmSync(path.join(uploadsDir, category, String(user._id)), { recursive: true, force: true })
    }
  })
})
