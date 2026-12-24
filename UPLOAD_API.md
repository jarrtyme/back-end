# 素材上传与下载

管理接口均使用 Bearer Token，仅操作当前账号的素材。

| 方法与路径 | 参数与返回 |
| --- | --- |
| POST /api/uploads | multipart/form-data，单个或多个文件重复使用 files 字段。单个返回 data.path 和 data.url，多个返回 data.files。 |
| POST /api/uploads | action 为 list， 可传 page、limit、fileType、description。返回 data.list、total、pages。 |
| POST /api/uploads | action 为 delete，传 filePath，批量时传 files 对象数组，每项包含 filePath。 |
| POST /api/uploads | action 为 saveContent，传 filePath 和 content，支持已有的 md、markdown、txt 文件。 |
| GET 或 HEAD /api/uploads/… | 使用上传响应中的 url 读取公开文件。支持单段 Range 请求。 |

上传每次最多 200 个文件，每个文件最多 100 MB。反向代理可能设置更低的请求大小限制。文件公开可读，请勿上传隐私资料。

```sh
curl -H "Authorization: Bearer $TOKEN" -F "files=@photo.jpg" http://localhost:3000/api/uploads
```
