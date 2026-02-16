# DeepRead AI

本地优先的智能电子书阅读器，支持 EPUB / TXT 格式，集成 AI 辅助阅读功能。所有数据存储在浏览器 IndexedDB 中，无需后端服务。

## 功能特性

### 阅读器
- 支持 EPUB 和 TXT 格式导入（点击按钮或拖拽文件）
- EPUB 使用 epubjs 渲染，支持连续滚动模式
- TXT 自动检测章节结构（支持"第X章"、"Chapter X"等常见格式）
- 三种主题：亮色 / 暗色 / 护眼（Sepia）
- 字体大小调节
- 键盘快捷键：左右方向键切换章节，上下方向键滚动内容

### AI 功能
- **聊天对话**：基于 RAG 的智能问答，选中文字可直接发起 AI 解释
- **章节概览**：切换章节时自动生成概览分析，支持流式输出
- **行动建议**：基于全书内容提取可执行的行动要点
- **Per-Book Prompt**：每本书可单独定制聊天和章节概览的 System Prompt

### 本地 RAG
- 使用 Transformers.js（all-MiniLM-L6-v2）在浏览器端生成向量嵌入
- 导入书籍后在后台自动建立索引，不阻塞阅读
- 对话时通过余弦相似度检索相关段落作为上下文

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | React 19 + TypeScript |
| 构建 | Vite 7 |
| 样式 | Tailwind CSS 4 |
| 状态管理 | Zustand |
| 本地存储 | Dexie.js (IndexedDB) |
| EPUB 渲染 | epubjs |
| 向量嵌入 | @xenova/transformers |
| LLM 接口 | OpenAI 兼容 API（支持自定义 Base URL） |
| Markdown 渲染 | react-markdown |
| 图标 | lucide-react |

## 项目结构

```
src/
├── components/
│   ├── AIPanel/          # AI 面板（聊天、章节概览、行动建议）
│   ├── Layout/           # 三栏布局
│   ├── Reader/           # 阅读器视图 + 划词菜单
│   ├── Settings/         # 设置弹窗
│   └── Sidebar/          # 书架 + 目录
├── hooks/                # useBookProcessor（导入解析）、useRAG
├── lib/
│   ├── chunking.ts       # 文本分块 + TXT 章节检测
│   ├── db.ts             # Dexie 数据库定义
│   ├── embedding.ts      # 浏览器端向量嵌入
│   └── llm.ts            # LLM API 调用（流式 SSE）
├── stores/               # Zustand 状态（书籍、设置、UI）
└── types/                # TypeScript 类型定义
```

## 数据存储（IndexedDB）

| 表 | 用途 |
|----|------|
| books | 书籍元数据 + 文件数据 |
| chapters | 章节内容、摘要、概览 |
| vectors | 向量嵌入块 |
| settings | 全局设置（API Key 等） |
| conversations | 每本书的聊天记录 |
| bookPrompts | 每本书的自定义 Prompt |
| actions | 每本书的行动建议 |

## 快速开始

```bash
npm install
npm run dev
```

打开浏览器访问 `http://localhost:5173`，导入 EPUB 或 TXT 文件即可开始阅读。

### 配置 LLM

点击右上角设置图标，填入：

- **API Key**：你的 API 密钥
- **Base URL**：API 地址（如 `https://api.openai.com`、`https://api.poe.com/v1`）
- **模型名称**：如 `gpt-4o-mini`

支持所有 OpenAI 兼容接口（OpenAI、Poe、Gemini 代理等）。

## 构建

```bash
npm run build
```

产物输出到 `dist/` 目录，可直接部署为静态站点。
