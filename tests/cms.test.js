const request = require('supertest')
const app = require('./api')
const User = require('../app/api/users/model')
const Component = require('../app/api/components/model')
const Page = require('../app/api/pages/model')
const { generateToken } = require('../utils/session')

let token, ownerId
function call(url, action, data = {}, status = 200, guest = false) {
  const req = request(app).post('/api' + url)
  if (!guest) req.set('Authorization', 'Bearer ' + token)
  return req.send({ ...data, action }).expect(status).then(r => r.body.data)
}

beforeEach(async () => {
  const admin = await User.create({ username: 'editor', email: 'editor@example.com', password: 'password123', role: 'admin' })
  ownerId = String(admin._id)
  token = generateToken(admin)
})

test('日记按日期筛选，公开接口只返回已发布快照', async () => {
  const draft = { title: '旅行', markdown: '第一天', diaryDate: '2026-02-28' }
  await call('/articles', 'create', { ...draft, diaryDate: '2026-02-29' }, 400)
  const { _id: id } = await call('/articles', 'create', draft)
  expect((await call('/articles', 'list')).total).toBe(0)
  expect((await call('/articles', 'list', { diary: true, diaryDate: draft.diaryDate })).total).toBe(1)
  await call('/public/articles', 'detail', { id }, 404, true)
  await call('/articles', 'publish', { id })
  await call('/articles', 'update', { ...draft, id, diaryDate: '2026-03-01', markdown: '私密修改' })
  expect(await call('/public/articles', 'detail', { id }, 200, true)).toMatchObject(draft)
  await call('/articles', 'unpublish', { id })
  await call('/public/articles', 'detail', { id }, 404, true)
})

test('拖拽、重复组件、版本冲突、草稿隔离、发布和下线', async () => {
  const { _id: id } = await call('/pages', 'create', { name: 'home' })
  const component = await Component.create({ ownerId, name: 'banner', displayType: 'grid' })
  const componentId = String(component._id)
  const { _id: contentId } = await call('/articles', 'create', { title: 'A', markdown: 'first' })
  await call('/articles', 'publish', { id: contentId })
  await call('/articles', 'update', { id: contentId, title: 'B', markdown: 'draft' })
  const blocks = [{ componentId, props: { columns: 2 }, contentId },
    { componentId, style: { height: 420 } }, { componentId, enabled: false }]
  const saved = await call('/pages', 'saveDraft', { id, blocks, revision: 0 })
  expect(saved.blocks[0]._id).toBeTruthy()
  await call('/pages', 'saveDraft', { id, blocks, revision: 0 }, 409)
  await call('/public/pages', 'detail', { id }, 404, true)
  const preview = await call('/pages', 'preview', { id })
  expect(preview.componentIds).toHaveLength(2)
  expect(preview.componentIds[0].name).toBe('banner')
  await call('/pages', 'publish', { id, revision: 1 })
  await call('/pages', 'saveDraft', { id, revision: 2, blocks: [...saved.blocks].reverse() })
  const live = await call('/public/pages', 'detail', { id: 'home', ownerId }, 200, true)
  expect(live.draftBlocks).toBeUndefined()
  expect(live.componentIds[0].content.markdown).toBe('first')
  expect(live.componentIds[0].props.columns).toBe(2)
  expect(live.componentIds[1].style.height).toBe(420)
  expect((await call('/pages', 'preview', { id })).componentIds[0].instanceId).toBe(saved.blocks[1]._id)
  await call('/pages', 'publish', { id, revision: 3 })
  const list = await call('/public/pages', 'list', { ownerId }, 200, true)
  expect(list.list[0].componentIds[0].instanceId).toBe(saved.blocks[1]._id)
  await call('/articles', 'delete', { id: contentId }, 409)
  await call('/articles', 'unpublish', { id: contentId })
  expect((await call('/public/pages', 'detail', { id }, 200, true)).componentIds).toHaveLength(1)
  await call('/pages', 'unpublish', { id, revision: 4 })
  await call('/public/pages', 'detail', { id }, 404, true)
})

test('已发布布局过滤停用组件，拒绝异常配置', async () => {
  const c = await Component.create({ ownerId, name: 'test', isActive: false })
  const page = await Page.create({ ownerId, name: 'layout', isPublished: true, blocks: [{ componentId: c._id }], componentIds: [c._id] })
  const id = String(page._id)
  expect((await call('/public/pages', 'detail', { id }, 200, true)).componentIds).toEqual([])
  expect((await call('/pages', 'schema')).fields['props.columns'].max).toBe(12)
  const draft = await call('/pages', 'draft', { id })
  expect(draft.blocks).toHaveLength(1)
  for (const props of [{ columns: 20 }, { autoplay: 'false' }, { unknown: 1 }]) {
    await call('/pages', 'saveDraft', { id, revision: 0, blocks: [{ componentId: c._id, props }] }, 400)
  }
  await call('/pages', 'saveDraft', { id, revision: 0, blocks: [] })
  await call('/pages', 'publish', { id, revision: 1 })
})

test('内容草稿和发布内容分离', async () => {
  const { _id: id } = await call('/articles', 'create', { title: 'title', markdown: 'text' })
  await call('/public/articles', 'detail', { id }, 404, true)
  await call('/articles', 'publish', { id })
  await call('/articles', 'update', { id, title: 'changed', markdown: 'new' })
  expect((await call('/public/articles', 'list', { ownerId, title: 'title' }, 200, true)).total).toBe(1)
  expect((await call('/public/articles', 'detail', { id }, 200, true)).markdown).toBe('text')
  await call('/articles', 'unpublish', { id })
  await call('/articles', 'delete', { id })
  await call('/articles', 'detail', { id }, 404)
})

test('页面元数据更新不会覆盖布局或直接改变发布状态', async () => {
  const { _id: id } = await call('/pages', 'create', { name: 'example' })
  const c = await Component.create({ ownerId, name: 'grid' })
  const blocks = [{ componentId: c._id, style: { paddingX: 16 } }]
  await call('/pages', 'saveDraft', { id, revision: 0, blocks })
  await call('/pages', 'publish', { id, revision: 1 })
  await call('/pages', 'update', { id, description: 'new' })
  await call('/pages', 'update', { id, componentIds: [] }, 400)
  await call('/pages', 'update', { id, isPublished: false }, 400)
  const live = await call('/public/pages', 'detail', { id }, 200, true)
  expect(live.componentIds[0].style.paddingX).toBe(16)
  expect(live.description).toBe('new')
})

test('个人账号拥有独立的同名首页、组件、内容和站点设置', async () => {
  const component = await call('/components', 'create', { name: 'grid', displayType: 'grid' })
  const { _id: id } = await call('/pages', 'create', { name: 'home' })
  await call('/pages', 'saveDraft', { id, revision: 0, blocks: [{ componentId: component._id }] })
  await call('/pages', 'publish', { id, revision: 1 })
  const article = await call('/articles', 'create', { title: 'title', markdown: 'private' })
  await call('/settings', 'updateBasic', { siteName: 'editor site' })
  const user = { username: 'reader', email: 'reader@example.com', password: 'password123' }
  await call('/users', 'register', { ...user, role: 'admin' }, 400, true)
  const reader = await User.create(user)
  token = generateToken(reader)
  await call('/pages', 'saveDraft', { id }, 401, true)
  await call('/components', 'create', {}, 401, true)
  await call('/articles', 'publish', { id: article._id }, 401, true)
  expect((await call('/settings', 'getBasic')).siteName).not.toBe('editor site')
  expect((await call('/settings', 'updateBasic', { siteName: 'reader site' })).siteName).toBe('reader site')
  expect((await call('/pages', 'list', { ownerId })).total).toBe(0)
  expect((await call('/articles', 'list', { ownerId })).total).toBe(0)
  await call('/articles', 'publish', { id: article._id, ownerId }, 404)
  await call('/components', 'update', { id: component._id, name: 'other' }, 404)
  await call('/components', 'delete', { id: component._id }, 404)
  await call('/pages', 'create', { name: 'other', componentIds: [component._id] }, 400)
  for (const action of ['detail', 'draft', 'preview', 'publish', 'update', 'delete']) {
    await call('/pages', action, { id, ownerId }, 404)
  }
  const mine = await call('/pages', 'create', { ownerId, name: 'home', isPublished: true })
  await call('/pages', 'saveDraft', { id: mine._id, revision: 0, blocks: [{ componentId: component._id }] }, 400)
  expect(mine.ownerId).toBe(String(reader._id))
  const grid = await call('/components', 'create', { name: 'grid', displayType: 'grid' })
  await call('/pages', 'saveDraft', { id: mine._id, revision: 0, blocks: [{ componentId: grid._id, contentId: article._id }] }, 400)
  const publicHome = await call('/public/pages', 'detail', { id: 'home', ownerId }, 200, true)
  expect(publicHome._id).toBe(id)
  expect(publicHome.site.siteName).toBe('editor site')
  expect(publicHome.site.security).toBeUndefined()
  expect((await call('/public/pages', 'detail', { id: 'home', ownerId: String(reader._id) }, 200, true))._id).toBe(mine._id)
  await call('/public/pages', 'detail', { id: 'home' }, 404, true)
  await call('/settings/getAll', 'list', {}, 404)
  await call('/old/components', 'list', {}, 404)
})

test('个人文件和媒体记录不能跨账号管理', async () => {
  const original = token
  const response = await request(app).post('/api/uploads').set('Authorization', 'Bearer ' + token)
    .attach('files', Buffer.from('hello'), 'personal.md').expect(200)
  const filePath = response.body.data.path
  try {
    expect(filePath).toContain('/' + ownerId + '/')
    expect((await call('/uploads', 'list')).list[0].path).toBe(filePath)
    await call('/uploads', 'saveContent', { filePath, content: 'updated' })
    const media = await call('/media', 'create', { type: 'text', url: filePath })
    token = generateToken(await User.create({ username: 'reader', email: 'reader@example.com', password: 'password123' }))
    expect((await call('/uploads', 'list')).total).toBe(0)
    expect((await call('/media', 'list')).total).toBe(0)
    await call('/media', 'detail', { id: media._id }, 404)
    await call('/uploads', 'saveContent', { filePath, content: 'changed' }, 404)
    await call('/uploads', 'delete', { filePath }, 404)
  } finally {
    token = original
    await call('/uploads', 'delete', { filePath })
  }
})

test('内置组件独立保存，混合排序，不允许引用其他账号文件或发布空组件', async () => {
  const { _id: id } = await call('/pages', 'create', { name: 'inline' })
  const shared = await Component.create({ ownerId, name: 'shared', displayType: 'header' })
  const blocks = [{ inline: { kind: 'text', text: 'hello' } }, { componentId: shared._id },
    { inline: { kind: 'image', files: [] } }]
  await call('/pages', 'saveDraft', { id, blocks, revision: 0 })
  await call('/pages', 'publish', { id, revision: 1 }, 400)
  blocks[2].inline.files = ['/uploads/images/other/file.jpg']
  await call('/pages', 'saveDraft', { id, blocks, revision: 1 }, 400)
  blocks[2].inline.files = ['/uploads/images/' + ownerId + '/file.jpg']
  const saved = await call('/pages', 'saveDraft', { id, blocks, revision: 1 })
  const preview = await call('/pages', 'preview', { id })
  expect(preview.componentIds.map(c => c.displayType)).toEqual(['text', 'header', 'image'])
  await call('/pages', 'publish', { id, revision: 2 })
  saved.blocks[0].inline.text = 'draft'
  await call('/pages', 'saveDraft', { id, revision: 3, blocks: saved.blocks })
  const live = await call('/public/pages', 'detail', { id }, 200, true)
  expect(live.componentIds[0].inline.text).toBe('hello')
  expect(live.componentIds[2].instanceId).toBe(saved.blocks[2]._id)
})

test('工作台按需返回本人摘要和有效菜单权限', async () => {
  const profile = await call('/me', 'profile')
  expect(profile.workspace).toBeUndefined()
  expect(profile.menuPermissions).toEqual((await call('/me', 'permissions')).menuPermissions)
  const other = new User()._id
  await Page.create({ ownerId: other, name: 'other' })
  const home = await call('/pages', 'create', { name: 'home' })
  const { workspace } = await call('/me', 'profile', { workspace: true, ownerId: other })
  expect(workspace.totals.pages).toBe(1)
  expect(workspace.home._id).toBe(home._id)
  expect(workspace.pages).toEqual([expect.objectContaining({ name: 'home', count: 0 })])
  expect(workspace.pages[0].componentIds).toBeUndefined()
})

test('YM 主键可直接公开访问，改名不变，停用后不可访问', async () => {
  const { _id: id } = await call('/pages', 'create', { name: 'home', isPublished: true })
  expect(id).toMatch(/^YM_[A-Z]{18}$/)
  expect(await Page.collection.findOne({ _id: id })).toBeTruthy()
  expect((await call('/pages', 'draft', { id })).page._id).toBe(id)
  await call('/pages', 'update', { id, name: 'new' })
  expect((await call('/public/pages', 'detail', { id }, 200, true)).name).toBe('new')
  await call('/pages', 'update', { id, isActive: false })
  await call('/public/pages', 'detail', { id }, 404, true)
})

test('公开查询拒绝名称、ObjectId 和非标准长度编号', async () => {
  const page = await Page.create({ ownerId, name: 'named', isPublished: true })
  const oldId = new User()._id
  await Page.collection.updateOne({ _id: page._id }, { $set: { legacyId: oldId } })
  for (const id of ['named', String(oldId), 'YM_ABCDEFGH', 'YM_abcdefghijklmnopqr', 'YM_ABCDEFGHIJKLMNOPQ1']) {
    await call('/public/pages', 'detail', { id, ownerId }, 404, true)
    await call('/pages', 'draft', { id }, 400)
  }
  await call('/public/pages', 'list', {}, 400, true)
})

test('服装可关联 YM 主键页面', async () => {
  const Clothing = require('../app/api/clothing/model')
  const { generateClothingData } = require('./factory')
  const page = await call('/pages', 'create', { name: 'collection' })
  const item = await Clothing.create(generateClothingData())
  await call('/clothing', 'bindPage', { id: item._id, pageId: page._id })
  expect((await Clothing.findById(item._id).populate('pageId')).pageId._id).toBe(page._id)
})

test('站点导航按设备控制可见性，旧版保存请求保留高度与隐藏配置', async () => {
  const { _id: id } = await call('/pages', 'create', { name: 'home' })
  await Page.updateOne({ _id: id }, { isPublished: true, isActive: true })
  const data = { name: '站点', items: [{ pageId: id, label: '首页' }] }
  const site = await call('/sites', 'save', data)
  const readNav = async () => (await call('/public/pages', 'detail', { id }, 200, true)).navigation
  expect(await readNav()).toMatchObject({ showMobileNav: true, showDesktopNav: true, mobileNavHeight: 44 })
  const update = { ...data, id: site._id, version: site.__v }
  await call('/sites', 'save', { ...update, mobileNavHeight: 43 }, 400)
  await call('/sites', 'save', { ...update, showMobileNav: 'false' }, 400)
  const saved = await call('/sites', 'save', { ...update, showMobileNav: false, mobileNavHeight: 56 })
  await call('/sites', 'save', { ...update, version: saved.__v })
  expect(await readNav()).toMatchObject({ showMobileNav: false, showDesktopNav: true, mobileNavHeight: 56, homeId: id })
})
