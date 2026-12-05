CREATE INDEX "Enrollment_enrolledAt_idx" ON "Enrollment"("enrolledAt");
CREATE INDEX "ExamAttempt_userId_submittedAt_idx" ON "ExamAttempt"("userId", "submittedAt");
CREATE INDEX "ExamAttempt_submittedAt_idx" ON "ExamAttempt"("submittedAt");
