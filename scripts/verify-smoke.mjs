#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const repoRoot = process.cwd()
const jestBin = path.join(repoRoot, 'node_modules/.bin/jest')
const eslintBin = path.join(repoRoot, 'node_modules/.bin/eslint')

const runStep = (name, cmd, args) => {
  process.stdout.write(`\n[smoke] ${name}...\n`)
  const result = spawnSync(cmd, args, {
    cwd: repoRoot,
    stdio: 'inherit',
    env: process.env,
  })
  if (result.status !== 0) {
    process.stderr.write(`[smoke] FAIL: ${name} (exit ${result.status})\n`)
    process.exit(result.status || 1)
  }
  process.stdout.write(`[smoke] PASS: ${name}\n`)
}

runStep('API unit tests', jestBin, [
  '--config',
  'api/jest.unit.config.js',
  '--testMatch',
  '**/api/src/lib/agentDispatch.test.ts',
  '--testMatch',
  '**/api/src/lib/localKnowledge.test.ts',
  '--testMatch',
  '**/api/src/lib/sqliteServices.test.ts',
  '--testMatch',
  '**/api/src/services/taskRuns/taskRuns.groupByThread.test.ts',
  '--testMatch',
  '**/api/src/services/scenarios/scenarios.test.ts',
  '--testMatch',
  '**/api/src/lib/projectWorkbench.test.ts',
])

runStep('Web unit tests', jestBin, [
  '--config',
  'web/jest.config.js',
  '--watchAll=false',
  'web/src/components/TaskRuntimeDashboard/TaskRuntimeDashboard.test.tsx',
  'web/src/components/TaskRuntimeDashboard/activityGroups.test.ts',
  'web/src/components/TaskDetail/taskDetail.test.ts',
  'web/src/components/ActionCenter/ActionCenter.test.jsx',
  'web/src/components/ScenarioWorkspace/scenarioMessageFormat.test.js',
  'web/src/components/ScenarioWorkspace/promptSnippets.test.js',
  'web/src/components/ScenarioWorkspace/threadPrefs.test.js',
  'web/src/components/ScenarioWorkspace/ScenarioThreadSidebar.test.jsx',
  'web/src/components/MarkdownDocument/codeHighlight.test.js',
  'web/src/components/MarkdownDocument/MarkdownDocument.test.jsx',
  'web/src/components/ThreadConversation/threadTurns.test.js',
  'web/src/components/ThreadConversation/ThreadConversationView.test.jsx',
  'web/src/components/ConversationWorkbench/ConversationWorkbench.test.jsx',
  'web/src/components/CapabilityHealthCenter/CapabilityHealthCenter.test.jsx',
])

runStep('ESLint core workbench files', eslintBin, [
  'api/src/lib/agentDispatch.ts',
  'api/src/lib/agentDispatch.test.ts',
  'api/src/lib/localKnowledge.ts',
  'api/src/lib/localKnowledge.test.ts',
  'api/src/lib/projectWorkbench.ts',
  'api/src/lib/projectWorkbench.test.ts',
  'api/src/services/projectWorkbench/projectWorkbench.ts',
  'api/src/services/knowledge/knowledge.ts',
  'api/src/services/taskRuns/taskRuns.ts',
  'api/src/services/taskRuns/taskRuns.groupByThread.test.ts',
  'api/src/services/scenarios/scenarios.ts',
  'api/src/services/scenarios/scenarios.test.ts',
  'api/src/services/calendar/calendar.ts',
  'web/src/components/AgentToolIcon/AgentToolIcon.jsx',
  'web/src/components/CapabilityHealthCenter/CapabilityHealthCenter.jsx',
  'web/src/components/CapabilityHealthCenter/CapabilityHealthCenter.test.jsx',
  'web/src/components/AppearanceSettings/AppearanceSettings.jsx',
  'web/src/components/ActionCenter/ActionCenter.jsx',
  'web/src/components/ActionCenter/ActionCenter.test.jsx',
  'web/src/components/CalendarWorkspace/CalendarWorkspace.jsx',
  'web/src/components/CommandPalette/CommandPalette.jsx',
  'web/src/components/WeeklyReport/WeeklyReport.jsx',
  'web/src/components/SaveKnowledgeModal/SaveKnowledgeModal.jsx',
  'web/src/components/TaskRuntimeDashboard/TaskRuntimeDashboard.tsx',
  'web/src/components/TaskRuntimeDashboard/TaskRuntimeDashboard.test.tsx',
  'web/src/components/TaskDetail/TaskDetail.tsx',
  'web/src/components/WorkspaceTopbar/WorkspaceTopbar.jsx',
  'web/src/pages/HomePage/HomePage.jsx',
  'web/src/components/TaskBoard/TaskBoard.jsx',
  'web/src/components/ScenarioWorkspace/ScenarioWorkspace.jsx',
  'web/src/components/ScenarioWorkspace/ScenarioThreadSidebar.jsx',
  'web/src/components/ScenarioWorkspace/ScenarioThreadSidebar.test.jsx',
  'web/src/components/ScenarioWorkspace/threadPrefs.js',
  'web/src/components/ScenarioWorkspace/threadPrefs.test.js',
  'web/src/components/ScenarioWorkspace/promptSnippets.js',
  'web/src/components/ScenarioWorkspace/promptSnippets.test.js',
  'web/src/components/ScenarioWorkspace/ScenarioComposer.jsx',
  'web/src/components/ScenarioWorkspace/ScenarioEditorDrawer.jsx',
  'web/src/components/ScenarioWorkspace/scenarioMessageFormat.js',
  'web/src/components/ScenarioWorkspace/scenarioMessageFormat.test.js',
  'web/src/components/MarkdownDocument/codeHighlight.js',
  'web/src/components/MarkdownDocument/codeHighlight.test.js',
  'web/src/components/MarkdownDocument/MarkdownDocument.jsx',
  'web/src/components/MarkdownDocument/MarkdownDocument.test.jsx',
  'web/src/components/ThreadConversation/threadTurns.js',
  'web/src/components/ThreadConversation/threadTurns.test.js',
  'web/src/components/ThreadConversation/InlineRunTrace.jsx',
  'web/src/components/ThreadConversation/ThreadConversationView.jsx',
  'web/src/components/ThreadConversation/ThreadConversationView.test.jsx',
  'web/src/components/ConversationWorkbench/workbenchQueries.js',
  'web/src/components/ConversationWorkbench/WorkbenchFilesTab.jsx',
  'web/src/components/ConversationWorkbench/WorkbenchGitTab.jsx',
  'web/src/components/ConversationWorkbench/WorkbenchArtifactsTab.jsx',
  'web/src/components/ConversationWorkbench/WorkbenchTerminalTab.jsx',
  'web/src/components/ConversationWorkbench/WorkbenchBrowserTab.jsx',
  'web/src/components/ConversationWorkbench/ConversationWorkbench.jsx',
  'web/src/components/ConversationWorkbench/ConversationWorkbench.test.jsx',
  'web/src/components/RunbookCenter/RunbookCenter.jsx',
])

const cssPath = path.join(repoRoot, 'web/src/styles/workspace-polish.css')
const css = readFileSync(cssPath, 'utf8')
const openCount = (css.match(/\{/g) || []).length
const closeCount = (css.match(/\}/g) || []).length
if (openCount !== closeCount) {
  process.stderr.write(
    `[smoke] FAIL: CSS brace mismatch (${openCount} open vs ${closeCount} close)\n`
  )
  process.exit(1)
}
process.stdout.write(
  `\n[smoke] PASS: CSS brace balance (${openCount}/${closeCount})\n`
)
process.stdout.write('\n[smoke] ALL CHECKS PASSED\n')
