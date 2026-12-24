# 文件上传和预览排查

1. 检查 `POST /api/uploads` 的响应。上传使用 multipart/form-data 的 files，列表使用 JSON `{"action":"list"}`。
2. 保存组件时用返回的 path，例如 `/uploads/images/用户编号/文件名.png`。浏览器预览使用 url，站内路径带 `/api/uploads/` 前缀。
3. 预览返回 404 时检查磁盘文件、代理转发和文件名编码。读取逻辑在 [文件接口](app/files/route.js)，逐段解码 URL 并限制访问范围。
4. 图片或视频显示异常时检查 Content-Type。文件类型由扩展名识别。视频分段请求应返回 206 和 Content-Range。
5. 上传返回 413 时核对代理的请求体限制和 [上传规则](UPLOAD_API.md)。

相关代码见 [文件地址生成](utils/fileUrl.js)、[路径校验](utils/pathValidator.js) 和 [上传处理](utils/upload.js)。
