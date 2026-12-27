# 站点管理后端

Next.js 负责 API，Vue 负责公开站点和管理后台。两个仓库需分别启动。

## 本地启动

在后端仓库使用 Node.js 22，先执行 `npm ci`。首次配置时复制 `.env.example` 为 `.env`，填写可用的 MongoDB 连接和独立的 JWT_SECRET。已有配置请保留。

- 数据库优先读取 MONGODB_URI，也可以分别设置 MONGODB_HOST、MONGODB_PORT、MONGODB_DATABASE 和账号信息。
- 开发模式下 `.env.development` 可覆盖 `.env`。创建管理员的脚本读取 `.env`，请确认两者指向同一数据库。
- 执行 `npm run dev` 启动 3000 端口。另开终端在前端仓库执行 `npm ci` 和 `npm run dev`，打开 [后台登录页](http://localhost:8080/login)。

## 修改功能时找哪个文件

| 任务 | 入口 |
| --- | --- |
| 页面列表、草稿、发布 | [页面接口](app/api/pages/route.js) |
| 增加页面组件类型 | [组件校验](app/api/pages/inlineBlock.js) 和前端组件配置 |
| 站点基本、安全、通知设置 | [设置接口](app/api/settings/route.js) |
| 账号和菜单权限 | [用户接口](app/api/users/route.js) 与 [权限规则](app/api/permission-templates/service.js) |
| 上传与文件读取 | [上传接口](app/api/uploads/route.js) 与 [文件读取](app/files/route.js) |
| 创建超级管理员 | [管理员脚本](scripts/README.md) |

同一业务目录的 route.js 处理请求，service.js 处理复用的业务逻辑，model.js 定义数据库字段。公共鉴权在 utils/session.js。

## 调用接口

业务请求统一用 POST，JSON 中的 action 指定操作。登录后管理请求携带 Bearer Token。公开页面无需登录。

```sh
curl http://localhost:3000/api/public/pages -H 'Content-Type: application/json' \
  -d '{"action":"detail","id":"YM_ABCDEFGHIJKLMNOPQR"}'
```

示例 ID 需换成已发布且启用的页面编号。详见 [接口清单](API_OVERVIEW.md)、[页面编辑](CMS_API.md)、[上传与下载](UPLOAD_API.md)。

## 测试与部署

执行 `npm test -- --runInBand --coverage=false` 运行回归测试。执行 `npm run build` 后可用 `npm run test:next` 在临时数据库测试生产接口。生产服务用 `npm start` 启动，持久化 public/uploads 并配置反向代理。

## Git 同步

后端远端为 https://github.com/jarrtyme/back-end.git，分支为 master。先运行 `git status -sb` 查看状态。无本地修改时可用 `git pull --ff-only origin master`。若出现分叉，先用 `git log --oneline --left-right HEAD...origin/master` 核对双方提交。环境文件、数据库记录和上传素材需单独管理。

## 自动发布

[Cloud CI](.github/workflows/cloud-ci.yml) 在拉取请求和推送到 `master` 时执行回归测试、生产构建及临时数据库接口测试。仅推送到 `master`、检查通过且仓库变量 `GREEN_DEPLOY_ENABLED` 为 `true` 时才会触发生产部署，包括仅修改文档的推送。手动运行工作流只执行检查。

在 [Actions](https://github.com/jarrtyme/back-end/actions/workflows/cloud-ci.yml) 中按提交 SHA 查看 `deploy` 任务。若显示 skipped，说明该次运行跳过了发布。
