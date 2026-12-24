import { open, realpath } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { Readable } from 'node:stream'
import mime from 'mime-types'
import paths from '@/config/paths'

function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '')
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return { start, end }
}

export async function GET(request) {
  const url = new URL(request.url)
  const prefix = '/api/uploads/'
  const missing = () => new Response(null, { status: 404 })
  let parts
  try {
    // URL 路径逐段解码，查询参数已由 URLSearchParams 解码。
    parts = url.pathname.startsWith(prefix)
      ? url.pathname.slice(prefix.length).split('/').map(decodeURIComponent)
      : (url.searchParams.get('path') || '').split('/')
  } catch {
    return missing()
  }
  if (!parts?.length || parts.some(part => !part || part.startsWith('.') || /[/\\\0]/.test(part))) return missing()
  let file
  try {
    const root = await realpath(paths.uploadsDir)
    const filename = await realpath(join(root, ...parts))
    if (!filename.startsWith(root + sep)) return missing()
    file = await open(filename)
    const stat = await file.stat()
    if (!stat.isFile()) return missing()
    const { size } = stat
    const headers = new Headers({
      'Accept-Ranges': 'bytes',
      'Last-Modified': stat.mtime.toUTCString(),
      'Content-Type': mime.contentType(mime.lookup(filename)) || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    })
    const range = byteRange(request.headers.get('range'), size)
    if (range) {
      const { start, end } = range
      if (start > end || start >= size) {
        headers.set('Content-Range', 'bytes */' + size)
        return new Response(null, { status: 416, headers })
      }
      headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
    }
    headers.set('Content-Length', String(range ? range.end - range.start + 1 : size))
    const init = { status: range ? 206 : 200, headers }
    if (request.method === 'HEAD') return new Response(null, init)
    const stream = file.createReadStream(range || {})
    file = null // 文件句柄由流关闭
    return new Response(Readable.toWeb(stream), init)
  } catch (error) {
    return ['ENOENT', 'ENOTDIR'].includes(error.code) ? missing() : new Response(null, { status: 500 })
  } finally {
    await file?.close()
  }
}
export const HEAD = GET
