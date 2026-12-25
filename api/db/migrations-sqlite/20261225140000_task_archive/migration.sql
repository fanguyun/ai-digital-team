ALTER TABLE "Task" ADD COLUMN "archivedAt" DATETIME;
CREATE INDEX "Task_archivedAt_updatedAt_idx" ON "Task"("archivedAt", "updatedAt" DESC);
