import { useState, useEffect, useRef, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeHighlight from 'rehype-highlight'
import rehypeKatex from 'rehype-katex'

const API_URL = 'http://localhost:8000/api/chat'

const QUICK_PROMPTS = [
  { icon: '📄', text: '总结已上传的论文' },
  { icon: '🗄️', text: '解释数据库规范化' },
  { icon: '🧪', text: '帮我设计实验方案' },
]

const MOCK_HISTORY = [
  { id: '1', title: '数据库范式讨论', date: '2 小时前' },
  { id: '2', title: '论文综述写作', date: '昨天' },
  { id: '3', title: '机器学习模型对比', date: '2 天前' },
]

export default function App() {
  const [dark, setDark] = useState(true)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)
  const [activeHistoryId, setActiveHistoryId] = useState(null)
  const [attachments, setAttachments] = useState([])
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const toastTimerRef = useRef(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ message, exiting: false })
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => prev && { ...prev, exiting: true })
      setTimeout(() => setToast(null), 300)
    }, 3000)
  }, [])

  const dismissToast = () => {
    setToast((prev) => prev && { ...prev, exiting: true })
    setTimeout(() => setToast(null), 300)
  }

  const sendMessage = useCallback(async (text) => {
    const msg = text || input.trim()
    if (!msg || loading) return

    const userMessage = { role: 'user', content: msg, files: attachments.map((f) => f.name) }
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    if (!text) setInput('')
    setAttachments([])
    setLoading(true)

    try {
      const formData = new FormData()
      formData.append('user_input', msg)
      attachments.forEach((f) => formData.append('files', f))

      const res = await fetch(API_URL, {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const detail = err.detail || `服务器错误 (${res.status})`
        throw new Error(detail)
      }

      const data = await res.json()
      setMessages((prev) => [...prev, { role: 'ai', content: data.answer }])
    } catch (err) {
      showToast(err.message || '请求失败，请稍后重试')
      setMessages((prev) => [
        ...prev,
        { role: 'system', content: `请求失败：${err.message}` },
      ])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }, [input, loading, attachments, showToast])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }, [sendMessage])

  const handleQuickPrompt = (prompt) => {
    sendMessage(prompt)
  }

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || [])
    setAttachments((prev) => [...prev, ...selected])
    e.target.value = ''
  }

  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  const newChat = () => {
    setMessages([])
    setActiveHistoryId(null)
    setInput('')
    setAttachments([])
  }

  return (
    <div className={`h-screen flex overflow-hidden transition-colors duration-300 ${dark ? 'bg-gray-950 text-gray-100' : 'bg-gray-50 text-gray-900'}`}>
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 max-w-sm px-4 py-3 rounded-2xl glass border border-red-500/30 text-red-300 text-sm flex items-start gap-3 shadow-2xl ${toast.exiting ? 'toast-exit' : 'toast-enter'}`}
          style={{ background: 'rgba(127, 29, 29, 0.7)' }}
        >
          <svg className="w-4 h-4 mt-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span className="flex-1">{toast.message}</span>
          <button onClick={dismissToast} className="shrink-0 hover:text-red-100">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Sidebar */}
      <aside className={`w-[260px] shrink-0 flex flex-col border-r transition-colors duration-300 ${dark ? 'glass border-gray-800/50' : 'glass-light border-gray-200/50'}`}>
        {/* Logo */}
        <div className="px-5 py-4 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
            P
          </div>
          <span className="font-semibold text-base tracking-tight">PaperMind</span>
        </div>

        {/* New Chat */}
        <div className="px-3 mb-3">
          <button
            onClick={newChat}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${dark ? 'bg-gray-800/80 hover:bg-gray-700/80 text-gray-200' : 'bg-gray-200/80 hover:bg-gray-300/80 text-gray-800'}`}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            新建对话
          </button>
        </div>

        {/* History list */}
        <div className="flex-1 overflow-y-auto px-3">
          <p className={`px-3 mb-2 text-xs font-medium uppercase tracking-wider ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
            历史会话
          </p>
          {MOCK_HISTORY.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveHistoryId(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-xl text-sm mb-0.5 transition-all duration-200 truncate ${
                activeHistoryId === item.id
                  ? dark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-100 text-blue-700'
                  : dark ? 'hover:bg-gray-800/50 text-gray-400 hover:text-gray-200' : 'hover:bg-gray-200/50 text-gray-500 hover:text-gray-800'
              }`}
            >
              <div className="truncate text-xs">{item.title}</div>
              <div className={`text-[10px] mt-0.5 ${activeHistoryId === item.id ? (dark ? 'text-blue-400/60' : 'text-blue-500/60') : (dark ? 'text-gray-600' : 'text-gray-400')}`}>{item.date}</div>
            </button>
          ))}
        </div>

        {/* Theme toggle at bottom */}
        <div className={`px-3 py-3 border-t ${dark ? 'border-gray-800/50' : 'border-gray-200/50'}`}>
          <button
            onClick={() => setDark((d) => !d)}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${dark ? 'hover:bg-gray-800/50 text-gray-400' : 'hover:bg-gray-200/50 text-gray-500'}`}
          >
            {dark ? (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
            浅色模式
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Empty state */}
        {messages.filter((m) => m.role !== 'system').length === 0 ? (
          <main className="flex-1 flex items-center justify-center px-6">
            <div className="text-center max-w-lg w-full">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold mx-auto mb-5 shadow-lg shadow-blue-500/20">
                P
              </div>
              <h2 className="text-xl font-semibold mb-2 tracking-tight">
                欢迎使用 PaperMind
              </h2>
              <p className={`text-sm mb-8 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>
                你的专属学术智能体，助你高效管理知识
              </p>

              <div className="grid gap-3">
                {QUICK_PROMPTS.map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleQuickPrompt(prompt.text)}
                    className={`flex items-center gap-3 px-5 py-4 rounded-2xl text-sm text-left transition-all duration-200 ${
                      dark
                        ? 'glass border border-gray-800/50 hover:border-gray-700 hover:bg-gray-800/60 text-gray-300'
                        : 'glass-light border border-gray-200 hover:border-gray-300 text-gray-700 shadow-sm'
                    }`}
                  >
                    <span className="text-xl">{prompt.icon}</span>
                    <span>{prompt.text}</span>
                    <svg className={`w-4 h-4 ml-auto shrink-0 ${dark ? 'text-gray-600' : 'text-gray-400'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          </main>
        ) : (
          /* Messages area */
          <main className="flex-1 overflow-y-auto px-4 py-6">
            <div className="max-w-2xl mx-auto space-y-5">
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} items-start gap-2.5`}>
                  {/* AI avatar */}
                  {msg.role !== 'user' && (
                    <div className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold mt-1 ${
                      msg.role === 'system'
                        ? 'bg-red-500/20 text-red-400'
                        : 'bg-gradient-to-br from-blue-500 to-purple-600 text-white'
                    }`}>
                      {msg.role === 'system' ? '!' : 'P'}
                    </div>
                  )}

                  <div
                    className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-br-md shadow-lg shadow-blue-500/20'
                        : msg.role === 'system'
                          ? 'bg-red-500/10 text-red-300 rounded-bl-md border border-red-500/20'
                          : dark
                            ? 'glass bg-gray-800/60 text-gray-100 rounded-bl-md border border-gray-700/50'
                            : 'glass-light bg-white/80 text-gray-800 rounded-bl-md border border-gray-200 shadow-sm'
                    }`}
                  >
                    {msg.role === 'ai' ? (
                      <div className="markdown-body">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkMath]}
                          rehypePlugins={[rehypeHighlight, rehypeKatex]}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    ) : msg.role === 'system' ? (
                      <div className="flex items-start gap-2">
                        <span>{msg.content}</span>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>

                  {/* User avatar */}
                  {msg.role === 'user' && (
                    <div className="w-7 h-7 rounded-full bg-gray-700 shrink-0 flex items-center justify-center text-xs font-medium text-gray-300 mt-1">
                      U
                    </div>
                  )}
                </div>
              ))}

              {/* Loading */}
              {loading && (
                <div className="flex justify-start items-start gap-2.5">
                  <div className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold mt-1 bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                    P
                  </div>
                  <div className={`px-4 py-3 rounded-2xl rounded-bl-md glass border border-gray-700/50 ${dark ? 'bg-gray-800/60' : 'bg-white/80'}`}>
                    <div className="flex items-center gap-2">
                      <span className={`text-sm ${dark ? 'text-gray-300' : 'text-gray-700'} pulse-text`}>
                        Agent 正在检索知识库...
                      </span>
                      <span className="flex gap-1">
                        <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </main>
        )}

        {/* Input bar */}
        <div className={`border-t transition-colors duration-300 ${dark ? 'glass border-gray-800/50' : 'glass-light border-gray-200/50'}`}>
          <div className="max-w-2xl mx-auto px-4 py-3">
            {/* Attachment tags */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {attachments.map((file, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs ${
                      dark ? 'bg-blue-600/20 text-blue-300' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span className="truncate max-w-[120px]">{file.name}</span>
                    <button onClick={() => removeAttachment(i)} className="hover:text-white ml-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              {/* File upload button */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                multiple
                accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.pptx,.png,.jpg"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className={`shrink-0 w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200 ${
                  loading
                    ? 'bg-gray-800/80 text-gray-600 cursor-not-allowed'
                    : dark
                      ? 'bg-gray-800/80 text-gray-400 hover:text-gray-200 hover:bg-gray-700/80'
                      : 'bg-gray-100/80 text-gray-500 hover:text-gray-700 hover:bg-gray-200/80'
                }`}
                title="上传文件"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>

              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={attachments.length > 0 ? "输入问题（可选）..." : "输入消息..."}
                  disabled={loading}
                  rows={1}
                  className={`w-full resize-none rounded-2xl px-4 py-2.5 pr-16 text-sm outline-none transition-all duration-200 ${
                    dark
                      ? 'bg-gray-800/80 text-gray-100 placeholder-gray-500 focus:ring-1 focus:ring-gray-600'
                      : 'bg-gray-100/80 text-gray-900 placeholder-gray-400 focus:ring-1 focus:ring-gray-300'
                  } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  style={{ maxHeight: '120px' }}
                  onInput={(e) => {
                    e.target.style.height = 'auto'
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
                  }}
                />
                <span className={`absolute right-3 bottom-2.5 text-[10px] ${dark ? 'text-gray-600' : 'text-gray-400'} pointer-events-none`}>
                  ↵ 发送
                </span>
              </div>
              <button
                onClick={() => sendMessage()}
                disabled={loading || (!input.trim() && attachments.length === 0)}
                className={`shrink-0 w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200 ${
                  loading || (!input.trim() && attachments.length === 0)
                    ? 'bg-gray-800/80 text-gray-600 cursor-not-allowed'
                    : 'bg-gradient-to-r from-blue-600 to-blue-500 text-white hover:from-blue-500 hover:to-blue-400 active:scale-95 shadow-lg shadow-blue-500/20'
                }`}
              >
                {loading ? (
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                    <path d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" fill="currentColor" className="opacity-75" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="-mr-0.5">
                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                  </svg>
                )}
              </button>
            </div>
            <p className={`text-center text-[10px] mt-1.5 ${dark ? 'text-gray-600' : 'text-gray-400'}`}>
              Enter 发送 · Shift + Enter 换行 · 支持 PDF / Word / TXT 文件
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
