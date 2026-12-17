import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: '.env.local' });
dotenv.config();

const prisma = new PrismaClient();

const PASSWORD_PLAIN = 'Password123!';

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD_PLAIN, 10);

  // 1. Doctor Account
  const doctorUser = await prisma.user.upsert({
    where: { email: 'doctor.test@test.com' },
    update: {
      name: 'د. سارة أحمد',
      phone: '01020000001',
      passwordHash,
      role: 'DOCTOR',
      country: 'EG',
      city: 'القاهرة',
      bio: 'استشاري أمراض الروماتيزم والمناعة والذئبة الحمراء',
      isActive: true,
    },
    create: {
      name: 'د. سارة أحمد',
      email: 'doctor.test@test.com',
      phone: '01020000001',
      passwordHash,
      role: 'DOCTOR',
      country: 'EG',
      city: 'القاهرة',
      bio: 'استشاري أمراض الروماتيزم والمناعة والذئبة الحمراء',
      doctorProfile: {
        create: {
          specialization: 'روماتيزم ومناعة',
          academicDegree: 'استشاري',
          experienceYears: '12 سنة',
          workPlace: 'عيادة النيل التخصصية - المهندسين',
          workingHours: '4:00 م - 9:00 م',
          fees: 400,
          clinicPrice: 400,
          onlineVideoPrice: 300,
          onlineChatPrice: 200,
          offersFreeConsultation: true,
          weeklyFreeLimit: 5,
          isAvailable: true,
          supportsOnline: true,
          isVerifiedLupusSpecialist: true,
          waitingTime: '20 دقيقة',
          workDays: ['السبت', 'الاثنين', 'الأربعاء'],
          availableSlots: ['4:30 م', '5:30 م', '6:30 م', '7:30 م'],
          bio: 'استشاري أمراض الروماتيزم والمناعة بخبرة أكثر من 12 عاماً في متابعة حالات الذئبة الحمراء.',
        },
      },
    },
    include: { doctorProfile: true },
  });

  // 2. Pharmacy Account
  const pharmacyUser = await prisma.user.upsert({
    where: { email: 'pharmacy.test@test.com' },
    update: {
      name: 'صيدلية الشفاء',
      phone: '01020000002',
      passwordHash,
      role: 'PHARMACY',
      country: 'EG',
      city: 'القاهرة',
      isActive: true,
    },
    create: {
      name: 'صيدلية الشفاء',
      email: 'pharmacy.test@test.com',
      phone: '01020000002',
      passwordHash,
      role: 'PHARMACY',
      country: 'EG',
      city: 'القاهرة',
      pharmacyProfile: {
        create: {
          pharmacyName: 'صيدلية الشفاء - المهندسين',
          pharmacistName: 'د. أحمد محمود',
          area: 'المهندسين',
          contactNumber: '01020000002',
          address: '15 شارع جامعة الدول العربية، المهندسين، الجيزة',
          workingHours: '24 ساعة',
          isOpenNow: true,
          is24Hours: true,
          hasDelivery: true,
          deliveryFee: 25,
          deliveryEta: '30 - 45 دقيقة',
          isLupusPartner: true,
          lupusDiscountPercent: 10,
        },
      },
    },
    include: { pharmacyProfile: true },
  });

  // 3. Family Account (linked to sohba.main@test.com patient if present)
  const mainPatient = await prisma.patientProfile.findFirst({
    where: { user: { email: 'sohba.main@test.com' } },
    select: { id: true, linkingCode: true },
  });

  const familyUser = await prisma.user.upsert({
    where: { email: 'family.test@test.com' },
    update: {
      name: 'منى أحمد',
      phone: '01020000003',
      passwordHash,
      role: 'FAMILY',
      country: 'EG',
      city: 'القاهرة',
      isActive: true,
    },
    create: {
      name: 'منى أحمد',
      email: 'family.test@test.com',
      phone: '01020000003',
      passwordHash,
      role: 'FAMILY',
      country: 'EG',
      city: 'القاهرة',
      familyProfile: {
        create: {
          kinship: 'الأخت',
          age: 30,
          linkedPatientId: mainPatient?.id ?? null,
          linkedAt: mainPatient ? new Date() : null,
          notifyMissedDose: true,
          notifyUpcomingTest: true,
        },
      },
    },
    include: { familyProfile: true },
  });

  console.log(
    JSON.stringify(
      {
        password: PASSWORD_PLAIN,
        doctor: {
          email: doctorUser.email,
          userId: doctorUser.id,
          doctorProfileId: doctorUser.doctorProfile?.id,
          name: doctorUser.name,
        },
        pharmacy: {
          email: pharmacyUser.email,
          userId: pharmacyUser.id,
          pharmacyProfileId: pharmacyUser.pharmacyProfile?.id,
          name: pharmacyUser.name,
        },
        family: {
          email: familyUser.email,
          userId: familyUser.id,
          familyProfileId: familyUser.familyProfile?.id,
          linkedPatientId: familyUser.familyProfile?.linkedPatientId,
          linkedPatientCode: mainPatient?.linkingCode ?? null,
          name: familyUser.name,
        },
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
