import { PrismaClient } from '@prisma/client';
import { ACADEMY_COURSES } from '../../src/academy/academy.catalog';

/**
 * Script seguro, no destructivo e idempotente para insertar la lección introductoria
 * `eb-0` ("¿Qué es la Electrónica?") en el puesto #1 de `electronica-basica`
 * y desplazar `eb-1`..`eb-12` consecutivamente del puesto #2 al #17,
 * preservando 100% de los IDs y el progreso estudiantil existente.
 */
async function main() {
  const prisma = new PrismaClient();
  try {
    const courseDef = ACADEMY_COURSES.find((c) => c.id === 'electronica-basica');
    if (!courseDef) {
      throw new Error('No se encontró el curso electronica-basica en academy.catalog.ts');
    }
    const eb0Def = courseDef.lessons.find((l) => l.id === 'eb-0');
    if (!eb0Def) {
      throw new Error('No se encontró la lección eb-0 en academy.catalog.ts');
    }

    // 1) Actualizar metadatos del curso sin borrar nada
    await prisma.course.upsert({
      where: { id: courseDef.id },
      update: {
        title: courseDef.title,
        subtitle: courseDef.subtitle,
        tags: courseDef.tags,
      },
      create: {
        id: courseDef.id,
        title: courseDef.title,
        subtitle: courseDef.subtitle,
        audience: courseDef.audience,
        level: courseDef.level,
        ageRange: courseDef.ageRange,
        color: courseDef.color,
        icon: courseDef.icon,
        estimatedHours: courseDef.estimatedHours,
        tags: courseDef.tags,
        recommendedMaterials: courseDef.recommendedMaterials,
        isPublished: true,
        sortOrder: 0,
      },
    });

    // 2) Upsert seguro de eb-0 en sortOrder = 1 (preservando video si el Admin ya lo personalizó)
    const existingEb0 = await prisma.lesson.findUnique({ where: { id: 'eb-0' } });
    await prisma.lesson.upsert({
      where: { id: 'eb-0' },
      update: {
        courseId: courseDef.id,
        title: eb0Def.title,
        summary: eb0Def.summary,
        durationMin: eb0Def.durationMin,
        xpReward: eb0Def.xpReward,
        isPremium: false,
        isPublished: true,
        videoUrl: existingEb0?.videoUrl || eb0Def.videoUrl || '/videos/demo-practica-10s.mp4',
        videoDuration: existingEb0?.videoDuration || eb0Def.videoDuration || '00:10',
        theoryBlocks: eb0Def.theoryBlocks,
        sortOrder: 1,
      },
      create: {
        id: 'eb-0',
        courseId: courseDef.id,
        title: eb0Def.title,
        summary: eb0Def.summary,
        durationMin: eb0Def.durationMin,
        xpReward: eb0Def.xpReward,
        isPremium: false,
        isPublished: true,
        labType: null,
        videoUrl: eb0Def.videoUrl || '/videos/demo-practica-10s.mp4',
        videoDuration: eb0Def.videoDuration || '00:10',
        theoryBlocks: eb0Def.theoryBlocks,
        sortOrder: 1,
      },
    });

    // 3) Upsert de las 3 preguntas de bienvenida de eb-0
    for (let qIdx = 0; qIdx < eb0Def.questions.length; qIdx++) {
      const q = eb0Def.questions[qIdx];
      await prisma.quizQuestion.upsert({
        where: { id: q.id },
        update: {
          lessonId: 'eb-0',
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          sortOrder: qIdx,
        },
        create: {
          id: q.id,
          lessonId: 'eb-0',
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          sortOrder: qIdx,
        },
      });
    }

    // 4) Reordenar de forma idempotente todas las demás lecciones del curso (#2..#17)
    const otherLessons = await prisma.lesson.findMany({
      where: {
        courseId: courseDef.id,
        id: { not: 'eb-0' },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    // Usar el orden canónico del catálogo cuando coincida el ID, y mantener al final cualquier lección creada por Admin
    const catalogOrder = new Map(courseDef.lessons.map((l, idx) => [l.id, idx + 1]));
    otherLessons.sort((a, b) => {
      const oa = catalogOrder.get(a.id) ?? 999 + (a.sortOrder ?? 0);
      const ob = catalogOrder.get(b.id) ?? 999 + (b.sortOrder ?? 0);
      return oa - ob;
    });

    await prisma.$transaction(
      otherLessons.map((lesson, idx) =>
        prisma.lesson.update({
          where: { id: lesson.id },
          data: { sortOrder: idx + 2 },
        }),
      ),
    );

    // 5) Verificar listado ordenado final
    const finalLessons = await prisma.lesson.findMany({
      where: { courseId: courseDef.id },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, sortOrder: true, title: true, isPublished: true, videoUrl: true },
    });

    console.log(`✅ Curso "${courseDef.title}" actualizado (${finalLessons.length} lecciones):`);
    for (const l of finalLessons) {
      console.log(`   ${l.sortOrder}. [${l.id}] ${l.title} (published=${l.isPublished}, video=${l.videoUrl || 'none'})`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('❌ Error al insertar eb-0:', err);
  process.exit(1);
});
