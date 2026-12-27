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

## 素材分组

分组归当前账号所有，每个素材最多归属一个分组。分组名称 1–60 字，同账号名称不重复。旧素材默认未分组。

通过 POST `/api/uploads` 的 JSON action：

| action | 参数 |
| --- | --- |
| groupList | 无 |
| groupCreate | name |
| groupRename | id, name |
| groupDelete | id（只解除分组，不删除素材） |
| groupMove | paths（1–200 个个人素材路径）, groupId（目标分组 ID 或 null） |
| list | 原筛选参数 + groupId（all/省略、ungrouped、具体分组 ID） |

multipart 上传仍使用 files 字段，可以通过 `/api/uploads?groupId=...` 指定分组，所有文件归入同一目标分组。上传或移动到分组时，未登记的素材会在媒体库中建立记录，保持 URL 和磁盘路径不变。上传列表返回 groupId。POST `/api/media` 的 list 也支持 groupId。列表先按分组筛选再分页，跨账号分组查询、移动和上传被拒绝。
