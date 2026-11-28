import { PrismaClient } from '@prisma/client';
import { seedAcademyCatalog } from '../src/academy/academy.seeder';

const prisma = new PrismaClient();

seedAcademyCatalog(prisma)
  .then(() => {
    console.log('✅ Semilla idempotente de MagIA-Control aplicada correctamente.');
  })
  .catch((err) => {
    console.error('❌ Error aplicando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
