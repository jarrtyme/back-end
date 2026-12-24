// 使用隔离数据库和单独的本地端口，验证真实的 Next.js 生产路由。
const assert = require('node:assert/strict')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const { once } = require('node:events')
const net = require('node:net')

async function test() {
  const socket = net.createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise(resolve => socket.close(resolve))
  const db = await MongoMemoryServer.create()
  const base = 'http://127.0.0.1:' + port
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
    stdio: 'inherit', env: { ...process.env, MONGODB_URI: db.getUri(), JWT_SECRET: 'local-test-only',
      MONGODB_USER: '', MONGODB_PASSWORD: '', NEXT_TELEMETRY_DISABLED: '1' }
  })
  let token = ''
  async function call(resource, action, body = {}, status = 200, guest = false) {
    const headers = { 'Content-Type': 'application/json' }
    if (token && !guest) headers.Authorization = 'Bearer ' + token
    const response = await fetch(base + '/api/' + resource, {
      method: 'POST', headers, body: JSON.stringify({ ...body, action }), signal: AbortSignal.timeout(15000)
    })
    const data = await response.json()
    assert.equal(response.status, status, resource + ' ' + action + ' ' + data.message)
    return data.data
  }
  try {
    for (let n = 0; n < 80; n++) {
      assert.equal(server.exitCode, null)
      const ready = await fetch(base + '/api/me').catch(() => null)
      if (ready) {
        assert.equal(ready.status, 405)
        break
      }
      await delay(150)
    }
    const manifest = require('../.next/server/app-paths-manifest.json')
    const routes = Object.keys(manifest).filter(path => path.startsWith('/api/'))
    assert.ok(routes.length > 0)
    for (const route of routes) {
      assert.ok(!route.includes('['))
      const path = route.slice(0, -6)
      const response = await fetch(base + path, { method: 'OPTIONS', redirect: 'manual' })
      assert.equal(response.status, 204, route)
      assert.deepEqual(response.headers.get('allow').split(/,\s*/).sort(), ['OPTIONS','POST'])
    }
    console.log('已验证 POST 路由', routes.length)
    await call('me', 'profile', {}, 401)
    await call('pages', 'constructor', {}, 400)
    await call('pages', undefined, {}, 400)
    const account = { username: 'apitest', password: 'password123', email: 'api@example.com' }
    await call('users', 'register', account, 201)
    token = (await call('sessions', 'login', account)).token
    const profile = await call('me', 'profile')
    const userId = profile.user.id
    await call('users', 'setRole', { userId, role: 'admin' }, 403)
    await call('users', 'getPermissions', { userId }, 403)
    const { _id: id } = await call('pages', 'create', { name: 'home' })
    assert.match(id, /^YM_[A-Z]{18}$/)
    assert.equal((await call('pages', 'draft', { id })).page._id, id)
    await call('pages', 'saveDraft', { id, revision: 0, blocks: [{inline:{kind:'text',text:'hello'}}] })
    await call('pages', 'publish', { id, revision: 1 })
    assert.equal((await call('public/pages', 'detail', { id }, 200, true))._id, id)
    await call('pages', 'draft', { id }, 401, true)
    assert.equal((await fetch(base + '/api/pages/' + id)).status, 404)
    assert.equal((await call('pages', 'list', { summary:true })).list[0].count, 1)
    assert.equal((await call('me', 'profile', { workspace:true })).workspace.home._id, id)
    await call('pages', 'unpublish', { id, revision:2 })
    await call('public/pages', 'detail', { id }, 404, true)
    await call('pages', 'update', { id, name:'renamed' })
    await call('pages', 'delete', { id })
    for (const resource of ['articles','components','clothing','media']) {
      await call(resource, 'list', { page:1, limit:1 })
    }
    await call('settings','getBasic')
    await call('me','permissions')
    const form = new FormData()
    form.append('files', new Blob(['hello'], { type: 'text/plain' }), 'sample.txt')
    const response = await fetch(base + '/api/uploads', { method: 'POST', body: form, headers: {Authorization:'Bearer ' + token} })
    const file = (await response.json()).data
    assert.ok(file?.path)
    assert.equal(file.url, base + "/api" + file.path)
    try {
      assert.equal(await (await fetch(base + '/api' + file.path)).text(), 'hello')
      const part = await fetch(file.url, { headers: { Range: 'bytes=1-3' } })
      assert.equal(part.status, 206)
      assert.equal(await part.text(), 'ell')
      // Next.js 过滤 Content-Length，使用范围响应验证文件总长度。
      assert.equal(part.headers.get('content-range'), 'bytes 1-3/5')
      const head = await fetch(file.url, { method: 'HEAD' })
      assert.equal(head.status, 200)
      assert.equal(head.headers.get('accept-ranges'), 'bytes')
      assert.equal(await head.text(), '')
      assert.equal((await fetch(file.url, {headers:{Range:'bytes=8-'}})).status, 416)
      assert.equal((await call('uploads','list')).total, 1)
    } finally {
      await call('uploads','delete', { filePath: file.path })
    }
    console.log('Next.js API 集成测试通过')
  } finally {
    server.kill()
    await db.stop()
  }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
