# POST API

请求体示例 `{"action":"detail","id":"记录编号"}`。管理操作携带 Bearer Token。用户与模板操作使用 userId、templateId，批量删除使用 ids。文件上传使用 multipart/form-data，直接提交 files 字段。公开资源无需登录。

| 接口 | action |
| --- | --- |
| `/api/articles` | publish, unpublish, detail, update, delete, create, list |
| `/api/clothing` | getPage, bindPage, unbindPage, restock, detail, update, delete, create, list, stats |
| `/api/components` | detail, update, delete, create, list, batchDelete |
| `/api/me` | changePassword, permissions, profile, update |
| `/api/media` | deleteDescription, updateDescription, addDescription, setDescriptions, detail, update, delete, batchCreate, batchDescriptions, create, list, batchDelete |
| `/api/menus` | list |
| `/api/pages` | draft, saveDraft, preview, publish, unpublish, detail, update, delete, create, list, batchDelete, schema |
| `/api/permission-templates` | assign, update, delete, create, list |
| `/api/public/articles` | detail, list |
| `/api/public/clothing` | detail |
| `/api/public/pages` | detail, list |
| `/api/sessions` | verify, login |
| `/api/settings` | getBasic, updateBasic, getNotification, updateNotification, getSecurity, updateSecurity |
| `/api/uploads` | saveContent, list, upload, delete |
| `/api/users` | getPermissions, setPermissions, setRole, update, delete, setStatus, setVipLevel, register, list |

## 常用请求

| 地址 | JSON 请求体 |
| --- | --- |
| /api/sessions | `{"action":"login","username":"用户名","password":"密码"}` |
| /api/me | `{"action":"profile","workspace":true}` |
| /api/settings | `{"action":"getBasic"}` |
| /api/settings | `{"action":"updateBasic","siteName":"我的站点"}` |
| /api/pages | `{"action":"list","page":1,"limit":10}` |
| /api/public/pages | `{"action":"detail","id":"YM_ABCDEFGHIJKLMNOPQR"}` |

设置按登录账号保存。菜单显示由角色、VIP 等级和权限模式决定，接口另有登录及角色检查。文件下载使用 GET 或 HEAD，见 [素材说明](UPLOAD_API.md)。
