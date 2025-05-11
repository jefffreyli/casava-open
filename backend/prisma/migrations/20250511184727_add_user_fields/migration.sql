/*
  Warnings:

  - You are about to drop the column `hasOnbarded` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "User" DROP COLUMN "hasOnbarded",
ADD COLUMN     "hasOnboarded" BOOLEAN NOT NULL DEFAULT false;
