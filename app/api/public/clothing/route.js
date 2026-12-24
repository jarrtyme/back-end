import { actions, endpoint, success, failure } from '@/utils/endpoint'
import ClothingService from '@/app/api/clothing/service'
import { validateId } from '@/app/api/clothing/_clothing'

export const POST = actions({
  detail: endpoint(validateId, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const clothingDetail = await ClothingService.getPublicDetail(id)
      return success(clothingDetail, 'Public clothing detail retrieved successfully')
    } catch (error) {
      console.error('Error getting public clothing detail:', error)
      return failure(error.message || 'Error getting public clothing detail', 500)
    }
  })
})
