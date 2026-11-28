"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedAcademyCatalog = seedAcademyCatalog;
const client_1 = require("@prisma/client");
const academy_catalog_1 = require("../src/academy/academy.catalog");
const prisma = new client_1.PrismaClient();
const LAB_TYPE_BY_LESSON = {
    'eb-1': 'closed-circuit',
    'eb-2': 'resistor-color',
    'eb-3': 'series-parallel',
    'eb-4': 'multimeter',
    'eb-5': 'transistor-relay',
    'eb-6': 'digital-pwm',
};
async function seedAcademyCatalog(client = prisma) {
    for (let cIdx = 0; cIdx < academy_catalog_1.ACADEMY_COURSES.length; cIdx++) {
        const course = academy_catalog_1.ACADEMY_COURSES[cIdx];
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
                    labTool: lesson.labTool ? lesson.labTool : undefined,
                    theoryBlocks: lesson.theoryBlocks,
                    sortOrder: lIdx,
                },
                create: {
                    id: lesson.id,
                    courseId: course.id,
                    title: lesson.title,
                    summary: lesson.summary,
                    durationMin: lesson.durationMin,
                    xpReward: lesson.xpReward,
                    isPremium: Boolean(lesson.isPremium),
                    labType: LAB_TYPE_BY_LESSON[lesson.id] || null,
                    labTool: lesson.labTool ? lesson.labTool : undefined,
                    theoryBlocks: lesson.theoryBlocks,
                    sortOrder: lIdx,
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
}
if (require.main === module) {
    seedAcademyCatalog(prisma)
        .then(() => {
        console.log('✅ Semilla idempotente de Control-MagIA aplicada correctamente.');
    })
        .catch((err) => {
        console.error('❌ Error aplicando seed:', err);
        process.exit(1);
    })
        .finally(async () => {
        await prisma.$disconnect();
    });
}
//# sourceMappingURL=seed.js.map