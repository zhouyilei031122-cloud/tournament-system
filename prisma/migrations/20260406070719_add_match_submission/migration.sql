-- CreateTable
CREATE TABLE "MatchSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "playerAName" TEXT,
    "playerBName" TEXT,
    "scoreA" INTEGER,
    "scoreB" INTEGER,
    "matchId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "source" TEXT NOT NULL DEFAULT 'webhook',
    "submittedBy" TEXT,
    "reviewNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MatchSubmission_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MatchSubmission_eventId_idx" ON "MatchSubmission"("eventId");

-- CreateIndex
CREATE INDEX "MatchSubmission_status_idx" ON "MatchSubmission"("status");
