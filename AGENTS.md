<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 项目通用规则

若当前会话尚未加载项目根目录的 AGENTS.md，开始任务前先读取 ../AGENTS.md 并遵守其中的设计、开发和节省上下文规则。

## 后端入口与数据约定

- `app/api/<资源>/route.js` 通过 `utils/endpoint.js` 的 actions 分派 POST 请求。JSON 请求体用 action 区分操作，文件上传使用已有表单约定。文件读取由 `next.config.mjs` 的重写和 `app/files` 处理。
- 复用 authenticated、requireAdmin、success 和 failure。用户私有资源从会话取 ownerId，查询、统计、更新和删除保持同一归属条件。公开查询核对站点归属、启用与发布状态。
- `utils/listQuery.js` 统一分页和搜索字面量转义。普通列表默认第 1 页、每页 10 条，上限 100。先筛选再分页，保持列表与总数查询条件一致。服装 keyword 为货号包含匹配，itemNumber 保留精确匹配。
- 文件路径与类型复用 `config/paths.js`、`utils/urlUtils.js` 和 `utils/fileTypeUtils.js`。上传目录按分类和用户隔离。测试文件仅在测试用户目录创建和清理。
- 页面草稿、预览和发布见 `app/api/pages/route.js`。字段变动同步检查 blockSchema、inlineBlock、layoutService 与 Vue 数据转换。保存及发布使用 revision 并处理 409 冲突，检查草稿与已发布版本隔离。
- 根据改动运行 `tests/auth.test.js`、`tests/cms.test.js`、`tests/upload.test.js` 和 `tests/clothing.test.js`。涉及公共工具时运行完整测试和生产构建。保留文件顶部 Next.js 自动维护区块。
