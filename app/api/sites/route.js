import { actions, authenticated, requireSuperAdmin, success, failure } from '@/utils/endpoint'
import Site from './model'
import Page from '../pages/model'
import { validPageId } from '@/utils/pageId'
import { validId } from '../pages/layoutService'

export const POST = actions({
  bindDomain: authenticated(requireSuperAdmin, async ({ user, data }) => {
    if (!validId(data.id)) return failure('站点编号无效', 400)
    const site = await Site.findOne({ ownerId: user._id, _id: data.id })
    if (!site) return failure('站点不存在', 404)
    if (!await Page.exists({ ownerId: user._id, _id: site.items[0].pageId, isPublished: true, isActive: true })) {
      return failure('请先发布并启用首页', 400)
    }
    site.domain = 'wulalaluo.top'
    try {
      return success(await site.save())
    } catch (error) {
      if (error.code === 11000) return failure('域名已绑定其他站点', 409)
      throw error
    }
  }),

  list: authenticated(async ({ user }) => {
    return success(await Site.find({ ownerId: user._id }).sort({ updatedAt: -1 }).lean())
  }),

  save: authenticated(async ({ user, data }) => {
    const { id, name, items, version, showDesktopNav, showMobileNav, mobileNavHeight } = data
    if ([showDesktopNav, showMobileNav].some(value => value !== undefined && typeof value !== 'boolean')) {
      return failure('导航显示设置无效', 400)
    }
    if (mobileNavHeight !== undefined &&
        (!Number.isInteger(mobileNavHeight) || mobileNavHeight < 44 || mobileNavHeight > 64)) {
      return failure('手机导航高度须为 44 到 64 之间的整数', 400)
    }
    if (typeof name !== 'string' || !name.trim() || name.length > 60 ||
        !Array.isArray(items) || items.length < 1 || items.length > 30 ||
        items.some(item => !validPageId(item?.pageId) || typeof item.label !== 'string' ||
          !item.label.trim() || item.label.length > 32)) return failure('请填写站点名称和有效菜单', 400)
    const ids = items.map(item => item.pageId)
    if (new Set(ids).size !== ids.length) return failure('菜单中不能重复选择页面', 400)
    const ownerId = user._id
    if (await Page.countDocuments({ ownerId, _id: { $in: ids } }) !== ids.length) {
      return failure('请选择自己的页面', 400)
    }
    if (id !== undefined && !validId(id)) return failure('站点编号无效', 400)
    const site = id ? await Site.findOne({ ownerId, _id: id }) : new Site({ ownerId })
    if (!site) return failure('站点不存在', 404)
    if (id && version !== site.__v) return failure('站点已更新，请重新打开', 409)
    site.name = name
    if (showDesktopNav !== undefined) site.showDesktopNav = showDesktopNav
    if (showMobileNav !== undefined) site.showMobileNav = showMobileNav
    if (mobileNavHeight !== undefined) site.mobileNavHeight = mobileNavHeight
    site.items = items.map(({ pageId, label }) => ({ pageId, label }))
    try {
      return success(await site.save())
    } catch (error) {
      if (error.code === 11000) return failure('页面已加入其他站点', 409)
      if (error.name === 'VersionError') return failure('站点已更新，请重新打开', 409)
      throw error
    }
  })
})
