-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Player" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "gameId" TEXT,
    "avatar" TEXT,
    "tier" INTEGER NOT NULL,
    "totalPoints" INTEGER NOT NULL DEFAULT 0,
    "totalGF" INTEGER NOT NULL DEFAULT 0,
    "totalGA" INTEGER NOT NULL DEFAULT 0,
    "totalGD" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "played" INTEGER NOT NULL DEFAULT 0,
    "swissRank" INTEGER,
    "finalRank" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Player_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Player" ("avatar", "createdAt", "draws", "eventId", "finalRank", "gameId", "id", "losses", "nickname", "notes", "played", "swissRank", "tier", "totalGA", "totalGD", "totalGF", "totalPoints", "wins") SELECT "avatar", "createdAt", "draws", "eventId", "finalRank", "gameId", "id", "losses", "nickname", "notes", "played", "swissRank", "tier", "totalGA", "totalGD", "totalGF", "totalPoints", "wins" FROM "Player";
DROP TABLE "Player";
ALTER TABLE "new_Player" RENAME TO "Player";
CREATE INDEX "Player_eventId_idx" ON "Player"("eventId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
