import assert from 'node:assert/strict'
import test from 'node:test'

import { loadAgentManifest } from '../scripts/agent-manifest.mjs'
import { buildHarnessRules } from '../scripts/sync-deepseek-harness.mjs'
import {
  buildCodexGlobalAgentsSnippet,
  buildSkillDescription,
} from '../scripts/sync-plugin.mjs'

test('buildSkillDescription 为入口岗位与专业岗位生成含触发场景的描述', () => {
  const manifest = loadAgentManifest()
  const main = manifest.agents.find((agent) => agent.slug === 'main-agent')
  const swe = manifest.agents.find(
    (agent) => agent.slug === 'software-engineer-agent'
  )

  const mainDesc = buildSkillDescription(
    main,
    '个人数字团队的默认入口与任务协调中枢。',
    manifest.agents.length
  )
  assert.match(
    mainDesc,
    new RegExp(`匹配 ${manifest.agents.length} 个数字员工`)
  )
  assert.match(mainDesc, /默认优先调用/)

  const sweDesc = buildSkillDescription(
    swe,
    '把已确认的产品方案转化为可靠、可维护、可部署的工程实现。',
    manifest.agents.length
  )
  assert.match(sweDesc, /适用场景：/)
  assert.match(sweDesc, /代码实现/)
})

test('buildCodexGlobalAgentsSnippet 动态输出全量岗位索引且不含本机绝对路径', () => {
  const manifest = loadAgentManifest()
  const snippet = buildCodexGlobalAgentsSnippet(manifest)

  assert.match(
    snippet,
    new RegExp(`其余 ${manifest.agents.length - 1} 个专业岗位`)
  )
  assert.match(
    snippet,
    new RegExp(`岗位索引（共 ${manifest.agents.length} 个）`)
  )
  assert.match(snippet, /`\$main-agent`/)
  assert.match(snippet, /`\$software-engineer-agent`/)
  assert.match(snippet, /本次使用：/)
  assert.doesNotMatch(snippet, /\/Users\//)
})

test('buildHarnessRules 动态输出 DSH 常驻入口规则与全量岗位索引', () => {
  const manifest = loadAgentManifest()
  const rules = buildHarnessRules(manifest)

  assert.match(rules, new RegExp(`岗位索引（共 ${manifest.agents.length} 个）`))
  assert.match(rules, /`main-agent` \/ `\/main-agent`/)
  assert.match(
    rules,
    /`software-engineer-agent` \/ `\/software-engineer-agent`/
  )
  assert.match(rules, /`skill` 工具/)
  assert.match(rules, /本次使用：/)
  assert.doesNotMatch(rules, /\/Users\//)
})
