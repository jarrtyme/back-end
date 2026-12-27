import ownedFile from '@/utils/ownedFile'
import { actions, authenticated, success, failure } from '@/utils/endpoint'
import fs from 'fs'
import { getRelativePath, receiveFiles } from '@/utils/upload'
import { cleanFilePath } from '@/utils/urlUtils'
import { validateAndResolvePath, validateFilename } from '@/utils/pathValidator'
import { publicDir, uploadsDir } from '@/config/paths'
import path from 'path'
import { getFileType } from '@/utils/fileTypeUtils'
import { addFileUrl } from '@/utils/fileUrl'
import FileListService from './service'
import GroupService from '../media/groupService'
import MediaModel from '../media/model'

// 分组操作的输入错误与普通接口使用相同响应格式。
const groupAction = handler => authenticated(async ctx => {
  try { return success(await handler(ctx), '操作成功') }
  catch (error) {
    if (error.groupStatus) return failure(error.message, error.groupStatus)
    throw error
  }
})

async function validateUploadGroup(ctx) {
  try {
    ctx.groupId = await GroupService.resolveGroup(ctx.user._id, new URL(ctx.request.url).searchParams.get('groupId'))
  } catch (error) {
    if (error.groupStatus) return failure(error.message, error.groupStatus)
    throw error
  }
}

async function deleteSingleFile(filename, filePath, ownerId) {
  try {
    // 优先使用 filePath（包含分类目录），如果没有则使用 filename
    let targetPath
    if (filePath) {
      // 清理路径：移除可能的 /api 前缀和查询参数
      let cleanPath = cleanFilePath(filePath)

      // 验证并解析路径（使用工具函数）
      const pathResult = validateAndResolvePath(cleanPath, publicDir, {
        requireUploadsPrefix: true,
        requireCategory: true
      })

      if (!pathResult.valid) {
        return {
          success: false,
          status: 400,
          error: pathResult.error || '无效的文件路径'
        }
      }

      targetPath = pathResult.absolutePath
    } else if (filename) {
      // 如果只提供文件名，需要在所有分类目录中查找
      // 验证文件名格式（使用工具函数）
      const filenameValidation = validateFilename(filename)
      if (!filenameValidation.valid) {
        return {
          success: false,
          status: 400,
          error: filenameValidation.error || '无效的文件名'
        }
      }

      // 如果只提供文件名，在所有分类目录中查找文件
      const categories = ['images', 'videos', 'documents', 'archives', 'texts', 'others']
      let found = false
      for (const category of categories) {
        const categoryPath = path.join(uploadsDir, category, String(ownerId), filename)
        if (fs.existsSync(categoryPath)) {
          targetPath = categoryPath
          found = true
          break
        }
      }

      if (!found) {
        return { success: false, status: 404, error: '文件不存在' }
      }
    } else {
      return {
        success: false,
        status: 400,
        error: '文件名或文件路径不能为空'
      }
    }

    // 如果已经有 targetPath，直接删除
    if (targetPath) {
      if (!ownedFile(targetPath, ownerId) || !fs.existsSync(targetPath)) {
        return {
          success: false,
          status: 404,
          error: '文件不存在',
          path: targetPath
        }
      }
      fs.unlinkSync(targetPath)
      const url = getRelativePath(targetPath)
      await MediaModel.deleteMany({ ownerId, url: { $in: [url, url.slice(1)] } })
      return {
        success: true,
        path: targetPath
      }
    } else {
      // 如果没有 targetPath，说明只提供了文件名，已经在循环中处理
      return {
        success: false,
        status: 400,
        error: '文件名或文件路径不能为空'
      }
    }
  } catch (error) {
    console.error('删除文件失败:', error)
    return {
      success: false,
      status: 500,
      error: '删除文件失败: ' + error.message
    }
  }
}

export const POST = actions({
  groupList: groupAction(ctx => GroupService.list(ctx.user._id)),
  groupCreate: groupAction(ctx => GroupService.create(ctx.user._id, ctx.data.name)),
  groupRename: groupAction(ctx => GroupService.rename(ctx.user._id, ctx.data.id, ctx.data.name)),
  groupDelete: groupAction(ctx => GroupService.remove(ctx.user._id, ctx.data.id)),
  groupMove: groupAction(ctx => GroupService.move(ctx.user._id, ctx.data.paths, ctx.data.groupId)),

  saveContent: authenticated(async (ctx) => {
    try {
      const { filePath, content } = ctx.data

      if (!filePath) {
        return failure('文件路径不能为空', 400)
      }

      if (content === undefined || content === null) {
        return failure('文件内容不能为空', 400)
      }

      // 清理路径：移除可能的 /api 前缀和查询参数
      let cleanPath = cleanFilePath(filePath)

      // 验证并解析路径（允许分类目录，但不强制要求）
      const pathResult = validateAndResolvePath(cleanPath, publicDir, {
        requireUploadsPrefix: true,
        requireCategory: false
      })

      if (!pathResult.valid) {
        return failure(pathResult.error || '无效的文件路径', 400)
      }

      const absolutePath = pathResult.absolutePath

      if (!ownedFile(absolutePath, ctx.user._id) || !fs.existsSync(absolutePath)) {
        return failure('文件不存在', 404)
      }
      if (typeof content !== 'string' || !/\.(md|markdown|txt)$/i.test(absolutePath)) {
        return failure('仅支持编辑文本和 Markdown 文件', 400)
      }
      await fs.promises.writeFile(absolutePath, content, 'utf8')

      // 获取文件信息
      const stats = fs.statSync(absolutePath)
      const relativePath = getRelativePath(absolutePath)

      return success(
        {
          path: relativePath,
          size: stats.size,
          updatedAt: stats.mtime
        },
        '文件保存成功'
      )
    } catch (error) {
      console.error('保存文件内容失败:', error)
      return failure('保存文件内容失败: ' + error.message, 500)
    }
  }),

  list: authenticated(async (ctx) => {
    try {
      const { page = 1, limit = 10, fileType, description } = ctx.data
      const groupId = await GroupService.filter(ctx.user._id, ctx.data.groupId)

      // 使用文件列表服务获取文件列表
      const result = await FileListService.getFileList({
        ownerId: ctx.user._id,
        page,
        limit,
        fileType,
        description,
        groupId
      })

      // 添加完整 URL
      return success({ ...result, list: addFileUrl(result.list, ctx.request) }, '获取文件列表成功')
    } catch (error) {
      if (error.groupStatus) return failure(error.message, error.groupStatus)
      console.error('获取文件列表错误:', error)
      return failure('获取文件列表失败', 500)
    }
  }),

  upload: authenticated(validateUploadGroup, receiveFiles, async (ctx) => {
    try {
      if (!ctx.files || ctx.files.length === 0) {
        return failure('请选择要上传的文件', 400)
      }

      // 处理上传的文件
      const uploadedFiles = ctx.files.map((file) => {
        // 获取文件的相对路径（包含分类目录）
        const relativePath = getRelativePath(file.path)

        return {
          originalName: file.originalname,
          filename: file.filename,
          path: relativePath, // 包含分类目录的路径，如 /uploads/images/xxx.jpg
          size: file.size,
          mimetype: file.mimetype,
          fileType: getFileType(file.mimetype),
          uploadTime: new Date().toISOString()
        }
      })

      if (ctx.groupId) {
        await GroupService.move(ctx.user._id, uploadedFiles.map(file => file.path), String(ctx.groupId))
        uploadedFiles.forEach(file => { file.groupId = ctx.groupId })
      }

      // 添加完整 URL（传入 req 以自动匹配协议）
      const filesWithUrl = addFileUrl(uploadedFiles, ctx.request)

      // 按文件类型分组统计
      const fileTypeCount = uploadedFiles.reduce((acc, file) => {
        acc[file.fileType] = (acc[file.fileType] || 0) + 1
        return acc
      }, {})

      // 如果只有一个文件，返回单个文件对象
      if (uploadedFiles.length === 1) {
        return success(filesWithUrl[0], '文件上传成功')
      }

      // 多个文件返回数组
      return success(
        {
          files: filesWithUrl,
          count: uploadedFiles.length,
          totalSize: uploadedFiles.reduce((sum, file) => sum + file.size, 0),
          typeCount: fileTypeCount
        },
        `成功上传 ${uploadedFiles.length} 个文件`
      )
    } catch (error) {
      // 分组写入失败时回收本次上传的新文件及记录，避免误报成功。
      if (ctx.groupId && ctx.files?.length) {
        await Promise.allSettled([
          MediaModel.deleteMany({ ownerId: ctx.user._id, url: { $in: ctx.files.map(file => getRelativePath(file.path)) } }),
          ...ctx.files.map(file => fs.promises.unlink(file.path))
        ])
      }
      if (error.groupStatus) return failure(error.message, error.groupStatus)
      console.error('文件上传错误:', error)
      return failure('文件上传失败', 500)
    }
  }),

  delete: authenticated(async (ctx) => {
    try {
      const { filename, filePath, files } = ctx.data

      // 批量删除模式
      if (files && Array.isArray(files) && files.length > 0) {
        const results = []
        const errors = []

        for (const [index, file] of files.entries()) {
          try {
            const { filename: itemFilename, filePath: itemFilePath } = file
            const deleteResult = await deleteSingleFile(itemFilename, itemFilePath, ctx.user._id)
            if (deleteResult.success) {
              results.push({
                index,
                filename: itemFilename || path.basename(itemFilePath),
                success: true
              })
            } else {
              errors.push({
                index,
                filename: itemFilename || path.basename(itemFilePath),
                error: deleteResult.error
              })
            }
          } catch (error) {
            errors.push({
              index,
              filename: file.filename || 'unknown',
              error: error.message
            })
          }
        }

        const statusCode = errors.length === 0 ? 200 : 207 // 207 = Multi-Status
        return success(
          {
            success: results,
            failed: errors,
            total: files.length,
            successCount: results.length,
            failCount: errors.length
          },
          `批量删除完成：成功 ${results.length} 个，失败 ${errors.length} 个`,
          statusCode
        )
      }

      // 单个删除模式
      const deleteResult = await deleteSingleFile(filename, filePath, ctx.user._id)
      if (deleteResult.success) {
        return success(
          {
            filename: filename || path.basename(filePath),
            path: deleteResult.path
          },
          '文件删除成功'
        )
      } else {
        return failure(deleteResult.error, deleteResult.status || 404)
      }
    } catch (error) {
      console.error('删除文件失败:', error)
      return failure('删除文件失败: ' + error.message, 500)
    }
  })
})
