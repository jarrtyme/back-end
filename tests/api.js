// 通过真实的 App Router 导出调用 Web Request/Response，不另外注册测试接口。
const { readdirSync } = require('node:fs')
const { join } = require('node:path')
const { Readable } = require('node:stream')
const root = join(__dirname, '../app/api')
const routes = new Map(readdirSync(root, { recursive: true })
  .map(name => name.replaceAll('\\', '/'))
  .filter(name => name.endsWith('/route.js'))
  .map(file => ['/api/' + file.slice(0, -9), require(join(root, file)).POST]))

module.exports = async function api(req, res) {
  try {
    const url = new URL(req.url, 'http://' + req.headers.host)
    const handler = routes.get(url.pathname)
    if (!handler) return res.writeHead(404).end()
    if (req.method !== 'POST') return res.writeHead(405).end()
    const body = req.headers['content-length'] > 0 || req.headers['transfer-encoding']
      ? Readable.toWeb(req) : undefined
    const request = new Request(url, { method: req.method, headers: req.headers, body, duplex: 'half' })
    const response = await handler(request)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    console.error(error)
    res.writeHead(500).end()
  }
}
