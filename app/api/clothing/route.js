import { escapeRegex } from '@/utils/listQuery'
import { actions, authenticated, success, failure } from '@/utils/endpoint'
import ClothingService from './service'
import { validateId } from './_clothing'

export const POST = actions({
  getPage: authenticated(validateId, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const page = await ClothingService.getBoundPage(id)
      return success(page, 'Bound page retrieved successfully')
    } catch (error) {
      console.error('Error getting bound page:', error)
      return failure(error.message || 'Error getting bound page', 500)
    }
  }),

  bindPage: authenticated(validateId, async (ctx) => {
    try {
      const { id, pageId } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }
      if (!pageId) {
        return failure('Page ID is required', 400)
      }

      const updatedClothing = await ClothingService.bindPage(id, pageId)
      if (!updatedClothing) {
        return failure('Clothing item not found', 404)
      }

      return success(updatedClothing, 'Page bound successfully')
    } catch (error) {
      console.error('Error binding page:', error)
      return failure(error.message || 'Failed to bind page', 500)
    }
  }),

  unbindPage: authenticated(validateId, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const updatedClothing = await ClothingService.unbindPage(id)
      if (!updatedClothing) {
        return failure('Clothing item not found', 404)
      }

      return success(updatedClothing, 'Page unbound successfully')
    } catch (error) {
      console.error('Error unbinding page:', error)
      return failure(error.message || 'Failed to unbind page', 500)
    }
  }),

  restock: authenticated(validateId, async (ctx) => {
    try {
      const { id, quantity } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }
      if (!quantity || quantity <= 0) {
        return failure('Valid quantity is required', 400)
      }

      const restockedClothing = await ClothingService.restock(id, quantity)
      return success(restockedClothing, 'Clothing item restocked successfully')
    } catch (error) {
      console.error('Error restocking clothing item:', error)
      return failure('Failed to restock clothing item', 500)
    }
  }),

  detail: authenticated(validateId, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const clothingItem = await ClothingService.findById(id)
      if (!clothingItem) {
        return failure('Clothing item not found', 404)
      }

      return success(clothingItem, 'Clothing item retrieved successfully')
    } catch (error) {
      console.error('Error finding clothing item by ID:', error)
      return failure('Error finding clothing item by ID', 500)
    }
  }),

  update: authenticated(validateId, async (ctx) => {
    try {
      const { id, ...updateFields } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const updatedClothing = await ClothingService.update(id, updateFields)
      if (!updatedClothing) {
        return failure('Clothing item not found', 404)
      }

      return success(updatedClothing, 'Clothing item updated successfully')
    } catch (error) {
      console.error('Error updating clothing item:', error)
      // 处理货号唯一性约束错误
      if (error.code === 11000 || error.message?.includes('duplicate key')) {
        return failure('货号已存在，请使用其他货号', 400)
      }
      return failure(error.message || 'Failed to update clothing item', 500)
    }
  }),

  delete: authenticated(validateId, async (ctx) => {
    try {
      const { id } = ctx.data
      if (!id) {
        return failure('ID is required', 400)
      }

      const deletedClothing = await ClothingService.remove(id)
      if (!deletedClothing) {
        return failure('Clothing item not found', 404)
      }

      return success(deletedClothing, 'Clothing item deleted successfully')
    } catch (error) {
      console.error('Error deleting clothing item:', error)
      return failure('Failed to delete clothing item', 500)
    }
  }),

  create: authenticated(async (ctx) => {
    try {
      const newClothing = await ClothingService.create(ctx.data)
      return success(newClothing, 'Clothing item created successfully')
    } catch (error) {
      console.error('Error creating clothing item:', error)
      // 处理货号唯一性约束错误
      if (
        error.code === 11000 ||
        error.message?.includes('duplicate key') ||
        error.message?.includes('货号已存在')
      ) {
        return failure('货号已存在，请使用其他货号', 400)
      }
      return failure(error.message || 'Failed to create clothing item', 500)
    }
  }),

  list: authenticated(async (ctx) => {
    const { page = 1, limit = 10, minPurchasePrice, itemNumber, keyword } = ctx.data
    const query = {}
    if (itemNumber) query.itemNumber = itemNumber
    else if (typeof keyword === 'string' && keyword.trim()) {
      query.itemNumber = { $regex: escapeRegex(keyword.trim()), $options: 'i' }
    }
    if (Number.isFinite(minPurchasePrice)) query.purchasePrice = { $gte: minPurchasePrice }
    try {
      const result = await ClothingService.find(query, page, limit)
      return success(result, 'Clothing items retrieved successfully')
    } catch (error) {
      console.error('Error finding clothing items:', error)
      return failure('Error finding clothing items', 500)
    }
  }),

  stats: authenticated(async (ctx) => {
    try {
      const stats = await ClothingService.getInventoryStats()
      return success(stats, 'Inventory statistics retrieved successfully')
    } catch (error) {
      console.error('Error getting inventory stats:', error)
      return failure('Error getting inventory statistics', 500)
    }
  })
})
