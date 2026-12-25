ALTER TABLE "CalendarTodo" ADD COLUMN "category" TEXT NOT NULL DEFAULT '工作';
CREATE INDEX "CalendarTodo_category_status_idx" ON "CalendarTodo"("category", "status");
