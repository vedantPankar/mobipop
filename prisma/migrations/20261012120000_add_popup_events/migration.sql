-- CreateTable
CREATE TABLE "PopupEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "PopupEvent_shop_createdAt_idx" ON "PopupEvent"("shop", "createdAt");
