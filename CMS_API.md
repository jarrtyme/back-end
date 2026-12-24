# H5 页面编辑器 API

所有接口使用 POST 和 JSON，通过 action 区分操作，响应沿用 { code, message, data }。所有登录用户均可使用 Bearer Token 管理自己的站点。管理接口从认证结果取得 ownerId，即使是管理员也仅操作本人数据。公开注册只接受普通用户。已有账号角色不会自动改变。

## 拖拽编辑流程

1. 向 `/api/pages` 提交 `{"action":"create","name":"summer"}`，用返回的 _id 作为后续请求的 id。
2. 使用 schema 获取组件规则。向 `/api/components` 提交 list 分页查询或 create 新增组件。
3. 使用 draft 和 id 获取 revision、blocks 和 hasDraft。没有草稿时读取已发布布局。
4. 使用 saveDraft 提交 id、revision 和完整的 blocks。最多 100 项，空数组清空画布。
5. 使用 preview 和 id 预览。publish 发布或 unpublish 下线，均需 id 和 revision。
6. 公开查询使用 `/api/public/pages`。列表提交 action 为 list 和 ownerId。账号首页提交 action 为 detail、id 为 home 和 ownerId。

保存草稿示例，ID 需替换为真实值。

```json
{
  "action": "saveDraft",
  "id": "YM_ABCDEFGHIJKLMNOPQR",
  "revision": 0,
  "blocks": [
    {
      "componentId": "686000000000000000000002",
      "props": { "columns": 2 },
      "style": { "paddingX": 16, "backgroundColor": "#ffffff" }
    },
    {
      "componentId": "686000000000000000000002",
      "enabled": true,
      "props": { "columns": 3 },
      "style": { "marginTop": 24 }
    }
  ]
}
```

样式尺寸以 CSS 像素为单位，轮播间隔为毫秒。渲染结果仍在 componentIds 中，组件 _id 表示库中的来源，instanceId 对应 block._id，渲染时优先用 instanceId 作 key。按 order 升序展示，读取 props、style 和可选的 content。禁用实例、停用组件以及绑定未发布内容的实例均不展示。预览同样使用已发布的文章。

保存、发布和下线使用版本检查。409 时保留本地修改，重新获取草稿后再合并。update 只修改名称、描述、排序和启用状态。布局和发布状态由编辑器接口管理。页面草稿只隔离实例配置和排序。共享组件修改、文章发布及页面元数据更新会直接影响关联页面。

## Markdown 内容库

- 使用 `/api/articles` 的 create、update 操作保存 title、summary 和 markdown。摘要可省略，正文最多 80000 字符。
- list 接受 page、limit、title。detail 使用 id。公开查询使用 `/api/public/articles`，列表需要 ownerId。
- publish 发布，unpublish 下线，delete 删除，均使用 id。文章 ID 写入 block.contentId 即可关联。删除前须解除布局和草稿的引用，否则返回 409。

## 验证

在 back-end 运行 npm test -- --runInBand --coverage=false tests/cms.test.js tests/auth.test.js。

## 个人站点

站点根目录可通过 VITE_DEFAULT_OWNER_ID 指定默认账号。页面名称在每个账号内唯一。素材管理按账号隔离，公开地址可直接读取，请勿上传隐私文件。

## 响应式画布

/api/pages/schema 的 inlineTypes 列出可直接添加的基础组件。每个 block 选择 componentId 引用已有组件，或使用 inline 保存独立内容。两种方式可在同一数组内混排，数组顺序就是从上到下的显示顺序。复制时移除 _id。

```json
{
  "inline": { "kind": "text", "text": "一段文字", "files": [] },
  "enabled": true,
  "style": { "paddingX": 16, "paddingY": 12 }
}
```

text、header、footer 和 markdown 使用 text。image 和 video 使用一个文件。carousel、grid、list、detail、scroll-snap、seamless 可附加最多 30 个不重复的文件。files 使用个人上传接口返回的 path，顺序与素材列表一致。空组件允许保存在草稿中，发布前需要补全或隐藏。预览和公开详情的 componentIds 包含可见实例，inline 实例由前端根据 kind 渲染。

新增内置组件使用相同的 inline 结构。

| kind | 组件 | 内容 |
| --- | --- | --- |
| headline | 渐变大标题 | text 首行标题，后续行介绍 |
| metrics | 参数卡片 | text 每行一项，如 `24 小时 \| 续航时间` |
| spotlight | 沉浸式封面 | files 选一张本人图片，text 可填标题和介绍 |
| video | 视频 | files 选一个视频，填写标题启用滚动缩放 |
| scroll-snap | 滑动卡片 | files 按顺序选择素材，按可用宽度显示 1 至 3 张 |

## 页面主键与分享地址

新建页面由服务端生成字符串主键 `_id`，格式为 `YM_` 加 18 位大写英文字母。编号区分大小写。示例地址为 `https://wulalaluo.top/jok/YM_ABCDEFGHIJKLMNOPQR`。页面改名不影响链接。公开查询使用 `POST /api/public/pages`，提交 `{"action":"detail","id":"YM_ABCDEFGHIJKLMNOPQR"}`，只有已启用且已发布的页面可见。旧短编号不再支持。用户、组件、文章和实例仍用 ObjectId。

## 后台按需查询

- `POST /api/me {"action":"profile","workspace":true}` 附带站点名称、简介、首页、前 8 个页面和四类总数。
- `POST /api/pages {"action":"list","summary":true}` 省略组件列表与布局。
- `POST /api/pages {"action":"draft","id":"页面编号"}` 同时返回 page 元数据。
