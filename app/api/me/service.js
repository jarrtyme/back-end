const Page = require('../pages/model')
const Component = require('../components/model')
const Content = require('../articles/model')
const settings = require('../settings/service')
const { countFiles } = require('../uploads/service')

module.exports = async function getWorkspace(ownerId) {
  const filter = { ownerId }
  const [site, home, pages, pageCount, contentCount, componentCount, fileCount] = await Promise.all([
    settings.get(ownerId, 'basic'),
    Page.findOne({ ownerId, name: 'home' }).select('isPublished isActive').lean(),
    require('../pages/service').summaries(filter, 1, 8),
    Page.countDocuments(filter),
    Content.countDocuments(filter),
    Component.countDocuments(filter),
    countFiles(ownerId)
  ])
  return {
    siteName: site.siteName, siteDescription: site.siteDescription, home, pages,
    totals: { pages: pageCount, content: contentCount, 'page-components': componentCount, upload: fileCount }
  }
}
