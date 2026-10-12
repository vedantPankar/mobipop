-- CreateTable
CREATE TABLE "ShopSettings" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "popupTemplate" TEXT NOT NULL DEFAULT 'default',
    "updatedAt" DATETIME NOT NULL
);
