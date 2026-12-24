-- CreateTable
CREATE TABLE "TaskRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "externalReference" TEXT,
    "primaryAgent" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "currentStage" TEXT NOT NULL DEFAULT 'INTAKE',
    "summary" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "taskId" TEXT,
    "logPath" TEXT,
    "pid" INTEGER,
    "mode" TEXT NOT NULL DEFAULT 'auto',
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "cachedTokens" INTEGER,
    "dirtyAtDispatch" BOOLEAN NOT NULL DEFAULT false,
    "baselineFiles" JSONB,
    "baselineDiff" JSONB,
    "diffStat" JSONB,
    "dispatchContext" JSONB,
    "projectKey" TEXT,
    "projectName" TEXT,
    "worktreePath" TEXT,
    "branchName" TEXT,
    CONSTRAINT "TaskRun_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RagKnowledgeConfig" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "baseUrl" TEXT NOT NULL,
    "tokenCipher" TEXT,
    "tokenHint" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'bridge',
    "mode" TEXT NOT NULL DEFAULT 'optional',
    "timeoutMs" INTEGER NOT NULL DEFAULT 4000,
    "agentSlugs" JSONB NOT NULL DEFAULT [],
    "notebooks" JSONB NOT NULL DEFAULT [],
    "pathPrefixes" JSONB NOT NULL DEFAULT [],
    "updatedAt" DATETIME NOT NULL,
    "updatedBy" TEXT,
    "lastTestAt" DATETIME,
    "lastTestStatus" TEXT,
    "lastTestLatency" INTEGER
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TaskEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskRunId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "eventType" TEXT NOT NULL,
    "status" TEXT,
    "stage" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "skills" JSONB NOT NULL DEFAULT [],
    "summary" TEXT NOT NULL,
    "evidence" JSONB,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "cachedTokens" INTEGER,
    "modelId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskEvent_taskRunId_fkey" FOREIGN KEY ("taskRunId") REFERENCES "TaskRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RemoteApp" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RoleEvaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "agentSlug" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "projectKey" TEXT NOT NULL DEFAULT 'digital-team',
    "projectRoot" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "sessionId" TEXT,
    "pid" INTEGER,
    "reportPath" TEXT NOT NULL,
    "logPath" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "taskId" TEXT
);

-- CreateTable
CREATE TABLE "WorkspaceProject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "repoPath" TEXT NOT NULL,
    "defaultBranch" TEXT NOT NULL,
    "symlinkPaths" JSONB NOT NULL DEFAULT [],
    "isBuiltin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "acceptance" TEXT NOT NULL,
    "agentSlug" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'P1',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "readOnly" BOOLEAN NOT NULL DEFAULT false,
    "useKnowledge" BOOLEAN NOT NULL DEFAULT true,
    "mode" TEXT NOT NULL DEFAULT 'auto',
    "projectId" TEXT,
    "isolationMode" TEXT NOT NULL DEFAULT 'worktree',
    "baseBranch" TEXT,
    "baseCommit" TEXT,
    "branchName" TEXT,
    "worktreePath" TEXT,
    "worktreeStatus" TEXT,
    "mergedCommit" TEXT,
    "mergedAt" DATETIME,
    "planPath" TEXT,
    "planNote" TEXT,
    "dueAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    "reviewNote" TEXT,
    "reviewedAt" DATETIME,
    "pendingDispatch" JSONB,
    CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "WorkspaceProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TaskArtifact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'item',
    "path" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastRunId" TEXT,
    CONSTRAINT "TaskArtifact_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskArtifact_lastRunId_fkey" FOREIGN KEY ("lastRunId") REFERENCES "TaskRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TaskImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "path" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "KnowledgePublication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestKey" TEXT NOT NULL,
    "targetKey" TEXT NOT NULL,
    "taskId" TEXT,
    "artifactId" TEXT,
    "createdBy" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "markdown" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceFingerprint" TEXT NOT NULL,
    "notebookId" TEXT NOT NULL,
    "documentPath" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PREPARED',
    "documentId" TEXT,
    "error" TEXT,
    "confirmedAt" DATETIME,
    "attemptedAt" DATETIME,
    "verifiedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TaskTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "brief" TEXT NOT NULL,
    "acceptance" TEXT NOT NULL DEFAULT '',
    "agentSlug" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'P1',
    "readOnly" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TaskWorkflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "runId" TEXT,
    "templateKey" TEXT NOT NULL,
    "templateVersion" INTEGER NOT NULL DEFAULT 1,
    "definition" JSONB NOT NULL,
    "input" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "reworkCount" INTEGER NOT NULL DEFAULT 0,
    "tool" TEXT NOT NULL DEFAULT 'codex',
    "note" TEXT,
    "publicationId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TaskWorkflow_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskWorkflow_runId_fkey" FOREIGN KEY ("runId") REFERENCES "TaskRun" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "agentSlug" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "WorkflowStep_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "TaskWorkflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stepId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "pid" INTEGER,
    "logPath" TEXT,
    "sessionId" TEXT,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "artifactId" TEXT,
    "contentHash" TEXT,
    "error" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "cachedTokens" INTEGER,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    CONSTRAINT "WorkflowAttempt_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "WorkflowStep" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaskRun_taskId_startedAt_idx" ON "TaskRun"("taskId", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "TaskRun_status_updatedAt_idx" ON "TaskRun"("status", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "TaskRun_platform_updatedAt_idx" ON "TaskRun"("platform", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "TaskRun_primaryAgent_updatedAt_idx" ON "TaskRun"("primaryAgent", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "TaskRun_updatedAt_id_idx" ON "TaskRun"("updatedAt" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthSession_userId_expiresAt_idx" ON "AuthSession"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "TaskEvent_idempotencyKey_key" ON "TaskEvent"("idempotencyKey");

-- CreateIndex
CREATE INDEX "TaskEvent_taskRunId_createdAt_idx" ON "TaskEvent"("taskRunId", "createdAt");

-- CreateIndex
CREATE INDEX "TaskEvent_agent_createdAt_idx" ON "TaskEvent"("agent", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "TaskEvent_taskRunId_sequence_key" ON "TaskEvent"("taskRunId", "sequence");

-- CreateIndex
CREATE INDEX "RemoteApp_createdAt_idx" ON "RemoteApp"("createdAt");

-- CreateIndex
CREATE INDEX "RoleEvaluation_projectKey_agentSlug_startedAt_idx" ON "RoleEvaluation"("projectKey", "agentSlug", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "RoleEvaluation_status_startedAt_idx" ON "RoleEvaluation"("status", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "RoleEvaluation_taskId_idx" ON "RoleEvaluation"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceProject_key_key" ON "WorkspaceProject"("key");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceProject_repoPath_key" ON "WorkspaceProject"("repoPath");

-- CreateIndex
CREATE INDEX "WorkspaceProject_createdAt_idx" ON "WorkspaceProject"("createdAt");

-- CreateIndex
CREATE INDEX "Task_status_updatedAt_idx" ON "Task"("status", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "Task_agentSlug_updatedAt_idx" ON "Task"("agentSlug", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "Task_projectId_status_idx" ON "Task"("projectId", "status");

-- CreateIndex
CREATE INDEX "TaskArtifact_taskId_createdAt_idx" ON "TaskArtifact"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "TaskArtifact_lastRunId_idx" ON "TaskArtifact"("lastRunId");

-- CreateIndex
CREATE INDEX "TaskImage_createdAt_idx" ON "TaskImage"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgePublication_requestKey_key" ON "KnowledgePublication"("requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "KnowledgePublication_targetKey_key" ON "KnowledgePublication"("targetKey");

-- CreateIndex
CREATE INDEX "KnowledgePublication_taskId_createdAt_idx" ON "KnowledgePublication"("taskId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "KnowledgePublication_createdBy_createdAt_idx" ON "KnowledgePublication"("createdBy", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "TaskTemplate_name_key" ON "TaskTemplate"("name");

-- CreateIndex
CREATE INDEX "TaskTemplate_createdAt_idx" ON "TaskTemplate"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TaskWorkflow_taskId_key" ON "TaskWorkflow"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskWorkflow_runId_key" ON "TaskWorkflow"("runId");

-- CreateIndex
CREATE INDEX "TaskWorkflow_status_updatedAt_idx" ON "TaskWorkflow"("status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowStep_workflowId_ordinal_key" ON "WorkflowStep"("workflowId", "ordinal");

-- CreateIndex
CREATE INDEX "WorkflowAttempt_sessionId_idx" ON "WorkflowAttempt"("sessionId");

-- CreateIndex
CREATE INDEX "WorkflowAttempt_status_startedAt_idx" ON "WorkflowAttempt"("status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowAttempt_stepId_number_key" ON "WorkflowAttempt"("stepId", "number");

