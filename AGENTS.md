# CalHabi 项目
**产品定位:** 一款专为6-7岁儿童设计的小程序端亲子互动类习惯养成工具，通过积分激励、AI辅助和家长参与，帮助儿童养成良好习惯。

## CalHabi 服务端开发规范

本章节描述了 CulHabi 服务端的开发规范, 请严格遵守服务端的开发规范。

### 1. 技术栈 (Tech Stack)
*   **Framework**: [Hono](https://hono.dev/) (Node.js adapter) - 高性能 Web 框架。
*   **Database**: SQLite - 轻量级关系型数据库。
*   **ORM**: [Drizzle ORM](https://orm.drizzle.team/) - 以此进行数据库操作及 Schema 定义。
*   **Validation**: [Zod](https://zod.dev/) - 用于运行时数据验证及类型推导。
*   **Documentation**: OpenAPI (Swagger) - 基于 `@hono/zod-openapi` 自动生成文档。
*   **Queue**: BullMQ - 用于处理异步任务（如发送邮件）。
*   **ID Generation**: Cuid2 - 生成分布式唯一 ID。

### 2. 目录结构 (Directory Structure)
采用模块化架构，核心代码位于 `src` 目录下：
*   `src/modules/`: 业务模块，按功能划分（如 `user`, `project`）。每个模块包含：
    *   `*.routes.ts`: 路由定义及 OpenAPI 配置。
    *   `*.service.ts`: 业务逻辑及数据库交互。
    *   `*.dto.ts`: Zod Schema 定义（请求/响应/数据模型）。
    *   `*.worker.ts`: (可选) 异步任务处理器。
*   `src/db/`: 数据库相关。
    *   `schema.ts`: Drizzle Schema 定义。
    *   `client.ts`: 数据库连接实例。
*   `src/lib/`: 通用工具库（Auth, Queue, Response, Redis, 第三方SDK 等）。

### 3. 开发规范 (Development Standards)

#### 3.1 数据库规范 (Database)
*   **Schema 定义**: 所有表定义在 `src/db/schema.ts` 中。
*   **命名约定**:
    *   表名: `snake_case` (如 `parent_child`)。
    *   字段名 (DB): `snake_case` (如 `created_at`)。
    *   字段名 (TS): `camelCase` (如 `createdAt`)。
*   **通用字段**: 每个表必须包含 `id` (Cuid2), `createdAt`, `updatedAt`。
    ```typescript
    id: text('id').primaryKey().$defaultFn(() => createId()),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`).$onUpdate(() => new Date()),
    ```
*   **软删除**: 使用 `deletedAt` 字段标记删除（视业务需求而定）。

#### 3.2 模块开发 (Module Development)

**DTO (`*.dto.ts`)**:
*   使用 Zod 定义所有输入输出结构。
*   导出 TypeScript 类型 (`z.infer<typeof Schema>`)。
*   命名规范: `CreateUserSchema`, `UserDto`, `LoginResponseSchema`。

**Service (`*.service.ts`)**:
*   包含所有业务逻辑和数据库操作。
*   不直接处理 HTTP 请求/响应，只返回数据或抛出错误。
*   使用 `db.query` 或 `db.insert/update` 进行操作。
*   导出单例对象或函数集合 (e.g., `export const userService = { ... }`)。

**Routes (`*.routes.ts`)**:
*   使用 `OpenAPIHono` 创建路由实例。
*   使用 `createRoute` 定义路由，确保包含 `tags`, `request`, `responses` 等 OpenAPI 元数据。
*   **错误处理**: 使用 `try-catch` 包裹业务逻辑，捕获错误并返回统一格式的错误响应。
*   **验证**: 利用 `zod-openapi` 的验证机制自动校验 `param`, `query`, `json`。

**Worker (`*.worker.ts`)**:
*   这是 **可选** 的，不一定每个模块都有
*   用于处理异步任务（如发送邮件、数据清理）。
*   定义队列名称常量 (e.g., `USER_QUEUE_NAME`)。
*   定义 Job 数据接口 (e.g., `UserJobData`)。
*   使用 `createQueue` 创建队列实例并导出。
*   使用 `createWorker` 创建 Worker 实例并定义处理逻辑。

#### 3.3 接口响应规范 (API Response)
所有接口必须返回统一的 JSON 格式，使用 `src/lib/response.ts` 中的工具函数：

*   **成功**: `successResponse(data, message)`
    ```json
    {
      "success": true,
      "data": { ... },
      "message": "Operation successful"
    }
    ```
*   **失败**: `errorResponse(message, data)`
    ```json
    {
      "success": false,
      "data": null,
      "message": "Error description"
    }
    ```
*   **分页**: `paginatedResponse(list, current, pageSize, total)`

#### 3.4 认证与授权 (Authentication)
*   使用 JWT 进行身份验证。
*   受保护的路由需添加 `auth` 中间件。
*   在路由中通过 `c.get('jwtPayload')` 获取当前用户信息。
*   OpenAPI 定义中添加 `security: [{ Bearer: [] }]`。

### 4. 代码风格 (Code Style)
*   **缩进**: 2空格。
*   **分号**: 禁用 (No Semicolons)。
*   **引号**: 单引号 (Single Quotes)。
*   **异步**: 优先使用 `async/await`。
*   **导入**: 优先使用绝对路径或清晰的相对路径，文件扩展名 `.js` (TS 编译要求)。
*   **校验**: 可以使用 `npx eslint` 检查服务端的代码规范，并修复。


## Miniprogram UI 设计规范文档

本章节描述了 CulHabi 小程序端的ui设计语言、风格指南及常用配色方案。
小程序集成了 TDesign MiniProgram 库，可以使用context7去查看这个框架的使用方法。也集成了Less的css语法。

### 1. 设计理念 (Design Philosophy)

CulHabi 采用 **"亲和、活泼、现代"** 的设计语言，旨在为家长和孩子提供一个轻松愉快的任务管理和习惯养成环境。

*   **圆润亲和 (Playful & Rounded)**: 广泛使用大圆角 (`rounded-3xl`, `rounded-[2rem]`)，避免尖锐的边角，营造安全、友好的视觉感受。
*   **卡片式设计 (Card-based)**: 内容模块化，通过白色卡片承载，配合轻微阴影和边框，层次分明。
*   **毛玻璃质感 (Glassmorphism)**: 顶部和底部导航栏采用半透明背景加高斯模糊，提升界面的通透感和现代感。
*   **移动端优先 (Mobile First)**: 界面布局模拟原生移动应用，限制最大宽度，优化触摸交互体验。

### 2. 色彩系统 (Color System)

#### 品牌色 (Brand Colors)
基于 Tailwind 定义的品牌色系：

| 颜色名称 | 色值 | 用途 |
| :--- | :--- | :--- |
| **Brand Green** | `#A3D977` | 辅助强调色、进度条渐变、成功状态 |
| **Brand Yellow** | `#F2E86D` | 主强调色、高亮、激活状态、图标背景 |
| **Brand Dark** | `#1F2937` | 核心背景色 (Hero Section)、深色文字 |
| **Brand Light** | `#F3F4F6` | 页面背景色 |
| **Brand Card** | `#FFFFFF` | 卡片背景色 |

#### 常用辅助色
*   **Gray 50**: 页面整体背景 (`bg-gray-50`)
*   **Gray 100**: 边框、分割线 (`border-gray-100`)
*   **Gray 400**: 次要文字、未激活图标
*   **Gray 800/900**: 主要标题和正文文字
*   **Red 500**: 通知红点

### 3. 排版 (Typography)

*   **字体**: `Nunito` (Google Fonts) - 一种圆润的无衬线字体，非常适合儿童类应用。
*   **字重**:
    *   `font-extrabold` / `font-black`: 用于大标题和数字强调。
    *   `font-bold`: 用于卡片标题、按钮文字。
    *   `font-medium`: 用于次要标签。

### 4. 组件风格 (Component Styles)

#### 容器与卡片
*   **通用卡片**: `bg-white rounded-3xl shadow-sm border border-gray-100`
*   **Hero 卡片**: `bg-brand-dark rounded-[2rem] text-white shadow-xl`
*   **页面容器**: `max-w-md mx-auto min-h-screen bg-gray-50` (模拟手机屏幕)

#### 导航栏 (Navigation)
*   **顶部 Header**: `sticky top-0 bg-white/80 backdrop-blur-sm`
*   **底部 TabBar**: `sticky bottom-0 bg-white/90 backdrop-blur-md border-t border-gray-100`
*   **激活状态**: 图标背景使用 `bg-brand-yellow`，图标颜色 `text-gray-900`，并带有缩放动画 (`scale-105`)。

#### 交互元素
*   **按钮/可点击项**:
    *   悬停效果: `hover:bg-gray-50` 或 `hover:shadow-md`
    *   点击效果: `active:scale-95` (轻微缩小反馈)
    *   过渡动画: `transition-all duration-300`

### 5. 常用 Tailwind 类组合

*   **主标题**: `text-3xl font-extrabold text-gray-800 leading-tight`
*   **任务项 (未完成)**: `p-4 rounded-3xl bg-white border border-gray-100 shadow-sm hover:scale-[1.02]`
*   **任务项 (已完成)**: `opacity-60 bg-gray-50`
*   **进度条容器**: `w-full bg-gray-700 h-3 rounded-full overflow-hidden`
*   **进度条填充**: `bg-gradient-to-r from-brand-yellow to-brand-green`
