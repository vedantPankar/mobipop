-- AlterTable
ALTER TABLE "PopupEvent" ADD COLUMN "campaignId" TEXT;

-- CreateIndex
CREATE INDEX "PopupEvent_shop_campaignId_idx" ON "PopupEvent"("shop", "campaignId");
