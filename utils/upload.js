const busboy = require('busboy')
const { randomUUID } = require('node:crypto')
const path = require('node:path')
const { mkdirSync, createWriteStream } = require('node:fs')
const { unlink } = require('node:fs/promises')
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises')
const { uploadsDir, publicDir } = require('../config/paths')
const { getFileType } = require('./fileTypeUtils')
const { failure } = require('./response')

const categories = { image: 'images', video: 'videos', document: 'documents', archive: 'archives', text: 'texts', markdown: 'texts' }
const allowed = /^\.(jpeg|jpg|png|gif|webp|bmp|svg|ico|tiff|tif|heic|heif|avif|jfif|jp2|jpx|j2k|j2c|psd|raw|cr2|nef|orf|sr2|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z|tar|gz|txt|csv|json|xml|md|markdown|mp4|webm|ogg|mov|avi|wmv|flv|mkv)$/i

// 直接从 Web Stream 写入磁盘，避免一次性缓冲整批视频。
async function receiveFiles(ctx) {
  if (!ctx.request.headers.get('content-type')?.startsWith('multipart/form-data')) {
    return failure('请选择要上传的文件', 400)
  }
  const files = []
  const writes = []
  let problem
  try {
    if (!ctx.request.body) return failure('请选择要上传的文件', 400)
    const parser = busboy({
      headers: Object.fromEntries(ctx.request.headers),
      defParamCharset: 'utf8',
      limits: { files: 200, fileSize: 100 * 1024 * 1024, fields: 0 }
    })
    parser.on('filesLimit', () => { problem = '文件数量超过限制 (最多200个)' })
    parser.on('file', (field, stream, { filename: originalname, mimeType: mimetype }) => {
      const ext = path.extname(originalname || '')
      if (field !== 'files' || !allowed.test(ext) || problem) {
        problem ||= '请使用 files 字段上传支持的文件类型'
        stream.resume()
        return
      }
      const dir = path.join(uploadsDir, categories[getFileType(mimetype, ext)] || 'others', String(ctx.user._id))
      const filename = path.basename(originalname, ext) + '_' + randomUUID() + ext
      const file = { originalname, filename, mimetype, path: path.join(dir, filename) }
      try {
        mkdirSync(dir, { recursive: true })
        const output = createWriteStream(file.path, { flags: 'wx' })
        files.push(file)
        stream.on('limit', () => { problem = '单文件不能超过 100 MB' })
        writes.push(pipeline(stream, output).then(() => { file.size = output.bytesWritten })
          .catch(() => { problem = '写入文件失败'; parser.destroy(new Error(problem)) }))
      } catch {
        problem = '创建文件失败'
        stream.resume()
      }
    })
    await pipeline(Readable.fromWeb(ctx.request.body), parser)
  } catch {
    problem ||= '上传请求无效'
  }
  await Promise.all(writes)
  if (problem) {
    await Promise.allSettled(files.map(file => unlink(file.path)))
    return failure(problem, 400)
  }
  ctx.files = files
}

const getRelativePath = file => '/' + path.relative(publicDir, file).split(path.sep).join('/')
module.exports = { receiveFiles, getRelativePath }
