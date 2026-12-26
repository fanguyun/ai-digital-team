import { useEffect, useRef, useState } from 'react'

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  ExternalLink,
  MessageSquare,
  MessageSquarePlus,
  Monitor,
  RefreshCw,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'

import { useMutation } from '@cedarjs/web'

import { UPLOAD_TASK_IMAGE_MUTATION } from './workbenchQueries'

const QUICK_URLS = [
  'http://localhost:8910',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:8080',
]

const normalizeUrl = (raw) => {
  const value = String(raw || '').trim()
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  if (/^localhost\b|^127\.0\.0\.1\b/i.test(value)) return `http://${value}`
  return `https://${value}`
}

const WorkbenchBrowserTab = ({
  htmlPreview = null,
  onClearHtmlPreview,
  onInsertFile,
  onSendPromptToChat,
}) => {
  const supportsWebview = Boolean(
    typeof window !== 'undefined' && window.flockDesktop?.supportsWebview
  )
  const [urlInput, setUrlInput] = useState('http://localhost:8910')
  const [activeUrl, setActiveUrl] = useState('http://localhost:8910')
  const [viewport, setViewport] = useState('desktop')
  const [reloadNonce, setReloadNonce] = useState(0)
  const [consoleLogs, setConsoleLogs] = useState([])
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [statusNotice, setStatusNotice] = useState('')
  const webviewRef = useRef(null)

  const [uploadTaskImage, { loading: capturing }] = useMutation(
    UPLOAD_TASK_IMAGE_MUTATION
  )

  useEffect(() => {
    if (!supportsWebview || htmlPreview) return undefined
    const node = webviewRef.current
    if (!node || typeof node.addEventListener !== 'function') return undefined

    const onConsoleMessage = (event) => {
      if (event.level >= 2) {
        setConsoleLogs((prev) =>
          [
            ...prev,
            {
              id: `${Date.now()}-${prev.length}`,
              level: event.level >= 3 ? 'error' : 'warn',
              message: String(event.message || '').slice(0, 400),
              source: event.sourceId
                ? `${event.sourceId}:${event.line || 0}`
                : '',
            },
          ].slice(-50)
        )
      }
    }

    const onFailLoad = (event) => {
      if (event.errorCode === -3) return
      setConsoleLogs((prev) =>
        [
          ...prev,
          {
            id: `${Date.now()}-${prev.length}`,
            level: 'error',
            message: `页面加载失败 (${event.errorCode}): ${event.errorDescription || ''}`,
            source: event.validatedURL || activeUrl,
          },
        ].slice(-50)
      )
    }

    node.addEventListener('console-message', onConsoleMessage)
    node.addEventListener('did-fail-load', onFailLoad)
    return () => {
      node.removeEventListener('console-message', onConsoleMessage)
      node.removeEventListener('did-fail-load', onFailLoad)
    }
  }, [supportsWebview, activeUrl, reloadNonce, htmlPreview])

  const navigate = (raw) => {
    const next = normalizeUrl(raw)
    if (!next) return
    onClearHtmlPreview?.()
    setConsoleLogs([])
    setStatusNotice('')
    setUrlInput(next)
    setActiveUrl(next)
    setReloadNonce((n) => n + 1)
  }

  const handleOpenExternal = () => {
    if (!activeUrl) return
    if (window.flockDesktop?.openExternal) {
      void window.flockDesktop.openExternal(activeUrl)
    } else {
      window.open(activeUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const handleCaptureScreenshot = async () => {
    if (!supportsWebview || !webviewRef.current?.capturePage) {
      setStatusNotice('页面截图仅支持 Electron 桌面端预览模式。')
      return
    }
    try {
      const image = await webviewRef.current.capturePage()
      const dataUrl = image?.toDataURL?.()
      if (!dataUrl) {
        setStatusNotice('未能截取当前页面画面。')
        return
      }
      const res = await uploadTaskImage({
        variables: {
          input: {
            dataUrl,
            name: `preview-${Date.now()}.png`,
          },
        },
      })
      const saved = res.data?.uploadTaskImage
      if (saved) {
        onInsertFile?.({ name: saved.label, path: saved.path })
        setStatusNotice(`已截图并附加到对话：${saved.label}`)
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? err.message : '截图上传失败')
    }
  }

  const handleSendErrorsToAgent = () => {
    if (!onSendPromptToChat || consoleLogs.length === 0) return
    const summary = consoleLogs
      .slice(-10)
      .map(
        (item) =>
          `[${item.level.toUpperCase()}] ${item.message}${item.source ? ` (${item.source})` : ''}`
      )
      .join('\n')
    onSendPromptToChat(
      `预览页面 \`${activeUrl}\` 捕获到以下 Console 报错，请帮我排查原因并给出修复方案：\n\n\`\`\`\n${summary}\n\`\`\``
    )
  }

  const handleBack = () => {
    if (supportsWebview && webviewRef.current?.canGoBack?.()) {
      webviewRef.current.goBack()
    }
  }

  const handleForward = () => {
    if (supportsWebview && webviewRef.current?.canGoForward?.()) {
      webviewRef.current.goForward()
    }
  }

  const handleReload = () => {
    if (htmlPreview) return
    setConsoleLogs([])
    if (supportsWebview && webviewRef.current?.reload) {
      webviewRef.current.reload()
    } else {
      setReloadNonce((n) => n + 1)
    }
  }

  const errorCount = consoleLogs.length

  return (
    <div className="wb-tab-panel">
      {htmlPreview ? (
        <div className="wb-html-banner">
          <span className="wb-html-banner-title" title={htmlPreview.title}>
            HTML 预览：{htmlPreview.title}
          </span>
          <div className="wb-preview-actions">
            <button
              type="button"
              className={`wb-icon-btn${viewport === 'desktop' ? ' is-active' : ''}`}
              aria-label="桌面视口"
              aria-pressed={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
            >
              <Monitor size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`wb-icon-btn${viewport === 'mobile' ? ' is-active' : ''}`}
              aria-label="移动视口"
              aria-pressed={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
            >
              <Smartphone size={13} aria-hidden="true" />
            </button>
            {onClearHtmlPreview && (
              <button
                type="button"
                className="wb-chip-btn"
                onClick={onClearHtmlPreview}
              >
                <X size={11} aria-hidden="true" />
                <span>返回网页</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="wb-browser-bar">
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="后退"
              disabled={!supportsWebview}
              onClick={handleBack}
            >
              <ArrowLeft size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="前进"
              disabled={!supportsWebview}
              onClick={handleForward}
            >
              <ArrowRight size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="刷新页面"
              onClick={handleReload}
            >
              <RefreshCw size={12} aria-hidden="true" />
            </button>

            <input
              type="text"
              aria-label="预览地址"
              className="wb-browser-url"
              value={urlInput}
              placeholder="输入 URL 或 localhost:端口…"
              onChange={(event) => setUrlInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  navigate(urlInput)
                }
              }}
            />

            <button
              type="button"
              className={`wb-icon-btn${viewport === 'desktop' ? ' is-active' : ''}`}
              aria-label="桌面视口"
              aria-pressed={viewport === 'desktop'}
              title="桌面视口"
              onClick={() => setViewport('desktop')}
            >
              <Monitor size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`wb-icon-btn${viewport === 'mobile' ? ' is-active' : ''}`}
              aria-label="移动视口"
              aria-pressed={viewport === 'mobile'}
              title="移动视口（390px）"
              onClick={() => setViewport('mobile')}
            >
              <Smartphone size={13} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="截图发给对话"
              title="截图发给对话（桌面端）"
              disabled={capturing}
              onClick={() => void handleCaptureScreenshot()}
            >
              <Camera size={13} aria-hidden="true" />
            </button>
            {onSendPromptToChat && (
              <button
                type="button"
                className="wb-icon-btn"
                aria-label="引用 URL 到对话"
                title="引用 URL 到对话"
                onClick={() =>
                  onSendPromptToChat(
                    `请结合这个预览地址核查：\n${activeUrl}\n\n`
                  )
                }
              >
                <MessageSquarePlus size={13} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="wb-icon-btn"
              aria-label="在系统浏览器打开"
              title="在系统浏览器打开"
              onClick={handleOpenExternal}
            >
              <ExternalLink size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="wb-quick-row">
            {QUICK_URLS.map((url) => (
              <button
                key={url}
                type="button"
                className={`wb-chip-btn is-mono${activeUrl === url ? ' is-active' : ''}`}
                onClick={() => navigate(url)}
              >
                {url.replace(/^http:\/\//, '')}
              </button>
            ))}
            {errorCount > 0 && (
              <button
                type="button"
                className="wb-chip-btn is-error"
                style={{ marginLeft: 'auto' }}
                onClick={() => setConsoleOpen((prev) => !prev)}
              >
                <AlertTriangle size={11} aria-hidden="true" />
                <span>报错 {errorCount}</span>
              </button>
            )}
          </div>
        </>
      )}

      {statusNotice && (
        <div className="wb-notice" role="status">
          {statusNotice}
        </div>
      )}

      {!htmlPreview && !supportsWebview && (
        <div className="wb-notice">
          当前为浏览器模式，部分外部站点可能禁止 iframe
          嵌入；可点击右上角在系统浏览器打开，桌面端自动启用受限 webview。
        </div>
      )}

      <div className="wb-browser-stage">
        <div
          className={`wb-browser-frame-wrap${viewport === 'mobile' ? ' is-mobile' : ''}`}
        >
          {htmlPreview ? (
            <iframe
              key={htmlPreview.title}
              srcDoc={htmlPreview.html}
              title={htmlPreview.title}
              sandbox="allow-scripts"
              className="wb-browser-frame"
            />
          ) : supportsWebview ? (
            <webview
              ref={webviewRef}
              key={`${activeUrl}-${reloadNonce}`}
              src={activeUrl}
              // eslint-disable-next-line react/no-unknown-property
              partition="persist:workbench-preview"
              className="wb-browser-frame"
            />
          ) : (
            <iframe
              key={`${activeUrl}-${reloadNonce}`}
              src={activeUrl}
              title="内置浏览器预览"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              className="wb-browser-frame"
            />
          )}
        </div>
      </div>

      {consoleOpen && consoleLogs.length > 0 && (
        <div className="wb-console-panel">
          <div className="wb-preview-head">
            <div className="wb-preview-meta">
              <strong>Console 报错（{consoleLogs.length}）</strong>
            </div>
            <div className="wb-preview-actions">
              {onSendPromptToChat && (
                <button
                  type="button"
                  className="wb-chip-btn"
                  onClick={handleSendErrorsToAgent}
                >
                  <MessageSquare size={11} aria-hidden="true" />
                  <span>发给 Agent 排查</span>
                </button>
              )}
              <button
                type="button"
                className="wb-icon-btn"
                aria-label="清空报错"
                onClick={() => {
                  setConsoleLogs([])
                  setConsoleOpen(false)
                }}
              >
                <Trash2 size={12} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="wb-console-list">
            {consoleLogs.map((item) => (
              <div key={item.id} className={`wb-console-item is-${item.level}`}>
                <code>{item.message}</code>
                {item.source && <span>{item.source}</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default WorkbenchBrowserTab
