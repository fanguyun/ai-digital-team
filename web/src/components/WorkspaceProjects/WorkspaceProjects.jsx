import { useState } from 'react'

import {
  Alert,
  Button,
  Card,
  Flex,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Tag,
} from 'antd'
import {
  FolderGit2,
  FolderOpen,
  GitBranch,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'

import { useMutation, useQuery } from '@cedarjs/web'

const WORKSPACE_PROJECTS = gql`
  query WorkspaceProjects {
    workspaceProjects {
      id
      key
      name
      repoPath
      defaultBranch
      symlinkPaths
      isBuiltin
      gitValid
      currentBranch
      branches
      dirty
      changedCount
      activeWorktreeCount
      gitError
    }
  }
`

const PROBE_GIT_REPO = gql`
  query ProbeGitRepository($repoPath: String!) {
    probeGitRepository(repoPath: $repoPath) {
      valid
      resolvedPath
      currentBranch
      defaultBranch
      branches
      dirty
      changedCount
      error
    }
  }
`

const CREATE_PROJECT = gql`
  mutation CreateWorkspaceProject($input: CreateWorkspaceProjectInput!) {
    createWorkspaceProject(input: $input) {
      id
      name
    }
  }
`

const UPDATE_PROJECT = gql`
  mutation UpdateWorkspaceProject(
    $id: ID!
    $input: UpdateWorkspaceProjectInput!
  ) {
    updateWorkspaceProject(id: $id, input: $input) {
      id
      name
    }
  }
`

const DELETE_PROJECT = gql`
  mutation DeleteWorkspaceProject($id: ID!) {
    deleteWorkspaceProject(id: $id) {
      id
    }
  }
`

const parseSymlinkText = (raw) =>
  String(raw || '')
    .split(/[\n,，]/)
    .map((item) => item.trim())
    .filter(Boolean)

const WorkspaceProjects = () => {
  const { data, loading, error, refetch } = useQuery(WORKSPACE_PROJECTS, {
    fetchPolicy: 'cache-and-network',
  })
  const { refetch: probeRepo } = useQuery(PROBE_GIT_REPO, {
    skip: true,
    fetchPolicy: 'no-cache',
  })
  const [probing, setProbing] = useState(false)
  const [createProject, { loading: creating }] = useMutation(CREATE_PROJECT)
  const [updateProject, { loading: updating }] = useMutation(UPDATE_PROJECT)
  const [deleteProject] = useMutation(DELETE_PROJECT)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [probeState, setProbeState] = useState(null)
  const [notice, setNotice] = useState(null)
  const [form] = Form.useForm()

  const projects = data?.workspaceProjects || []

  const openCreate = () => {
    setEditing(null)
    setProbeState(null)
    form.setFieldsValue({
      name: '',
      repoPath: '',
      defaultBranch: '',
      symlinkPathsText: '.env, node_modules',
    })
    setModalOpen(true)
  }

  const openEdit = (project) => {
    setEditing(project)
    setProbeState({
      valid: project.gitValid,
      branches: project.branches || [],
      defaultBranch: project.defaultBranch,
      error: project.gitError,
    })
    form.setFieldsValue({
      name: project.name,
      repoPath: project.repoPath,
      defaultBranch: project.defaultBranch,
      symlinkPathsText: (project.symlinkPaths || []).join(', '),
    })
    setModalOpen(true)
  }

  const canPickDirectory =
    typeof window !== 'undefined' &&
    typeof window.flockDesktop?.pickDirectory === 'function'

  const handleProbe = async (overrideRepoPath) => {
    const repoPath =
      typeof overrideRepoPath === 'string'
        ? overrideRepoPath
        : form.getFieldValue('repoPath')
    if (!String(repoPath || '').trim()) {
      setProbeState({ valid: false, error: '请先选择或输入本地 Git 仓库目录' })
      return
    }
    setProbing(true)
    try {
      const result = await probeRepo({ repoPath })
      const probe = result.data?.probeGitRepository
      setProbeState(probe || null)
      if (probe?.valid) {
        const updates = {}
        if (!form.getFieldValue('defaultBranch') && probe.defaultBranch) {
          updates.defaultBranch = probe.defaultBranch
        }
        if (!form.getFieldValue('name') && probe.resolvedPath) {
          const base = probe.resolvedPath.split('/').filter(Boolean).pop()
          if (base) updates.name = base
        }
        if (Object.keys(updates).length) form.setFieldsValue(updates)
      }
    } catch (probeError) {
      setProbeState({ valid: false, error: probeError.message })
    } finally {
      setProbing(false)
    }
  }

  const handlePickDirectory = async () => {
    if (!window.flockDesktop?.pickDirectory) return
    try {
      const currentPath = form.getFieldValue('repoPath')
      const picked = await window.flockDesktop.pickDirectory({
        title: '选择本地 Git 仓库目录',
        defaultPath:
          typeof currentPath === 'string' && currentPath.trim()
            ? currentPath.trim()
            : undefined,
      })
      if (!picked) return
      form.setFieldsValue({ repoPath: picked })
      await handleProbe(picked)
    } catch (pickError) {
      setProbeState({
        valid: false,
        error: pickError instanceof Error ? pickError.message : '选择目录失败',
      })
    }
  }

  const submit = async () => {
    let values
    try {
      values = await form.validateFields()
    } catch {
      return
    }
    setNotice(null)
    const symlinkPaths = parseSymlinkText(values.symlinkPathsText)
    try {
      if (editing) {
        await updateProject({
          variables: {
            id: editing.id,
            input: {
              name: values.name,
              defaultBranch: values.defaultBranch,
              symlinkPaths,
            },
          },
        })
        setNotice({ type: 'success', message: `已更新项目「${values.name}」` })
      } else {
        await createProject({
          variables: {
            input: {
              name: values.name,
              repoPath: values.repoPath,
              defaultBranch: values.defaultBranch || undefined,
              symlinkPaths,
            },
          },
        })
        setNotice({ type: 'success', message: `已登记项目「${values.name}」` })
      }
      setModalOpen(false)
      await refetch()
    } catch (submitError) {
      setNotice({ type: 'error', message: submitError.message })
    }
  }

  const handleDelete = async (project) => {
    setNotice(null)
    try {
      await deleteProject({ variables: { id: project.id } })
      setNotice({ type: 'success', message: `已移除项目「${project.name}」` })
      await refetch()
    } catch (deleteError) {
      setNotice({ type: 'error', message: deleteError.message })
    }
  }

  return (
    <section
      className="workspace-projects-panel"
      aria-label="多项目 Git 仓库与隔离并行设置"
    >
      <div className="workspace-projects-head">
        <div>
          <h2>
            <FolderGit2 size={17} aria-hidden="true" /> 项目仓库管理（Worktree
            并行）
          </h2>
          <p>
            登记本机 Git 仓库后，新建工程任务可按项目自动创建独立 Worktree
            并发执行，验收后一键本地合并（不自动 push）。
          </p>
        </div>
        <Flex gap={8}>
          <Button
            icon={<RefreshCw size={14} aria-hidden="true" />}
            loading={loading}
            onClick={() => void refetch()}
          >
            刷新
          </Button>
          <Button
            type="primary"
            icon={<Plus size={14} aria-hidden="true" />}
            onClick={openCreate}
          >
            登记项目仓库
          </Button>
        </Flex>
      </div>

      {notice && (
        <Alert
          style={{ marginBottom: 12 }}
          type={notice.type}
          title={notice.message}
          showIcon
          closable
          onClose={() => setNotice(null)}
        />
      )}
      {error && (
        <Alert
          style={{ marginBottom: 12 }}
          type="error"
          showIcon
          title="暂时无法加载项目仓库列表"
          description={error.message}
        />
      )}

      <div className="workspace-projects-grid">
        {projects.map((project) => (
          <Card
            key={project.id}
            size="small"
            className="workspace-project-card"
          >
            <div className="workspace-project-top">
              <div>
                <strong>{project.name}</strong>
                {project.isBuiltin && <Tag color="green">内置</Tag>}
                <Tag color={project.gitValid ? 'default' : 'error'}>
                  {project.gitValid
                    ? project.dirty
                      ? `${project.changedCount} 处未提交`
                      : '工作区干净'
                    : '仓库异常'}
                </Tag>
              </div>
              <Flex gap={4}>
                <Button size="small" onClick={() => openEdit(project)}>
                  配置
                </Button>
                {!project.isBuiltin && (
                  <Popconfirm
                    title={`确定移除项目「${project.name}」？`}
                    description="仅删除登记记录，不会删除本机仓库文件。"
                    okText="移除"
                    cancelText="取消"
                    onConfirm={() => void handleDelete(project)}
                  >
                    <Button
                      size="small"
                      danger
                      type="text"
                      icon={<Trash2 size={14} aria-hidden="true" />}
                      aria-label={`移除项目 ${project.name}`}
                    />
                  </Popconfirm>
                )}
              </Flex>
            </div>
            <code className="workspace-project-path">{project.repoPath}</code>
            <div className="workspace-project-meta">
              <span>
                <GitBranch size={13} aria-hidden="true" /> 默认分支：
                <b>{project.defaultBranch}</b>
                {project.currentBranch &&
                  project.currentBranch !== project.defaultBranch && (
                    <em>（当前：{project.currentBranch}）</em>
                  )}
              </span>
              <span>活跃 Worktree：{project.activeWorktreeCount}</span>
            </div>
            {project.symlinkPaths?.length > 0 && (
              <div className="workspace-project-symlinks">
                软链文件：
                {project.symlinkPaths.map((item) => (
                  <code key={item}>{item}</code>
                ))}
              </div>
            )}
            {project.gitError && (
              <p className="workspace-project-error" role="alert">
                {project.gitError}
              </p>
            )}
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? `配置项目 · ${editing.name}` : '登记本地 Git 仓库'}
        okText={editing ? '保存配置' : '登记项目'}
        cancelText="取消"
        confirmLoading={creating || updating}
        onCancel={() => setModalOpen(false)}
        onOk={() => void submit()}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item label="本地 Git 仓库绝对路径" required>
            <Flex gap={8}>
              <Form.Item
                name="repoPath"
                noStyle
                rules={[
                  { required: true, message: '请选择或输入仓库绝对路径' },
                ]}
              >
                <Input
                  style={{ flex: 1 }}
                  disabled={Boolean(editing)}
                  placeholder="/Users/fan/my-project"
                  onBlur={() => {
                    if (!editing && form.getFieldValue('repoPath')?.trim()) {
                      void handleProbe()
                    }
                  }}
                />
              </Form.Item>
              {!editing && canPickDirectory && (
                <Button
                  type="primary"
                  icon={<FolderOpen size={14} />}
                  loading={probing}
                  onClick={() => void handlePickDirectory()}
                >
                  选择目录
                </Button>
              )}
              {!editing && (
                <Button loading={probing} onClick={() => void handleProbe()}>
                  探测仓库
                </Button>
              )}
            </Flex>
          </Form.Item>

          {probeState && !probeState.valid && (
            <Alert
              style={{ marginBottom: 12 }}
              type="error"
              showIcon
              title={probeState.error || '仓库检测失败'}
            />
          )}
          {probeState?.valid && (
            <Alert
              style={{ marginBottom: 12 }}
              type="success"
              showIcon
              title={`已识别有效 Git 仓库（检测到 ${probeState.branches?.length || 0} 个本地分支）`}
            />
          )}

          <Form.Item
            name="name"
            label="项目名称"
            rules={[{ required: true, message: '请填写项目名称' }, { max: 80 }]}
          >
            <Input placeholder="例如：个人官网 / 内部工具" />
          </Form.Item>

          <Form.Item
            name="defaultBranch"
            label="默认基线分支"
            extra="新建任务默认从此分支切出 Worktree，验收通过默认合并回此本地分支"
          >
            {probeState?.branches?.length ? (
              <Select
                options={probeState.branches.map((branch) => ({
                  label: branch,
                  value: branch,
                }))}
              />
            ) : (
              <Input placeholder="留空则自动使用仓库当前分支（如 main）" />
            )}
          </Form.Item>

          <Form.Item
            name="symlinkPathsText"
            label="Worktree 按需软链的本地文件/目录（可选）"
            extra="多个用逗号或换行分隔，例如 .env, node_modules；仅允许仓库内相对路径，且不纳入代码 Diff 与提交。"
          >
            <Input.TextArea rows={2} placeholder=".env, node_modules" />
          </Form.Item>
        </Form>
      </Modal>
    </section>
  )
}

export default WorkspaceProjects
