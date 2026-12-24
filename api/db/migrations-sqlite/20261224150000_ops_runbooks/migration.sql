CREATE TABLE "OpsPreset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kubeContext" TEXT NOT NULL,
    "env" TEXT NOT NULL DEFAULT 'staging',
    "namespacesJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "OpsPreset_key_key" ON "OpsPreset"("key");

CREATE TABLE "RunbookRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenarioKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "presetKey" TEXT NOT NULL,
    "presetName" TEXT NOT NULL,
    "kubeContext" TEXT NOT NULL,
    "env" TEXT NOT NULL,
    "namespace" TEXT NOT NULL,
    "appName" TEXT NOT NULL,
    "workload" TEXT NOT NULL,
    "container" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "previousImage" TEXT,
    "targetImage" TEXT,
    "commandPreview" TEXT,
    "rollbackCommand" TEXT,
    "reportPath" TEXT,
    "summary" TEXT,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "RunbookRun_scenarioKey_createdAt_idx" ON "RunbookRun"("scenarioKey", "createdAt" DESC);
CREATE INDEX "RunbookRun_presetKey_createdAt_idx" ON "RunbookRun"("presetKey", "createdAt" DESC);
