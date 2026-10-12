-- AlterTable
ALTER TABLE "ShopSettings" ADD COLUMN "reorderDiscountCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShopSettings" ADD COLUMN "reorderEnabled" BOOLEAN NOT NULL DEFAULT false;
