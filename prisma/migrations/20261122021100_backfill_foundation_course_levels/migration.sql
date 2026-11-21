UPDATE "Course"
SET "level" = 'FOUNDATION_COURSE'
WHERE lower(trim("category")) = 'foundation course'
  AND "level" NOT IN ('FOUNDATION_COURSE', 'STUDY_PLANNING_COUNSELLING');
