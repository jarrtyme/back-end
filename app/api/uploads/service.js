const { pagination, escapeRegex } = require('../../../utils/listQuery')
const { readdir, stat } = require('fs/promises')
const path = require('path')
const MediaService = require('../media/service')
const { normalizeUrlForStorage } = require('../../../utils/urlUtils')
const { uploadsDir } = require('../../../config/paths')
const {
  getMimeType,
  getFileTypeFromCategory
} = require('../../../utils/fileTypeUtils')

const categories = ['images', 'videos', 'documents', 'archives', 'texts', 'others']

async function categoryFiles(category, ownerId) {
  const directory = path.join(uploadsDir, category, String(ownerId))
  try {
    const entries = await readdir(directory, { withFileTypes: true })
    return entries.filter(entry => entry.isFile())
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

async function scanCategoryDirectory(category, ownerId) {
  const entries = await categoryFiles(category, ownerId)
  const files = []
  for (const { name: filename } of entries) {
    try {
      const stats = await stat(path.join(uploadsDir, category, String(ownerId), filename))
      files.push({
        filename,
        originalName: filename,
        path: `/uploads/${category}/${ownerId}/${filename}`,
        size: stats.size,
        uploadTime: stats.birthtime.toISOString(),
        lastModified: stats.mtime.toISOString(),
        fileType: getFileTypeFromCategory(category),
        mimetype: getMimeType(path.extname(filename).toLowerCase())
      })
    } catch (error) {
      // 扫描期间文件可能已被删除，继续处理同目录下的其他文件。
      if (error.code !== 'ENOENT') throw error
    }
  }
  return files
}

async function filterByDescription(files, description, ownerId) {
  if (!description || !description.trim()) {
    return files
  }

  try {
    const keywords = description
      .split('|')
      .map((k) => k.trim())
      .filter((k) => k.length > 0)

    if (keywords.length === 0) {
      return files
    }

    const query = {
      ownerId,
      $or: keywords.map(keyword => ({
        'descriptions.text': { $regex: escapeRegex(keyword), $options: 'i' }
      }))
    }
    const urls = await MediaService.findUrls(query)
    const matches = new Set(urls.map(normalizeUrlForStorage))
    return files.filter(file => matches.has(normalizeUrlForStorage(file.path)))
  } catch (error) {
    throw new Error('描述查询失败', { cause: error })
  }
}

/**
 * 获取媒体库信息映射
 */
async function getMediaInfoMap(filePaths, ownerId) {
  const mediaMap = new Map()
  if (!filePaths.length) return mediaMap
  const urls = filePaths.flatMap(file => {
    const url = normalizeUrlForStorage(file)
    return [url, url.slice(1)]
  })
  const records = await MediaService.find({ ownerId, url: { $in: urls } }, 1, 1000)
  for (const media of records) {
    mediaMap.set(normalizeUrlForStorage(media.url), media)
  }
  return mediaMap
}

/**
 * 获取文件列表
 * @param {Object} options - 查询选项
 * @param {number} options.page - 页码
 * @param {number} options.limit - 每页数量
 * @param {string} options.fileType - 文件类型筛选
 * @param {string} options.description - 描述搜索关键字
 * @returns {Promise<Object>} 文件列表结果
 */
async function getFileList(options = {}) {
  const { ownerId, page = 1, limit = 10, fileType, description, groupId } = options
  const { pageNum, limitNum } = pagination(page, limit)

  const type = typeof fileType === 'string' ? fileType.trim() : ''
  const selected = categories.filter(category => {
    const categoryType = getFileTypeFromCategory(category)
    if (type === 'media') return ['image', 'video'].includes(categoryType)
    if (type === 'non-media') return !['image', 'video'].includes(categoryType)
    return !type || type === categoryType
  })
  const results = await Promise.all(selected.map(category => scanCategoryDirectory(category, ownerId)))
  let filteredFiles = results.flat()

  // 描述筛选
  if (description && description.trim()) {
    filteredFiles = await filterByDescription(filteredFiles, description, ownerId)
  }

  // 分组筛选必须在分页和统计之前，未分组也包含没有媒体记录的旧文件。
  if (groupId !== undefined) {
    const urls = await MediaService.findUrls({ ownerId, groupId: groupId === null ? { $ne: null } : groupId })
    const matches = new Set(urls.map(normalizeUrlForStorage))
    filteredFiles = filteredFiles.filter(file => matches.has(normalizeUrlForStorage(file.path)) !== (groupId === null))
  }

  filteredFiles.sort((a, b) => b.uploadTime.localeCompare(a.uploadTime) || a.path.localeCompare(b.path))

  // 计算分页
  const total = filteredFiles.length
  const pages = Math.ceil(total / limitNum)
  const skip = (pageNum - 1) * limitNum
  const paginatedFiles = filteredFiles.slice(skip, skip + limitNum)

  // 获取媒体库信息（只查询当前页的文件）
  const filePaths = paginatedFiles.map((file) => file.path || '')
  const mediaMap = await getMediaInfoMap(filePaths, ownerId)

  // 为每个文件添加媒体库信息
  const filesWithMediaInfo = paginatedFiles.map((file) => {
    const mediaInfo = mediaMap.get(normalizeUrlForStorage(file.path))
    return {
      ...file,
      mediaId: mediaInfo?._id?.toString() ?? null,
      groupId: mediaInfo?.groupId?.toString() ?? null,
      isAddedToLibrary: mediaInfo ? mediaInfo.isAddedToLibrary ?? true : false,
      descriptions: mediaInfo?.descriptions || []
    }
  })

  return {
    list: filesWithMediaInfo,
    total,
    page: pageNum,
    limit: limitNum,
    pages,
    totalSize: filteredFiles.reduce((sum, file) => sum + file.size, 0)
  }
}

async function countFiles(ownerId) {
  const groups = await Promise.all(categories.map(category => categoryFiles(category, ownerId)))
  return groups.reduce((total, group) => total + group.length, 0)
}

module.exports = {
  countFiles,
  getFileList
}
