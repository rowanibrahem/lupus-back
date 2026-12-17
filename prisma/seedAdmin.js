import bcrypt from 'bcryptjs';
import '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || 'admin@lupuscare.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const name = (process.env.ADMIN_NAME || 'Lupus Care Admin').trim();
  const phone = (process.env.ADMIN_PHONE || '+201000000000').trim();

  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.warn(
      '[seed:admin] ADMIN_EMAIL or ADMIN_PASSWORD not set in environment; using default development credentials.'
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      phone,
      passwordHash,
      role: 'ADMIN',
      isActive: true,
    },
    create: {
      name,
      email,
      phone,
      passwordHash,
      role: 'ADMIN',
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  console.log('[seed:admin] Admin account ready:', admin);
};

seedAdmin()
  .catch((error) => {
    console.error('[seed:admin] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
