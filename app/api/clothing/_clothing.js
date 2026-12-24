import { failure } from '@/utils/endpoint'

export function validateId(ctx) {
  if (!/^[a-fA-F0-9]{24}$/.test(ctx.data.id)) return failure('服装 ID 无效', 400)
}
