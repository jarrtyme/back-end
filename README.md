# 服装库存管理系统

基于 Next.js App Router + Node.js + MongoDB 的服装库存管理 API 系统。

## 服务入口

Next.js 在 3000 端口提供 /api 路由，公开站点和后台界面均由独立 Vue 项目提供。业务接口统一使用 POST。仅开放 /api 前缀，测试直接复用同一套接口处理函数。使用本地磁盘保存文件，部署时持久化 public/uploads。

安装依赖后使用 npm run dev 开发。生产先 npm run build 再 npm start。Next.js 自动加载当前环境的 .env 文件。页面使用 YM_ 加18 位大写英文字母主键、ownerId、revision 和 blocks。生产数据库需配置 MONGODB_URI 或对应连接参数，并设置 JWT_SECRET。

运行 npm test -- --runInBand --coverage=false 检查各业务模块。构建后运行 npm run test:next 通过本地端口测试真实 Next.js API，使用独立临时 MongoDB。

## 功能特性

- 🏪 **服装管理**: 完整的 CRUD 操作，支持库存管理
- 📸 **图片上传**: 支持批量图片上传和管理
- 🔄 **自动计算**: 自动计算售卖件数和利润
- 📊 **库存统计**: 实时库存统计和分析
- 🧪 **单元测试**: 完整的测试覆盖
- 🔒 **安全防护**: 文件类型验证、路径遍历防护

## 技术栈

- **后端**: Next.js App Router + Node.js
- **数据库**: MongoDB
- **测试**: Jest + Supertest + MongoDB Memory Server
- **文件上传**: Busboy

## API 设计

业务模块使用固定路径，JSON 请求体通过 action 指定操作。例如向 `/api/clothing` 提交 `{"action":"detail","id":"服装编号"}`。详见 [页面编辑器](CMS_API.md)。

## 快速开始

### 安装依赖

```bash
npm install
```

### 配置数据库

#### 开发环境

创建 `.env.development` 文件：

```env
NODE_ENV=development
MONGODB_HOST=localhost
MONGODB_PORT=27017
MONGODB_DATABASE=clothing_inventory
```

#### 生产环境

创建 `.env.production` 文件，配置 MongoDB 认证信息：

**方式一：使用完整连接字符串（推荐）**

```env
NODE_ENV=production
MONGODB_URI=mongodb://username:password@host:port/database?authSource=admin
```

**方式二：使用分离的配置项**

```env
NODE_ENV=production
MONGODB_HOST=your-mongodb-host
MONGODB_PORT=27017
MONGODB_DATABASE=clothing_inventory
MONGODB_USER=your-username
MONGODB_PASSWORD=your-password
MONGODB_AUTH_SOURCE=admin
```

**MongoDB Atlas 云服务配置**

```env
NODE_ENV=production
MONGODB_PROTOCOL=mongodb+srv
MONGODB_HOST=cluster0.xxxxx.mongodb.net
MONGODB_DATABASE=clothing_inventory
MONGODB_USER=your-username
MONGODB_PASSWORD=your-password
MONGODB_AUTH_SOURCE=admin
```

**重要说明：`MONGODB_AUTH_SOURCE` 配置**

`MONGODB_AUTH_SOURCE` 指定用于认证的数据库名称。这是 MongoDB 认证的关键配置：

- **默认值**：如果不设置 `MONGODB_AUTH_SOURCE`，系统会默认使用 `MONGODB_DATABASE` 的值
- **常见值**：
  - `admin`：如果用户是在 MongoDB 的 `admin` 数据库中创建的（最常见）
  - 数据库名：如果用户是在目标数据库中创建的（如 `zhibo`、`clothing_inventory` 等）
- **如何确定**：查看 MongoDB 中用户是在哪个数据库中创建的，就设置对应的 `authSource`

**示例配置（用户在不同数据库中创建的情况）**

如果用户 `zhibo` 是在 `zhibo` 数据库中创建的：

```env
NODE_ENV=production
MONGODB_HOST=193.111.30.228
MONGODB_PORT=27017
MONGODB_DATABASE=zhibo
MONGODB_USER=zhibo
MONGODB_PASSWORD=your-password
MONGODB_AUTH_SOURCE=zhibo
```

如果用户是在 `admin` 数据库中创建的：

```env
NODE_ENV=production
MONGODB_HOST=193.111.30.228
MONGODB_PORT=27017
MONGODB_DATABASE=zhibo
MONGODB_USER=zhibo
MONGODB_PASSWORD=your-password
MONGODB_AUTH_SOURCE=admin
```

### 启动应用

**开发环境**

```bash
npm run dev
```

**生产环境**

```bash
npm run build
npm run prod
```

### 运行测试

```bash
npm test
```

## API 文档

- [API 接口总览](./API_OVERVIEW.md)
- [图片上传 API](./UPLOAD_API.md)

## 项目结构

- `app/api/<资源名>/` 集中维护同一业务。以服装为例，`clothing/route.js` 处理全部服装操作，`clothing/service.js` 处理库存业务，`clothing/model.js` 定义数据结构。按需添加文件。
- `app/api/public/` 提供匿名访问接口，复用对应业务的模型和服务。
- `config` 管理数据库连接和配置。
- `utils` 提供鉴权、请求处理和文件工具。
- `scripts` 包含管理员工具和生产模式集成测试。
- `tests` 包含接口回归测试。

## 许可证

MIT License
