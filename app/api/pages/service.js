const Settings = require('../settings/model')
const { navigation } = require('../sites/service')
const PageModel = require('./model')
const { renderPages } = require('./layoutService')
const { validPageId } = require('../../../utils/pageId')

/**
 * 统一处理组件数据，确保所有组件都有 link 字段
 * @param {Array} components - 组件数组
 * @returns {Array} 处理后的组件数组
 */
function normalizeComponents(components) {
  if (!components || !Array.isArray(components)) {
    return []
  }
  return components.map((component) => {
    // 确保 link 字段存在，如果不存在或为 null/undefined，设置为空字符串
    if (component.link === undefined || component.link === null) {
      component.link = ''
    }
    return component
  })
}

// 创建页面
const create = async (data) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await PageModel.create(data)
    } catch (error) {
      if (attempt >= 4 || error.code !== 11000 || !error.keyPattern?._id) throw error
    }
  }
}

// 查询页面列表（支持分页和条件查询）
const find = async (query = {}, page = 1, limit = 10) => {
  try {
    const skip = (page - 1) * limit
    const docs = await PageModel.find(query)
      .populate({ path: 'componentIds', match: { ownerId: query.ownerId }, select: '_id name displayType isActive' }) // 填充组件信息，包含 _id 以确保格式一致
      .skip(skip)
      .limit(limit)
      .sort({ order: 1, createdAt: -1 }) // 按排序顺序和创建时间排序
      .lean() // 返回纯对象，提高性能
      .maxTimeMS(30000) // 30秒超时
      .exec()
    return docs
  } catch (error) {
    console.error('Error finding pages:', error)
    throw new Error('Error finding pages')
  }
}

// 管理列表只需要元数据和组件数量，不展开完整布局。
function summaries(filter, page, limit) {
  return PageModel.aggregate([
    { $match: filter },
    { $sort: { order: 1, createdAt: -1, _id: -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit },
    { $project: {
      name: 1, description: 1, createdAt: 1, order: 1, revision: 1, isPublished: 1, isActive: 1,
      count: { $size: { $ifNull: ['$blocks', []] } }
    } }
  ]).option({ maxTimeMS: 30000 })
}

// 获取总数
const count = async (query = {}) => {
  try {
    return await PageModel.countDocuments(query)
      .maxTimeMS(30000) // 30秒超时
      .exec()
  } catch (error) {
    console.error('Error counting pages:', error)
    throw new Error('Error counting pages')
  }
}

// 根据ID查询单个页面
const findById = async (id, ownerId) => {
  try {
    const doc = await PageModel.findOne({ _id: id, ownerId })
      .populate({ path: 'componentIds', match: { ownerId } }) // 填充完整组件信息
      .lean() // 返回纯对象，与 find 保持一致

    // 统一处理组件数据，确保所有组件都有 link 字段
    if (doc && doc.componentIds) {
      doc.componentIds = normalizeComponents(doc.componentIds)
    }

    return doc
  } catch (error) {
    console.error('Error finding page by ID:', error)
    throw new Error('Error finding page by ID')
  }
}

// 更新页面信息
const update = async (pageId, updateFields, ownerId, revision) => {
  return PageModel.findOneAndUpdate(
    { _id: pageId, ownerId, ...(revision === undefined ? {} : { revision }) },
    { $set: updateFields, $inc: { revision: 1 } },
    { new: true, runValidators: true }
  ).lean()
}

const remove = async (id, ownerId) => {
  try {
    const deletedDoc = await PageModel.findOneAndDelete({ _id: id, ownerId })
    return deletedDoc
  } catch (error) {
    console.error('Error deleting page:', error)
    throw error
  }
}

// 批量删除页面
const batchRemove = async (ids, ownerId) => {
  try {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('IDs array is required and cannot be empty')
    }

    const results = []
    const errors = []

    for (const id of ids) {
      try {
        const deletedDoc = await remove(id, ownerId)
        if (deletedDoc) {
          results.push({
            id,
            success: true
          })
        } else {
          errors.push({
            id,
            error: 'Page not found'
          })
        }
      } catch (error) {
        errors.push({
          id,
          error: error.message
        })
      }
    }

    return {
      success: results,
      failed: errors,
      total: ids.length,
      successCount: results.length,
      failCount: errors.length
    }
  } catch (error) {
    console.error('Error batch deleting pages:', error)
    throw new Error('Error batch deleting pages: ' + error.message)
  }
}

// 查询已发布的页面（公开访问，无需鉴权）
const findPublic = async (query = {}, page = 1, limit = 10) => {
  try {
    const publicQuery = {
      ...query,
      isPublished: true,
      isActive: true
    }
    const skip = (page - 1) * limit
    const docs = await PageModel.find(publicQuery)
      .populate({ path: 'componentIds', match: page => ({ ownerId: page.ownerId, isActive: true }) }) // 填充完整组件信息
      .skip(skip)
      .limit(limit)
      .sort({ order: 1, createdAt: -1 })
      .lean()
      .maxTimeMS(30000)
      .exec()

    // 统一处理组件数据，确保所有组件都有 link 字段
    docs.forEach((doc) => {
      if (doc && doc.componentIds) {
        doc.componentIds = normalizeComponents(doc.componentIds)
      }
    })

    return await renderPages(docs)
  } catch (error) {
    console.error('Error finding public pages:', error)
    throw new Error('Error finding public pages')
  }
}

// 公开页面使用 YM 主键；站点根目录按账号读取首页。
const findPublicById = async (id, ownerId) => {
  try {
    const query = { isPublished: true, isActive: true }
    if (ownerId) query.ownerId = ownerId
    if (validPageId(id)) query._id = id
    else if (id === 'home' && ownerId) query.name = 'home'
    else return null

    const doc = await PageModel.findOne(query)
      .populate({ path: 'componentIds', match: page => ({ ownerId: page.ownerId, isActive: true }) }) // 填充完整组件信息
      .lean()

    // 统一处理组件数据，确保所有组件都有 link 字段
    if (doc && doc.componentIds) {
      doc.componentIds = normalizeComponents(doc.componentIds)
    }

    if (doc) {
      await renderPages([doc])
      const settings = await Settings.findOne({ ownerId: doc.ownerId }).select('basic').lean()
      if (settings) doc.site = settings.basic
      doc.navigation = await navigation(doc.ownerId, doc._id)
    }
    return doc
  } catch (error) {
    console.error('Error finding public page by ID or name:', error)
    throw new Error('Error finding public page by ID or name')
  }
}

module.exports = {
  summaries,
  create,
  find,
  count,
  findById,
  update,
  remove,
  batchRemove,
  findPublic,
  findPublicById
}
