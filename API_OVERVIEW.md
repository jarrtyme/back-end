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
