import { useEffect, useState } from 'react'

import { Alert, Button, Card, Form, Input } from 'antd'
import { Check, Lock, RotateCcw, User } from 'lucide-react'

import { useAuth } from 'src/auth'
import UserAvatar, {
  DEFAULT_USER_AVATAR_ID,
  USER_AVATAR_PRESETS,
} from 'src/components/UserAvatar/UserAvatar'
import {
  MAX_NICKNAME_LENGTH,
  resolveDisplayName,
  useUserProfile,
} from 'src/lib/userProfile'

export default function AccountSecuritySettings() {
  const { user } = useAuth()
  const username = user?.username || 'Fan'
  const { profile, displayName, updateProfile, resetProfile } =
    useUserProfile(username)
  const [profileForm] = Form.useForm()
  const [profileNotice, setProfileNotice] = useState(null)
  const [draftNickname, setDraftNickname] = useState(profile.nickname)

  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    setDraftNickname(profile.nickname)
    profileForm.setFieldsValue({ nickname: profile.nickname })
  }, [profile.nickname, profileForm])

  const previewName = resolveDisplayName({ nickname: draftNickname }, username)
  const isDefaultProfile =
    profile.avatarId === DEFAULT_USER_AVATAR_ID && !profile.nickname

  const handleAvatarSelect = (avatarId) => {
    updateProfile({ avatarId })
    const preset = USER_AVATAR_PRESETS.find((item) => item.id === avatarId)
    setProfileNotice({
      type: 'success',
      text: `头像已切换为「${preset?.label || '字母首字'}」，立即生效。`,
    })
  }

  const handleAvatarKeyDown = (event, index) => {
    const stepKeys = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    }
    const delta = stepKeys[event.key]
    if (!delta) return
    event.preventDefault()
    const nextIndex =
      (index + delta + USER_AVATAR_PRESETS.length) % USER_AVATAR_PRESETS.length
    const nextPreset = USER_AVATAR_PRESETS[nextIndex]
    handleAvatarSelect(nextPreset.id)
    const buttons = event.currentTarget
      .closest('[role="radiogroup"]')
      ?.querySelectorAll('[role="radio"]')
    buttons?.[nextIndex]?.focus()
  }

  const handleNicknameSubmit = (values) => {
    const nextNickname = String(values.nickname ?? '').trim()
    updateProfile({ nickname: nextNickname })
    setProfileNotice({
      type: 'success',
      text: nextNickname
        ? `昵称已更新为「${nextNickname}」，立即生效。`
        : `已清空昵称，恢复显示登录账号「${username}」。`,
    })
  }

  const handleResetProfile = () => {
    resetProfile()
    setDraftNickname('')
    profileForm.setFieldsValue({ nickname: '' })
    setProfileNotice({
      type: 'success',
      text: '已恢复默认头像与登录账号显示。',
    })
  }

  const handleSubmit = async (values) => {
    setNotice(null)
    setSubmitting(true)
    try {
      const response = await fetch('/.api/functions/auth', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setNotice({
          type: 'error',
          text: payload?.message || `修改失败（HTTP ${response.status}）`,
        })
        return
      }
      form.resetFields()
      setNotice({
        type: 'success',
        text: '登录密码已更新，立即生效。',
      })
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : '网络请求失败',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="account-settings-stack">
      <Card
        className="settings-section-card"
        title={
          <span
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <User size={15} aria-hidden="true" />
            <span>个人资料</span>
          </span>
        }
        extra={
          <Button
            size="small"
            icon={<RotateCcw size={13} aria-hidden="true" />}
            disabled={isDefaultProfile}
            onClick={handleResetProfile}
          >
            恢复默认
          </Button>
        }
      >
        {profileNotice && (
          <Alert
            type={profileNotice.type}
            title={profileNotice.text}
            showIcon
            closable
            onClose={() => setProfileNotice(null)}
            style={{ marginBottom: 16 }}
          />
        )}

        <div className="profile-preview-bar">
          <UserAvatar
            avatarId={profile.avatarId}
            name={previewName}
            size={48}
          />
          <div className="profile-preview-meta">
            <strong>{previewName}</strong>
            <span>团队所有者 · 登录账号 @{username}</span>
            <small>
              头像与昵称仅保存在当前桌面端，用于界面展示，不影响登录账号。
            </small>
          </div>
        </div>

        <div className="profile-field-block">
          <span className="profile-field-label" id="user-avatar-picker-label">
            选择预设头像
          </span>
          <div
            className="avatar-preset-grid"
            role="radiogroup"
            aria-labelledby="user-avatar-picker-label"
          >
            {USER_AVATAR_PRESETS.map((preset, index) => {
              const selected = profile.avatarId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected ? 0 : -1}
                  title={preset.description}
                  className={`avatar-preset-item${selected ? ' is-selected' : ''}`}
                  onClick={() => handleAvatarSelect(preset.id)}
                  onKeyDown={(event) => handleAvatarKeyDown(event, index)}
                >
                  <UserAvatar
                    avatarId={preset.id}
                    name={displayName}
                    size={44}
                  />
                  <span>{preset.label}</span>
                  {selected && (
                    <span className="avatar-preset-check" aria-hidden="true">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <Form
          form={profileForm}
          layout="vertical"
          initialValues={{ nickname: profile.nickname }}
          style={{ maxWidth: 380, marginTop: 18 }}
          onFinish={handleNicknameSubmit}
        >
          <Form.Item
            name="nickname"
            label="显示昵称"
            extra={`最多 ${MAX_NICKNAME_LENGTH} 个字符，留空时显示登录账号「${username}」。`}
          >
            <Input
              maxLength={MAX_NICKNAME_LENGTH}
              allowClear
              placeholder={username}
              onChange={(event) => setDraftNickname(event.target.value)}
            />
          </Form.Item>
          <Button type="primary" htmlType="submit">
            保存昵称
          </Button>
        </Form>
      </Card>

      <Card
        className="settings-section-card"
        title={
          <span
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <Lock size={15} aria-hidden="true" />
            <span>修改本机登录密码</span>
          </span>
        }
      >
        {notice && (
          <Alert
            type={notice.type}
            title={notice.text}
            showIcon
            closable
            onClose={() => setNotice(null)}
            style={{ marginBottom: 16 }}
          />
        )}
        <Form
          form={form}
          layout="vertical"
          style={{ maxWidth: 380 }}
          onFinish={(values) => void handleSubmit(values)}
        >
          <Form.Item
            name="currentPassword"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 6, message: '新密码至少 6 个字符' },
              { max: 200, message: '新密码最多 200 个字符' },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve()
                  }
                  return Promise.reject(new Error('两次输入的新密码不一致'))
                },
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={submitting}>
            保存新密码
          </Button>
        </Form>
        <p
          style={{
            marginTop: 14,
            marginBottom: 0,
            fontSize: 12,
            color: 'var(--muted-foreground)',
            lineHeight: 1.6,
          }}
        >
          修改后当前数据库立即生效。如使用 <code>yarn desktop:hot</code>{' '}
          热更新自动登录，请同步更新仓库 <code>.env</code> 中的{' '}
          <code>AUTH_PASSWORD</code>；正式打包版 <code>Flock.app</code>{' '}
          下次重新打开时用新密码登录一次即可。
        </p>
      </Card>
    </div>
  )
}
