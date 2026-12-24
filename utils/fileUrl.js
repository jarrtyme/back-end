// 站内上传统一走 Next.js 的 /api/uploads，外部文件地址保持不变。
function getFileUrl(filePath, req) {
  if (!filePath || /^https?:\/\//i.test(filePath)) return filePath || ''
  const path = filePath.startsWith('/') ? filePath : '/' + filePath
  const host = req?.headers.get('host')
  const base = host ? (req.headers.get('x-forwarded-proto') === 'https' ? 'https' : new URL(req.url).protocol.slice(0,-1)) + '://' + host + '/api' : (process.env.FILE_BASE_URL || '').replace(/\/$/, '')
  return base + (base.endsWith('/api') && path.startsWith('/api/') ? path.slice(4) : path)
}

/**
 * 批量处理文件对象，添加完整 URL
 * @param {Object|Array} fileData - 文件对象或文件对象数组
 * @param {object} req - Next.js 请求对象（可选，用于自动获取协议和主机）
 * @returns {Object|Array} 添加了 url 字段的文件对象或数组
 */
function addFileUrl(fileData, req = null) {
  if (Array.isArray(fileData)) {
    return fileData.map(file => addFileUrl(file, req))
  }

  if (typeof fileData?.toObject === 'function') fileData = fileData.toObject()
  if (fileData && typeof fileData === 'object') {
    // 如果已经有完整的URL（以http://或https://开头），直接返回
    if (
      fileData.url &&
      (fileData.url.startsWith('http://') || fileData.url.startsWith('https://'))
    ) {
      return fileData
    }
    // 优先使用 path 或已有的 url，如果没有则根据 filename 生成 path
    const filePath =
      fileData.path || fileData.url || (fileData.filename ? `/uploads/${fileData.filename}` : '')
    return {
      ...fileData,
      url: getFileUrl(filePath, req)
    }
  }

  return fileData
}

module.exports = {
  getFileUrl,
  addFileUrl
}
