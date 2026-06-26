-- AlterTable
ALTER TABLE "ApiEndpoint" ADD COLUMN     "taskId" TEXT;

-- AddForeignKey
ALTER TABLE "ApiEndpoint" ADD CONSTRAINT "ApiEndpoint_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DevTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;
