-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "coverImage" TEXT,
    "description" TEXT,
    "playerCount" INTEGER NOT NULL,
    "swissRounds" INTEGER NOT NULL DEFAULT 8,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "currentPhase" TEXT,
    "category" TEXT NOT NULL DEFAULT 'swiss',
    "parentEventId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Event" ("coverImage", "createdAt", "currentPhase", "description", "id", "name", "playerCount", "status", "swissRounds", "type", "updatedAt") SELECT "coverImage", "createdAt", "currentPhase", "description", "id", "name", "playerCount", "status", "swissRounds", "type", "updatedAt" FROM "Event";
DROP TABLE "Event";
ALTER TABLE "new_Event" RENAME TO "Event";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
