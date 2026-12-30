import { useState } from 'react'

import { Alert, Button, Card, Form, Input } from 'antd'
import { Lock } from 'lucide-react'

export default function AccountSecuritySettings() {
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState(null)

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
    <Card
      className="settings-section-card"
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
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
  )
}
