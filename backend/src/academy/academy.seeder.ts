import { PrismaClient } from '@prisma/client';
import { ACADEMY_COURSES } from './academy.catalog';
import { seedSystemSettings } from '../settings/default-settings';
import { seedLibraryCatalog } from '../library/library.seed';

const LAB_TYPE_BY_LESSON: Record<string, string> = {
  'eb-1': 'closed-circuit',
  'eb-2': 'resistor-color',
  'eb-3': 'series-parallel',
  'eb-4': 'multimeter',
  'eb-5': 'transistor-relay',
  'eb-6': 'digital-pwm',
  'eb-7': 'series-parallel',
  'eb-8': 'transistor-relay',
  'eb-9': 'digital-pwm',
  'eb-10': 'multimeter',
  'eb-11': 'digital-pwm',
  'eb-12': 'closed-circuit',
  'mjl-1': 'creative-light-games',
  'mjl-2': 'creative-light-games',
  'mjl-3': 'creative-light-games',
  'mjl-4': 'creative-light-games',
  'iai-1': 'creative-agro-iot',
  'iai-2': 'creative-agro-iot',
  'iai-3': 'creative-agro-iot',
  'iai-4': 'creative-agro-iot',
  'rdv-1': 'creative-prosthetics-emg',
  'rdv-2': 'creative-drone-pid',
  'rdv-3': 'creative-vision-arm',
  'rdv-4': 'creative-vision-arm',
  'emi-1': 'creative-biomed-ecg',
  'emi-2': 'creative-biomed-ecg',
  'emi-3': 'creative-industrial-pid',
  'emi-4': 'creative-industrial-pid',
};

export async function seedAcademyCatalog(client: PrismaClient) {
  for (let cIdx = 0; cIdx < ACADEMY_COURSES.length; cIdx++) {
    const course = ACADEMY_COURSES[cIdx];
    await client.course.upsert({
      where: { id: course.id },
      update: {
        title: course.title,
        subtitle: course.subtitle,
        audience: course.audience,
        level: course.level,
        ageRange: course.ageRange,
        color: course.color,
        icon: course.icon,
        estimatedHours: course.estimatedHours,
        tags: course.tags,
        recommendedMaterials: course.recommendedMaterials,
        sortOrder: cIdx,
      },
      create: {
        id: course.id,
        title: course.title,
        subtitle: course.subtitle,
        audience: course.audience,
        level: course.level,
        ageRange: course.ageRange,
        color: course.color,
        icon: course.icon,
        estimatedHours: course.estimatedHours,
        tags: course.tags,
        recommendedMaterials: course.recommendedMaterials,
        isPublished: true,
        sortOrder: cIdx,
      },
    });

    for (let lIdx = 0; lIdx < course.lessons.length; lIdx++) {
      const lesson = course.lessons[lIdx];
      await client.lesson.upsert({
        where: { id: lesson.id },
        update: {
          courseId: course.id,
          title: lesson.title,
          summary: lesson.summary,
          durationMin: lesson.durationMin,
          xpReward: lesson.xpReward,
          isPremium: Boolean(lesson.isPremium),
          labType: LAB_TYPE_BY_LESSON[lesson.id] || null,
          labTool: lesson.labTool ? (lesson.labTool as any) : undefined,
          theoryBlocks: lesson.theoryBlocks,
          sortOrder: lIdx + 1,
        },
        create: {
          id: lesson.id,
          courseId: course.id,
          title: lesson.title,
          summary: lesson.summary,
          durationMin: lesson.durationMin,
          xpReward: lesson.xpReward,
          isPremium: Boolean(lesson.isPremium),
          isPublished: true,
          labType: LAB_TYPE_BY_LESSON[lesson.id] || null,
          labTool: lesson.labTool ? (lesson.labTool as any) : undefined,
          videoUrl: lesson.videoUrl ?? null,
          videoDuration: lesson.videoDuration ?? null,
          theoryBlocks: lesson.theoryBlocks,
          sortOrder: lIdx + 1,
        },
      });

      for (let qIdx = 0; qIdx < lesson.questions.length; qIdx++) {
        const q = lesson.questions[qIdx];
        await client.quizQuestion.upsert({
          where: { id: q.id },
          update: {
            lessonId: lesson.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            sortOrder: qIdx,
          },
          create: {
            id: q.id,
            lessonId: lesson.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            sortOrder: qIdx,
          },
        });
      }
    }
  }

  await seedSystemSettings(client);
  await seedLibraryCatalog(client);
}
