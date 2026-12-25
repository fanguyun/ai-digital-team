CREATE TABLE "CalendarTodo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "priority" TEXT NOT NULL DEFAULT 'P1',
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 30,
    "dueAt" DATETIME,
    "projectId" TEXT,
    "calendarEventId" TEXT,
    "calendarId" TEXT,
    "calendarTitle" TEXT,
    "scheduledStartAt" DATETIME,
    "scheduledEndAt" DATETIME,
    "linkedTaskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "CalendarTodo_status_updatedAt_idx" ON "CalendarTodo"("status", "updatedAt" DESC);
CREATE INDEX "CalendarTodo_dueAt_idx" ON "CalendarTodo"("dueAt");

CREATE TABLE "CalendarEventBinding" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "calendarId" TEXT,
    "calendarTitle" TEXT,
    "eventTitle" TEXT NOT NULL,
    "eventStartAt" DATETIME NOT NULL,
    "eventEndAt" DATETIME NOT NULL,
    "bindingMode" TEXT NOT NULL DEFAULT 'DELEGATE_TASK',
    "triggerOffsetMinutes" INTEGER,
    "agentSlug" TEXT NOT NULL DEFAULT 'personal-executive-assistant-agent',
    "tool" TEXT NOT NULL DEFAULT 'codex',
    "prompt" TEXT NOT NULL DEFAULT '',
    "linkedTaskId" TEXT,
    "lastTriggeredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "CalendarEventBinding_eventId_idx" ON "CalendarEventBinding"("eventId");
CREATE INDEX "CalendarEventBinding_eventStartAt_idx" ON "CalendarEventBinding"("eventStartAt");
