import { useMemo } from 'react'

import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { yaml } from '@codemirror/lang-yaml'
import { githubDark, githubLight } from '@uiw/codemirror-theme-github'
import CodeMirror, { EditorView } from '@uiw/react-codemirror'

import { useTheme } from 'src/theme'

const extensionsForLanguage = (language, wordWrap) => {
  const extensions = []
  switch (language) {
    case 'ts':
      extensions.push(javascript({ typescript: true }))
      break
    case 'tsx':
      extensions.push(javascript({ typescript: true, jsx: true }))
      break
    case 'js':
      extensions.push(javascript())
      break
    case 'jsx':
      extensions.push(javascript({ jsx: true }))
      break
    case 'json':
      extensions.push(json())
      break
    case 'css':
      extensions.push(css())
      break
    case 'html':
      extensions.push(html())
      break
    case 'markdown':
      extensions.push(markdown())
      break
    case 'python':
      extensions.push(python())
      break
    case 'sql':
      extensions.push(sql())
      break
    case 'yaml':
      extensions.push(yaml())
      break
    default:
      break
  }

  if (wordWrap) {
    extensions.push(EditorView.lineWrapping)
  }

  return extensions
}

const BASIC_SETUP = {
  lineNumbers: true,
  foldGutter: true,
  highlightActiveLine: true,
  highlightActiveLineGutter: true,
  searchKeymap: true,
  autocompletion: false,
  closeBrackets: false,
  bracketMatching: true,
}

/**
 * 只读代码阅读器（基于 CodeMirror 6）：
 * 支持语法高亮、行号、代码折叠、⌘F 页内搜索、软换行与亮/暗主题同步。
 */
const CodePreview = ({
  content = '',
  language = 'ts',
  maxHeight = '68vh',
  wordWrap = false,
  className = '',
}) => {
  const { theme } = useTheme()
  const extensions = useMemo(
    () => extensionsForLanguage(language, wordWrap),
    [language, wordWrap]
  )

  return (
    <div
      className={`code-preview code-preview-cm ${className}`.trim()}
      data-language={language || 'plain'}
    >
      <CodeMirror
        value={content}
        editable={false}
        readOnly
        theme={theme === 'dark' ? githubDark : githubLight}
        maxHeight={maxHeight}
        extensions={extensions}
        basicSetup={BASIC_SETUP}
      />
    </div>
  )
}

export default CodePreview
