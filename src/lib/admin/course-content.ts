import type { ContentResponse } from "@/components/Admin/content/types";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

// Fetch the picker and the selected course's outline in one database round trip.
export async function getAdminCourseContent(scope: string[] | null, courseId?: string | null) {
  if (scope?.length === 0) {
    return { courses: [], course: null, selectedCourseId: null } satisfies ContentResponse;
  }

  const [data] = await db.$queryRaw<ContentResponse[]>`
    WITH visible_courses AS (
      SELECT id, title, slug, status
      FROM "Course"
      ${scope ? Prisma.sql`WHERE id IN (${Prisma.join(scope)})` : Prisma.empty}
    ), selected AS (
      SELECT id
      FROM visible_courses
      ORDER BY (id = ${courseId ?? ""}) DESC, title, id
      LIMIT 1
    )
    SELECT
      COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.title, c.id) FROM visible_courses c), '[]'::jsonb) AS courses,
      (SELECT id FROM selected) AS "selectedCourseId",
      (SELECT jsonb_build_object(
        'id', s.id,
        'modules', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', m.id, 'title', m.title, 'label', m.label, 'displayOrder', m."displayOrder",
            'lessons', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', l.id, 'title', l.title, 'type', l.type, 'description', l.description,
                'youtubeVideoId', l."youtubeVideoId", 'durationSeconds', l."durationSeconds",
                'content', l.content, 'isPreview', l."isPreview",
                'quiz', (
                  SELECT jsonb_build_object('id', q.id, '_count', jsonb_build_object(
                    'questions', (SELECT count(*) FROM "QuizQuestion" qq WHERE qq."quizId" = q.id)
                  ))
                  FROM "Quiz" q WHERE q."lessonId" = l.id
                ),
                'resources', COALESCE((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', r.id, 'title', r.title, 'url', r.url, 'displayOrder', r."displayOrder"
                  ) ORDER BY r."displayOrder", r.id)
                  FROM "LessonResource" r WHERE r."lessonId" = l.id
                ), '[]'::jsonb)
              ) ORDER BY l."displayOrder")
              FROM "Lesson" l WHERE l."moduleId" = m.id
            ), '[]'::jsonb)
          ) ORDER BY m."displayOrder")
          FROM "CourseModule" m WHERE m."courseId" = s.id
        ), '[]'::jsonb)
      ) FROM selected s) AS course
  `;
  return data;
}
