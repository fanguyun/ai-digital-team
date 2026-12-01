CREATE TABLE "WorkspaceProject" (
  "id" UUID NOT NULL,
  "key" VARCHAR(60) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "repoPath" VARCHAR(500) NOT NULL,
  "defaultBranch" VARCHAR(120) NOT NULL,
  "symlinkPaths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isBuiltin" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "WorkspaceProject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WorkspaceProject_key_key" ON "WorkspaceProject"("key");
CREATE UNIQUE INDEX "WorkspaceProject_repoPath_key" ON "WorkspaceProject"("repoPath");
CREATE INDEX "WorkspaceProject_createdAt_idx" ON "WorkspaceProject"("createdAt");

ALTER TABLE "Task"
  ADD COLUMN "projectId" UUID,
  ADD COLUMN "isolationMode" VARCHAR(16) NOT NULL DEFAULT 'worktree',
  ADD COLUMN "baseBranch" VARCHAR(120),
  ADD COLUMN "baseCommit" VARCHAR(64),
  ADD COLUMN "branchName" VARCHAR(160),
  ADD COLUMN "worktreePath" VARCHAR(500),
  ADD COLUMN "worktreeStatus" VARCHAR(24),
  ADD COLUMN "mergedCommit" VARCHAR(64),
  ADD COLUMN "mergedAt" TIMESTAMPTZ(3);

ALTER TABLE "Task"
  ADD CONSTRAINT "Task_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "WorkspaceProject"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Task_projectId_status_idx" ON "Task"("projectId", "status");

ALTER TABLE "TaskRun"
  ADD COLUMN "worktreePath" VARCHAR(500),
  ADD COLUMN "branchName" VARCHAR(160);
