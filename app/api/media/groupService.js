const mongoose = require('mongoose')
const path = require('node:path')
const { lstat } = require('node:fs/promises')
const Group = require('./groupModel')
const Media = require('./model')
const ownedFile = require('../../../utils/ownedFile')
const { normalizeUrlForStorage } = require('../../../utils/urlUtils')
const { validateAndResolvePath } = require('../../../utils/pathValidator')
const { publicDir } = require('../../../config/paths')
const { getMimeType, getFileTypeFromCategory } = require('../../../utils/fileTypeUtils')

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { groupStatus: status })
}

function groupName(value) {
  if (typeof value !== 'string') fail('请输入分组名称')
  const name = value.trim()
  if (!name || name.length > 60 || ['全部', '全部分组', '未分组'].includes(name)) {
    fail('分组名称须为 1–60 字，且不能使用系统分组名称')
  }
  return { name, nameKey: name.toLocaleLowerCase() }
}

async function resolveGroup(ownerId, id) {
  if (id === null || id === undefined || id === '') return null
  if (typeof id !== 'string' || !mongoose.isObjectIdOrHexString(id)) fail('无效的分组编号')
  const group = await Group.findOne({ _id: id, ownerId }).lean()
  if (!group) fail('分组不存在', 404)
  return group._id
}

// undefined 表示全部，null 表示未分组（包括旧记录）。
async function filter(ownerId, value) {
  if (value === undefined || value === '' || value === 'all') return undefined
  if (value === null || value === 'ungrouped') return null
  return resolveGroup(ownerId, value)
}

async function list(ownerId) {
  return Group.find({ ownerId }).sort({ name: 1, _id: 1 }).select('_id name').lean()
}

async function create(ownerId, name) {
  try {
    await Group.init()
    return await Group.create({ ownerId, ...groupName(name) })
  } catch (error) {
    if (error.code === 11000) fail('分组名称已存在', 409)
    throw error
  }
}

async function rename(ownerId, id, name) {
  const groupId = await resolveGroup(ownerId, id)
  if (!groupId) fail('请选择分组')
  try {
    const result = await Group.findOneAndUpdate({ _id: groupId, ownerId }, groupName(name), { new: true, runValidators: true })
    if (!result) fail('分组不存在', 404)
    return result
  } catch (error) {
    if (error.code === 11000) fail('分组名称已存在', 409)
    throw error
  }
}

async function remove(ownerId, id) {
  const groupId = await resolveGroup(ownerId, id)
  if (!groupId) fail('请选择分组')
  const deleted = await Group.findOneAndDelete({ _id: groupId, ownerId })
  if (!deleted) fail('分组不存在', 404)
  // 仅清除分组关系，不删除素材或描述。
  await Media.updateMany({ ownerId, groupId }, { $set: { groupId: null } })
  return { _id: groupId }
}

async function readOwnedFile(ownerId, input) {
  if (typeof input !== 'string') fail('素材路径无效')
  const url = normalizeUrlForStorage(input)
  const result = validateAndResolvePath(url, publicDir, { requireCategory: true })
  if (!result.valid || !ownedFile(result.absolutePath, ownerId)) fail('素材不存在', 404)
  let stats
  try { stats = await lstat(result.absolutePath) } catch (error) {
    if (error.code === 'ENOENT') fail('素材不存在', 404)
    throw error
  }
  if (!stats.isFile()) fail('素材不存在', 404)
  const filename = path.basename(result.absolutePath)
  return {
    url, filename, size: stats.size,
    type: getFileTypeFromCategory(url.split('/')[2]),
    mimetype: getMimeType(path.extname(filename))
  }
}

async function move(ownerId, paths, id) {
  if (!Array.isArray(paths) || !paths.length || paths.length > 200 || id === undefined) {
    fail('请选择 1–200 个素材及目标分组')
  }
  const groupId = await resolveGroup(ownerId, id)
  // 全部路径先校验，避免混入其他账号或不存在的素材导致部分移动。
  const files = await Promise.all([...new Set(paths)].map(input => readOwnedFile(ownerId, input)))
  for (const file of files) {
    await Media.findOneAndUpdate(
      { ownerId, url: { $in: [file.url, file.url.slice(1)] } },
      { $set: { groupId }, ...(groupId ? { $setOnInsert: { ...file, ownerId, isAddedToLibrary: true } } : {}) },
      { upsert: Boolean(groupId), new: true, runValidators: true, setDefaultsOnInsert: true }
    )
  }
  // 与删除分组并发时，避免遗留不存在的分组编号。
  if (groupId && !await Group.exists({ _id: groupId, ownerId })) {
    await Media.updateMany({ ownerId, groupId }, { $set: { groupId: null } })
    fail('分组已删除，请重新选择', 409)
  }
  return { count: files.length, groupId }
}

module.exports = { list, create, rename, remove, move, resolveGroup, filter }
