import { useEffect, useState } from 'react'

import { Alert, Flex, Input, Modal, Select } from 'antd'

import { useMutation } from '@cedarjs/web'

const SAVE_LOCAL_KNOWLEDGE = gql`
  mutation SaveLocalKnowledgeNote($input: SaveLocalKnowledgeNoteInput!) {
    saveLocalKnowledgeNote(input: $input) {
      id
      path
      title
      projectKey
      tags
      createdAt
    }
  }
`

const SaveKnowledgeModal = ({
  open,
  initialTitle = '',
  initialContent = '',
  initialProjectKey = '',
  projects = [],
  sourceType = 'manual',
  sourceRef = '',
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('')
  const [projectKey, setProjectKey] = useState('_global')
  const [tagsText, setTagsText] = useState('')
  const [content, setContent] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [savedPath, setSavedPath] = useState('')
  const [saveNote, { loading: saving }] = useMutation(SAVE_LOCAL_KNOWLEDGE)

  useEffect(() => {
    if (!open) return
    setTitle((initialTitle || '').slice(0, 120))
    setProjectKey(initialProjectKey || '_global')
    setTagsText('')
    setContent(initialContent || '')
    setErrorMsg('')
    setSavedPath('')
  }, [open, initialTitle, initialContent, initialProjectKey])

  const projectOptions = [
    { value: '_global', label: '全局知识（所有项目可复用）' },
    ...projects.map((p) => ({ value: p.key, label: p.name })),
  ]

  const handleSave = async () => {
    const cleanTitle = title.trim()
    const cleanContent = content.trim()
    if (!cleanTitle) {
      setErrorMsg('请填写知识标题')
      return
    }
    if (!cleanContent) {
      setErrorMsg('知识正文不能为空')
      return
    }
    setErrorMsg('')
    const tags = tagsText
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 12)
    try {
      const res = await saveNote({
        variables: {
          input: {
            title: cleanTitle,
            content: cleanContent,
            projectKey: projectKey === '_global' ? null : projectKey,
            tags,
            sourceType,
            sourceRef,
          },
        },
      })
      const saved = res?.data?.saveLocalKnowledgeNote
      setSavedPath(saved?.path || '')
      onSaved?.(saved)
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '保存知识条目失败')
    }
  }

  return (
    <Modal
      open={open}
      title="沉淀到项目知识库"
      okText={savedPath ? '完成' : '保存知识'}
      cancelText={savedPath ? '关闭' : '取消'}
      confirmLoading={saving}
      onCancel={onClose}
      onOk={() => {
        if (savedPath) {
          onClose?.()
          return
        }
        void handleSave()
      }}
      destroyOnHidden
      width={620}
    >
      <Flex vertical gap={12}>
        {errorMsg && <Alert type="error" showIcon message={errorMsg} />}
        {savedPath && (
          <Alert
            type="success"
            showIcon
            message="已沉淀到本地知识库（不污染项目 Git）"
            description={<code>{savedPath}</code>}
          />
        )}
        <div>
          <label
            htmlFor="save-kb-title"
            style={{ display: 'block', fontSize: 12.5, marginBottom: 4 }}
          >
            标题
          </label>
          <Input
            id="save-kb-title"
            maxLength={120}
            value={title}
            disabled={Boolean(savedPath)}
            placeholder="例如：登录超时排查结论"
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <Flex gap={12}>
          <div style={{ flex: 1 }}>
            <label
              htmlFor="save-kb-project"
              style={{ display: 'block', fontSize: 12.5, marginBottom: 4 }}
            >
              归属项目
            </label>
            <Select
              id="save-kb-project"
              style={{ width: '100%' }}
              value={projectKey}
              disabled={Boolean(savedPath)}
              options={projectOptions}
              onChange={setProjectKey}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label
              htmlFor="save-kb-tags"
              style={{ display: 'block', fontSize: 12.5, marginBottom: 4 }}
            >
              标签（逗号或空格分隔）
            </label>
            <Input
              id="save-kb-tags"
              value={tagsText}
              disabled={Boolean(savedPath)}
              placeholder="例如：排查 鉴权 架构"
              onChange={(e) => setTagsText(e.target.value)}
            />
          </div>
        </Flex>
        <div>
          <label
            htmlFor="save-kb-content"
            style={{ display: 'block', fontSize: 12.5, marginBottom: 4 }}
          >
            正文（Markdown）
          </label>
          <Input.TextArea
            id="save-kb-content"
            rows={8}
            value={content}
            disabled={Boolean(savedPath)}
            placeholder="可精简编辑后再保存；后续同项目对话会自动检索并作为参考上下文注入。"
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
      </Flex>
    </Modal>
  )
}

export default SaveKnowledgeModal
