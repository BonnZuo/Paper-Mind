# PaperMind

学术与课程知识图谱智能体全栈应用。前端基于 React + Tailwind CSS，后端基于 FastAPI，接入 Coze 工作流 API。

## 项目结构

```
PaperMind/
├── main.py              # FastAPI 后端
├── requirements.txt     # Python 依赖
├── .env                 # 环境变量（API Token）
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── main.jsx     # React 入口
        ├── index.css    # Tailwind + Markdown 样式
        └── App.jsx      # 主组件（侧边栏 + 对话区）
```

## 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | React 18 + Vite 5 |
| UI 样式 | Tailwind CSS 3（深色模式，macOS 磨砂玻璃风格） |
| Markdown 渲染 | react-markdown + remark-gfm + remark-math + rehype-highlight + rehype-katex |
| 后端框架 | FastAPI |
| HTTP 客户端 | httpx |
| AI 引擎 | Coze.cn 工作流 API |

## 快速开始

### 1. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填入 COZE_API_TOKEN
```

### 2. 安装依赖

```bash
# 后端
pip install -r requirements.txt

# 前端
cd frontend && npm install
```

### 3. 启动服务

```bash
# 后端（终端 1）
uvicorn main:app --reload --port 8000

# 前端（终端 2）
cd frontend && npm run dev
```

浏览器打开 `http://localhost:5173`。

## API 接口

### POST /api/chat

支持纯文本对话和文件上传。

**请求**（multipart/form-data）：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `user_input` | string | 是 | 用户输入文本 |
| `file` | file | 否 | 上传文件，支持 PDF/Word/TXT 等 |

**响应**：

```json
{
  "answer": "AI 回答内容",
  "status": "success"
}
```

**错误响应**：

```json
{
  "detail": "错误描述"
}
```

## 后端数据流

```
前端 FormData → /api/chat
  ├─ 有文件 → POST api.coze.cn/v1/files/upload → 获取 file_id
  └─ POST api.coze.cn/v1/workflow/run
       { workflow_id, parameters: { input, files: [{id: file_id}] } }
     → 解析 data (JSON string) → 提取 output → 返回
```

## 功能特性

- **左右分栏布局**：左侧边栏（新建对话 + 历史会话 + 主题切换），右侧对话区
- **空状态引导**：欢迎语 + 快捷提示词卡片
- **消息气泡**：用户蓝紫渐变 / AI 磨砂玻璃，带头像标识
- **Markdown 渲染**：表格、代码高亮（highlight.js）、LaTeX 数学公式（KaTeX）
- **文件上传**：回形针按钮上传论文/文档，蓝色标签显示文件名
- **Loading 动效**：「Agent 正在检索知识库...」脉冲动画
- **Toast 错误提示**：右上角弹出，3 秒自动消失，可手动关闭
- **深色/浅色切换**：一键切换，磨砂玻璃质感

## 错误处理

后端覆盖以下异常场景：

| 场景 | HTTP 状态码 |
|------|-------------|
| Coze API 不可达 | 502 |
| 请求超时（120s） | 504 |
| 文件上传失败 | 502 |
| 工作流执行失败 | 502（含 Coze 错误码和消息） |
| 响应解析异常 | 502 |
| Token 未配置 | 500 |
