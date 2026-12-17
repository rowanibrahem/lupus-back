-- CreateEnum
CREATE TYPE "SupportContentType" AS ENUM ('post', 'discussion', 'story');

-- CreateEnum
CREATE TYPE "PostVisibility" AS ENUM ('public', 'friends');

-- CreateTable
CREATE TABLE "SupportPost" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "type" "SupportContentType" NOT NULL,
    "content" TEXT NOT NULL,
    "visibility" "PostVisibility" NOT NULL DEFAULT 'public',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportPostLike" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportPostLike_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupportCommentLike" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportCommentLike_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupportPost_type_createdAt_idx" ON "SupportPost"("type", "createdAt");

-- CreateIndex
CREATE INDEX "SupportPost_authorId_createdAt_idx" ON "SupportPost"("authorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SupportPostLike_postId_userId_key" ON "SupportPostLike"("postId", "userId");

-- CreateIndex
CREATE INDEX "SupportComment_postId_createdAt_idx" ON "SupportComment"("postId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SupportCommentLike_commentId_userId_key" ON "SupportCommentLike"("commentId", "userId");

-- AddForeignKey
ALTER TABLE "SupportPost" ADD CONSTRAINT "SupportPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportPostLike" ADD CONSTRAINT "SupportPostLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SupportPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportPostLike" ADD CONSTRAINT "SupportPostLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportComment" ADD CONSTRAINT "SupportComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SupportPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportComment" ADD CONSTRAINT "SupportComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportCommentLike" ADD CONSTRAINT "SupportCommentLike_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "SupportComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupportCommentLike" ADD CONSTRAINT "SupportCommentLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
