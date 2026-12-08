-- Key dates for the Job Tracker and dashboard: when an interview is scheduled, and when an offer needs an answer.
-- AlterTable
ALTER TABLE "JobApplication" ADD COLUMN "interviewAt" TEXT NOT NULL DEFAULT '';
ALTER TABLE "JobApplication" ADD COLUMN "offerReplyBy" TEXT NOT NULL DEFAULT '';
