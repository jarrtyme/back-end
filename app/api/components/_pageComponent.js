import { failure } from '@/utils/endpoint'
import { validId } from '@/app/api/pages/layoutService'

export const validate = (ctx) => {
  const { id, ids } = ctx.data
  if ((id !== undefined && !validId(id)) || (ids !== undefined && (!Array.isArray(ids) || !ids.every(validId)))) {
    return failure('组件 ID 无效', 400)
  }
}
