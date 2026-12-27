const Site = require('./model')
const Page = require('../pages/model')

async function navigation(ownerId, pageId) {
  const site = await Site.findOne({ ownerId, 'items.pageId': pageId }).lean()
  if (!site) return null
  const pages = await Page.find({
    ownerId, _id: { $in: site.items.map(item => item.pageId) },
    isPublished: true, isActive: true
  }).select('_id').lean()
  const live = new Set(pages.map(page => page._id))
  return {
    name: site.name,
    showDesktopNav: site.showDesktopNav ?? true,
    showMobileNav: site.showMobileNav ?? true,
    mobileNavHeight: site.mobileNavHeight ?? 44,
    homeId: live.has(site.items[0].pageId) ? site.items[0].pageId : null,
    items: site.items.filter(item => live.has(item.pageId))
  }
}

async function domainHome(request) {
  const host = (request.headers.get('host') || '').split(':')[0].toLowerCase()
  const domain = host === 'www.wulalaluo.top' ? 'wulalaluo.top' : host
  if (domain !== 'wulalaluo.top' && !(process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1'].includes(host))) return null
  const site = await Site.findOne({ domain: 'wulalaluo.top' }).select('items ownerId').lean()
  return site?.items[0] ? { id: site.items[0].pageId, ownerId: site.ownerId } : null
}

module.exports = { navigation, domainHome }
