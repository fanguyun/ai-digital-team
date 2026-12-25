CREATE TABLE IF NOT EXISTS "Scenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "greeting" TEXT NOT NULL DEFAULT '',
    "placeholder" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT 'sparkles',
    "kind" TEXT NOT NULL DEFAULT 'CHAT_AGENT',
    "agentSlug" TEXT NOT NULL DEFAULT 'main-agent',
    "defaultTool" TEXT NOT NULL DEFAULT 'codex',
    "defaultProjectId" TEXT,
    "workflowTemplateKey" TEXT,
    "systemPrompt" TEXT NOT NULL DEFAULT '',
    "quickActionsJson" TEXT NOT NULL DEFAULT '[]',
    "readOnly" BOOLEAN NOT NULL DEFAULT false,
    "builtin" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "Scenario_key_key" ON "Scenario"("key");
CREATE INDEX IF NOT EXISTS "Scenario_sortOrder_updatedAt_idx" ON "Scenario"("sortOrder", "updatedAt" DESC);

CREATE TABLE IF NOT EXISTS "ScenarioMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "threadKey" TEXT NOT NULL,
    "scenarioId" TEXT,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "taskId" TEXT,
    "runbookRunId" TEXT,
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScenarioMessage_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "Scenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ScenarioMessage_threadKey_createdAt_idx" ON "ScenarioMessage"("threadKey", "createdAt");
CREATE INDEX IF NOT EXISTS "ScenarioMessage_scenarioId_createdAt_idx" ON "ScenarioMessage"("scenarioId", "createdAt");
