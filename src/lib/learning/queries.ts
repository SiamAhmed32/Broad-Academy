import { after } from "next/server";

import { db } from "@/lib/db";
import { ensureEnrollmentAccessCode } from "@/lib/enrollments/access-code";
import type {
  EnrolledCourseSummary,
  LearningLesson,
  LearningModule,
  LearningRoomData,
  PublicQuiz,
} from "./types";

function activeEnrollmentWhere(userId: string, courseSlug?: string) {
  return {
    userId,
    status: "ACTIVE" as const,
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    ...(courseSlug
      ? { course: { slug: courseSlug, status: "PUBLISHED" as const } }
      : {}),
  };
}

export async function getEnrolledCourses(
  userId: string,
): Promise<EnrolledCourseSummary[]> {
  const enrollments = await db.enrollment.findMany({
    where: activeEnrollmentWhere(userId),
    select: {
      lastLessonId: true,
      course: {
        select: {
          id: true,
          slug: true,
          title: true,
          subject: true,
          thumbnailUrl: true,
          instructorName: true,
          modules: {
            orderBy: { displayOrder: "asc" },
            select: {
              lessons: {
                orderBy: { displayOrder: "asc" },
                select: {
                  id: true,
                  slug: true,
                  progress: {
                    where: { userId, completed: true },
                    select: { completed: true },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { lastAccessedAt: "desc" },
  });

  return enrollments.flatMap(({ course, lastLessonId }) => {
    if (!course) return [];
    const lessons = course.modules.flatMap((module) => module.lessons);
    const completedLessons = lessons.filter(
      (lesson) => lesson.progress[0]?.completed,
    ).length;
    const firstIncomplete =
      lessons.find((lesson) => !lesson.progress[0]?.completed) ?? lessons[0];
    const lastLesson = lessons.find((lesson) => lesson.id === lastLessonId);

    return [
      {
        id: course.id,
        slug: course.slug,
        title: course.title,
        subject: course.subject,
        thumbnailUrl: course.thumbnailUrl,
        instructorName: course.instructorName,
        completedLessons,
        totalLessons: lessons.length,
        progressPercent: lessons.length
          ? Math.round((completedLessons / lessons.length) * 100)
          : 0,
        continueLessonSlug: lastLesson?.slug ?? firstIncomplete?.slug ?? null,
      },
    ];
  });
}

export async function getFirstEnrolledLesson(userId: string, courseSlug: string) {
  const enrollment = await db.enrollment.findFirst({
    where: activeEnrollmentWhere(userId, courseSlug),
    select: {
      lastLessonId: true,
      course: {
        select: {
          modules: {
            orderBy: { displayOrder: "asc" },
            select: {
              lessons: {
                orderBy: { displayOrder: "asc" },
                select: { id: true, slug: true },
              },
            },
          },
        },
      },
    },
  });

  if (!enrollment) return { access: false as const, lessonSlug: null };
  const lessons = enrollment.course.modules.flatMap((module) => module.lessons);
  const selected =
    lessons.find((lesson) => lesson.id === enrollment.lastLessonId) ?? lessons[0];
  return { access: true as const, lessonSlug: selected?.slug ?? null };
}

type RoomRow = {
  room: {
    enrollmentId: string;
    accessCode: string | null;
    course: LearningRoomData["course"];
    modules: Array<{
      id: string;
      title: string;
      label: string | null;
      description: string | null;
      displayOrder: number;
      lessons: Array<{
        id: string;
        slug: string;
        title: string;
        description: string;
        type: LearningLesson["type"];
        durationSeconds: number;
        displayOrder: number;
        completed: boolean;
        watchedSeconds: number;
        lastPositionSec: number;
      }>;
    }>;
    current: {
      id: string;
      content: string | null;
      youtubeVideoId: string | null;
      resources: Array<{ id: string; title: string; url: string }>;
      quiz: {
        id: string;
        title: string;
        description: string | null;
        passPercent: number;
        timeLimitSeconds: number | null;
        questions: PublicQuiz["questions"];
        latestAttempt: PublicQuiz["latestAttempt"];
      } | null;
    } | null;
  } | null;
};

/**
 * Everything the learning room needs, fetched in ONE database round trip.
 * The database is remote, so each extra query costs hundreds of milliseconds:
 * the outline is light (no lesson text, no quiz) and only the lesson being
 * opened carries its content, resources and quiz. Quiz answers (isCorrect)
 * are never selected.
 */
export async function getLearningRoom(
  userId: string,
  courseSlug: string,
  lessonSlug: string,
): Promise<LearningRoomData | null> {
  const [row] = await db.$queryRaw<RoomRow[]>`
    WITH e AS (
      SELECT en.id, en."accessCode", c.id AS cid, c.slug, c.title, c.subject,
        c."instructorName", c."thumbnailUrl", c."facebookGroupUrl"
      FROM "Enrollment" en
      JOIN "Course" c ON c.id = en."courseId"
      WHERE en."userId" = ${userId}
        AND en.status = 'ACTIVE'
        AND (en."expiresAt" IS NULL OR en."expiresAt" > now())
        AND c.slug = ${courseSlug}
        AND c.status = 'PUBLISHED'
      LIMIT 1
    ), cur AS (
      SELECT l.id, l.content, l."youtubeVideoId"
      FROM "Lesson" l
      JOIN "CourseModule" m ON m.id = l."moduleId"
      WHERE m."courseId" = (SELECT cid FROM e) AND l.slug = ${lessonSlug}
      ORDER BY m."displayOrder", l."displayOrder"
      LIMIT 1
    )
    SELECT (
      SELECT jsonb_build_object(
        'enrollmentId', e.id,
        'accessCode', e."accessCode",
        'course', jsonb_build_object(
          'id', e.cid, 'slug', e.slug, 'title', e.title, 'subject', e.subject,
          'instructorName', e."instructorName", 'thumbnailUrl', e."thumbnailUrl",
          'facebookGroupUrl', e."facebookGroupUrl"
        ),
        'modules', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', m.id, 'title', m.title, 'label', m.label,
            'description', m.description, 'displayOrder', m."displayOrder",
            'lessons', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', l.id, 'slug', l.slug, 'title', l.title, 'description', l.description,
                'type', l.type, 'durationSeconds', l."durationSeconds",
                'displayOrder', l."displayOrder",
                'completed', COALESCE(p.completed, false),
                'watchedSeconds', COALESCE(p."watchedSeconds", 0),
                'lastPositionSec', COALESCE(p."lastPositionSec", 0)
              ) ORDER BY l."displayOrder")
              FROM "Lesson" l
              LEFT JOIN "LessonProgress" p ON p."lessonId" = l.id AND p."userId" = ${userId}
              WHERE l."moduleId" = m.id
            ), '[]'::jsonb)
          ) ORDER BY m."displayOrder")
          FROM "CourseModule" m WHERE m."courseId" = e.cid
        ), '[]'::jsonb),
        'current', (
          SELECT jsonb_build_object(
            'id', cur.id,
            'content', cur.content,
            'youtubeVideoId', cur."youtubeVideoId",
            'resources', COALESCE((
              SELECT jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'url', r.url)
                ORDER BY r."displayOrder")
              FROM "LessonResource" r WHERE r."lessonId" = cur.id
            ), '[]'::jsonb),
            'quiz', (
              SELECT jsonb_build_object(
                'id', q.id, 'title', q.title, 'description', q.description,
                'passPercent', q."passPercent", 'timeLimitSeconds', q."timeLimitSeconds",
                'questions', COALESCE((
                  SELECT jsonb_agg(jsonb_build_object(
                    'id', qq.id, 'prompt', qq.prompt, 'imageUrl', qq."imageUrl",
                    'options', COALESCE((
                      SELECT jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text)
                        ORDER BY o."displayOrder")
                      FROM "QuizOption" o WHERE o."questionId" = qq.id
                    ), '[]'::jsonb)
                  ) ORDER BY qq."displayOrder")
                  FROM "QuizQuestion" qq WHERE qq."quizId" = q.id
                ), '[]'::jsonb),
                'latestAttempt', (
                  SELECT jsonb_build_object(
                    'score', a.score, 'total', a.total,
                    'percentage', a.percentage, 'passed', a.passed
                  )
                  FROM "QuizAttempt" a
                  WHERE a."quizId" = q.id AND a."userId" = ${userId}
                  ORDER BY a."submittedAt" DESC LIMIT 1
                )
              )
              FROM "Quiz" q WHERE q."lessonId" = cur.id
            )
          ) FROM cur
        )
      ) FROM e
    ) AS room
  `;

  const room = row?.room;
  if (!room || !room.current) return null;

  const modules: LearningModule[] = room.modules.map((module) => ({
    ...module,
    lessons: module.lessons.map((lesson) => ({
      ...lesson,
      // Text and files are only sent for the lesson that is open.
      content: lesson.id === room.current!.id ? room.current!.content : null,
      resources:
        lesson.id === room.current!.id
          ? room.current!.resources.filter((resource) => isSafeResourceUrl(resource.url))
          : [],
    })),
  }));

  const lessons = modules.flatMap((module) => module.lessons);
  const currentIndex = lessons.findIndex((lesson) => lesson.id === room.current!.id);
  if (currentIndex < 0) return null;

  const currentLesson = {
    ...lessons[currentIndex],
    youtubeVideoId: room.current.youtubeVideoId,
  };
  const completed = lessons.filter((lesson) => lesson.completed).length;

  // Remember where the student is, without making the page wait for the write.
  after(() =>
    db.enrollment
      .update({
        where: { id: room.enrollmentId },
        data: { lastAccessedAt: new Date(), lastLessonId: currentLesson.id },
      })
      .catch(() => undefined),
  );

  const accessCode =
    room.accessCode ?? (await ensureEnrollmentAccessCode(room.enrollmentId));

  return {
    enrollmentId: room.enrollmentId,
    accessCode,
    course: room.course,
    modules,
    currentLesson,
    previousLesson:
      currentIndex > 0
        ? { slug: lessons[currentIndex - 1].slug, title: lessons[currentIndex - 1].title }
        : null,
    nextLesson:
      currentIndex < lessons.length - 1
        ? { slug: lessons[currentIndex + 1].slug, title: lessons[currentIndex + 1].title }
        : null,
    quiz: room.current.quiz,
    progress: {
      completed,
      total: lessons.length,
      percent: lessons.length ? Math.round((completed / lessons.length) * 100) : 0,
    },
  };
}

export async function userCanAccessLesson(userId: string, lessonId: string) {
  return db.enrollment.findFirst({
    where: {
      ...activeEnrollmentWhere(userId),
      course: { modules: { some: { lessons: { some: { id: lessonId } } } } },
    },
    select: { id: true },
  });
}

function isSafeResourceUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
