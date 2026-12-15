import bcrypt from 'bcryptjs';
import '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

const TEST_PASSWORD = 'Password123!';

const DOCTORS_SEED = [
  {
    name: 'د. طارق حسن',
    email: 'dr.tarek.seed@lupuscare.test',
    phone: '+201001112233',
    country: 'EG',
    city: 'القاهرة',
    bio: 'استشاري أمراض الروماتيزم والمناعة، خبرة 15 عاماً في متابعة مرضى الذئبة الحمراء.',
    profile: {
      specialization: 'روماتيزم ومناعة',
      academicDegree: 'دكتوراه أمراض الروماتيزم والمناعة - جامعة القاهرة',
      experienceYears: '15 سنة',
      availability: 'السبت، الاثنين، الأربعاء',
      consultationType: 'عيادة وأونلاين',
      workPlace: 'عيادة المعادي التخصصية - القاهرة',
      workingHours: '04:00 م - 09:00 م',
      fees: 450,
      bio: 'متخصص في تشخيص وعلاج الذئبة الحمراء المجموعية (SLE) ومتابعة الحمل لمرضى الذئبة.',
      clinicPrice: 450,
      onlineVideoPrice: 350,
      onlineChatPrice: 200,
      offersFreeConsultation: true,
      weeklyFreeLimit: 3,
      isAvailable: true,
      supportsOnline: true,
      isVerifiedLupusSpecialist: true,
      waitingTime: '15 دقيقة',
      workDays: ['السبت', 'الاثنين', 'الأربعاء'],
      availableSlots: ['04:30 م', '05:30 م', '06:30 م', '07:30 م'],
    },
  },
  {
    name: 'د. سلمى عبد الرحمن',
    email: 'dr.salma.seed@lupuscare.test',
    phone: '+201004445566',
    country: 'EG',
    city: 'الجيزة',
    bio: 'أستاذ مساعد أمراض المناعة السريرية والذئبة الحمراء.',
    profile: {
      specialization: 'مناعة سريرية وروماتيزم',
      academicDegree: 'أستاذ مساعد - كلية الطب جامعة عين شمس',
      experienceYears: '11 سنة',
      availability: 'الأحد، الثلاثاء، الخميس',
      consultationType: 'عيادة وأونلاين',
      workPlace: 'مركز الدقي الطبي - الجيزة',
      workingHours: '05:00 م - 10:00 م',
      fees: 400,
      bio: 'خبرة واسعة في علاج التهابات المفاصل المناعية والذئبة الجلدية.',
      clinicPrice: 400,
      onlineVideoPrice: 300,
      onlineChatPrice: 180,
      offersFreeConsultation: true,
      weeklyFreeLimit: 2,
      isAvailable: true,
      supportsOnline: true,
      isVerifiedLupusSpecialist: true,
      waitingTime: '20 دقيقة',
      workDays: ['الأحد', 'الثلاثاء', 'الخميس'],
      availableSlots: ['05:00 م', '06:00 م', '07:00 م', '08:00 م'],
    },
  },
  {
    name: 'د. كريم المنشاوي',
    email: 'dr.karim.seed@lupuscare.test',
    phone: '+201117778899',
    country: 'EG',
    city: 'الإسكندرية',
    bio: 'استشاري أمراض الكلى والمناعة لمرضى الذئبة الحمراء.',
    profile: {
      specialization: 'كلى ومناعة',
      academicDegree: 'ماجستير ودكتوراه الباطنة والكلى - جامعة الإسكندرية',
      experienceYears: '9 سنوات',
      availability: 'السبت، الثلاثاء',
      consultationType: 'عيادة فقط',
      workPlace: 'عيادات سموحة التخصصية - الإسكندرية',
      workingHours: '03:00 م - 08:00 م',
      fees: 350,
      bio: 'متابعة التهاب الكلى الذئبي (Lupus Nephritis) وضبط جرعات الأدوية المناعية.',
      clinicPrice: 350,
      onlineVideoPrice: null,
      onlineChatPrice: null,
      offersFreeConsultation: false,
      weeklyFreeLimit: 0,
      isAvailable: true,
      supportsOnline: false,
      isVerifiedLupusSpecialist: true,
      waitingTime: '25 دقيقة',
      workDays: ['السبت', 'الثلاثاء'],
      availableSlots: ['03:30 م', '04:30 م', '05:30 م'],
    },
  },
  {
    name: 'د. هبة الشريف',
    email: 'dr.heba.seed@lupuscare.test',
    phone: '+201223334455',
    country: 'EG',
    city: 'المنصورة',
    bio: 'أخصائي الجلدية والمناعة، مهتمة بحالات الذئبة الجلدية وحساسية الشمس.',
    profile: {
      specialization: 'جلدية ومناعة',
      academicDegree: 'ماجستير الأمراض الجلدية - جامعة المنصورة',
      experienceYears: '6 سنوات',
      availability: 'الاثنين، الأربعاء، الخميس',
      consultationType: 'أونلاين وعيادة',
      workPlace: 'عيادة الشريف - المنصورة',
      workingHours: '06:00 م - 10:00 م',
      fees: 250,
      bio: 'رعاية متكاملة للبشرة لمرضى الذئبة الحمراء الجلدية والتوعية بالوقاية من الشمس.',
      clinicPrice: 250,
      onlineVideoPrice: 200,
      onlineChatPrice: 120,
      offersFreeConsultation: true,
      weeklyFreeLimit: 4,
      isAvailable: true,
      supportsOnline: true,
      isVerifiedLupusSpecialist: false,
      waitingTime: '15 دقيقة',
      workDays: ['الاثنين', 'الأربعاء', 'الخميس'],
      availableSlots: ['06:00 م', '07:00 م', '08:00 م'],
    },
  },
];

const toUtcDateOnly = (daysFromNow) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysFromNow));
};

const run = async () => {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);

  // 1. Ensure a test patient exists (or reuse existing seed patient)
  let patientUser = await prisma.user.findUnique({
    where: { email: 'patient.seed@lupuscare.test' },
    include: { patientProfile: true },
  });

  if (!patientUser) {
    patientUser = await prisma.user.create({
      data: {
        name: 'نورا محمد',
        email: 'patient.seed@lupuscare.test',
        phone: '+201099887766',
        passwordHash,
        role: 'PATIENT',
        country: 'EG',
        city: 'القاهرة',
        bio: 'محاربة للذئبة الحمراء منذ سنتين 💜',
        patientProfile: {
          create: {
            gender: 'FEMALE',
            lupusType: 'SLE',
            symptoms: 'إجهاد وألم خفيف بالمفاصل',
            linkingCode: 'LUP-SEED01',
          },
        },
      },
      include: { patientProfile: true },
    });
  }

  const patientId = patientUser.patientProfile.id;

  // 2. Upsert doctors
  const seededDoctors = [];
  for (const item of DOCTORS_SEED) {
    let user = await prisma.user.findUnique({
      where: { email: item.email },
      include: { doctorProfile: true },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: item.name,
          email: item.email,
          phone: item.phone,
          passwordHash,
          role: 'DOCTOR',
          country: item.country,
          city: item.city,
          bio: item.bio,
          doctorProfile: {
            create: item.profile,
          },
        },
        include: { doctorProfile: true },
      });
    }

    seededDoctors.push(user);
  }

  const drTarek = seededDoctors[0];
  const drSalma = seededDoctors[1];

  // 3. Seed bookings if none exist for this test patient
  const existingBookingsCount = await prisma.doctorBooking.count({
    where: { patientId },
  });

  if (existingBookingsCount === 0) {
    await prisma.doctorBooking.createMany({
      data: [
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          mode: 'clinic',
          appointmentDate: toUtcDateOnly(1),
          timeSlot: '04:30 م',
          priceEgp: 450,
          patientNote: 'متابعة نتائج تحاليل ANA و C3/C4',
          status: 'confirmed',
        },
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          mode: 'freeConsultation',
          appointmentDate: toUtcDateOnly(2),
          timeSlot: '05:30 م',
          priceEgp: 0,
          patientNote: 'استفسار سريع حول جرعة البلاكونيل',
          status: 'pending',
        },
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          mode: 'onlineVideo',
          appointmentDate: toUtcDateOnly(-3),
          timeSlot: '06:30 م',
          priceEgp: 350,
          patientNote: 'متابعة شهرية أونلاين',
          status: 'completed',
        },
        {
          doctorId: drSalma.doctorProfile.id,
          patientId,
          mode: 'onlineChat',
          appointmentDate: toUtcDateOnly(3),
          timeSlot: '07:00 م',
          priceEgp: 180,
          patientNote: 'استشارة حول حساسية الجلد',
          status: 'pending',
        },
      ],
    });
  }

  // 4. Seed reviews if none exist for drTarek
  const existingReviewsCount = await prisma.doctorReview.count({
    where: { doctorId: drTarek.doctorProfile.id },
  });

  if (existingReviewsCount === 0) {
    await prisma.doctorReview.createMany({
      data: [
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          rating: 5,
          comment: 'دكتور ممتاز جداً، بيسمع للمريض وبيشرح خطة العلاج بوضوح.',
          reviewerName: 'محاربة ذئبة',
          tags: ['حسن الاستماع', 'دقة التشخيص'],
        },
        {
          doctorId: drSalma.doctorProfile.id,
          patientId,
          rating: 5,
          comment: 'متابعة دقيقة ومواعيد منضبطة.',
          reviewerName: null,
          tags: ['الالتزام بالمواعيد', 'تعامل راقي'],
        },
      ],
    });
  }

  // 5. Seed inquiries if none exist for drTarek
  const existingInquiriesCount = await prisma.doctorInquiry.count({
    where: { doctorId: drTarek.doctorProfile.id },
  });

  if (existingInquiriesCount === 0) {
    await prisma.doctorInquiry.createMany({
      data: [
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          question: 'هل ينفع أتعرض لشمس الصباح لمدة 10 دقايق لفيتامين د؟',
          doctorReply: 'يفضل تجنب الشمس المباشرة واستخدام واقي شمس SPF 50+، وتعويض فيتامين د بالمكملات بعد التحليل.',
          suggestedBooking: false,
          repliedAt: new Date(),
        },
        {
          doctorId: drTarek.doctorProfile.id,
          patientId,
          question: 'عندي تورم بسيط في مفصل اليد من يومين، أزود الجرعة؟',
          doctorReply: null,
          suggestedBooking: false,
        },
      ],
    });
  }

  // 6. Seed a DOCTOR_PATIENT chat thread between drTarek and patientUser
  const existingThread = await prisma.chatThread.findFirst({
    where: {
      type: 'DOCTOR_PATIENT',
      AND: [
        { participants: { some: { userId: drTarek.id } } },
        { participants: { some: { userId: patientUser.id } } },
      ],
    },
  });

  if (!existingThread) {
    await prisma.chatThread.create({
      data: {
        type: 'DOCTOR_PATIENT',
        participants: {
          create: [{ userId: drTarek.id }, { userId: patientUser.id }],
        },
        messages: {
          create: [
            {
              senderId: patientUser.id,
              text: 'السلام عليكم يا دكتور، عملت تحاليل المتابعة النهاردة.',
            },
            {
              senderId: drTarek.id,
              text: 'وعليكم السلام يا نورا، ممتاز جداً، هراجعها معاكي في ميعاد الكشف.',
            },
          ],
        },
      },
    });
  }

  console.log('SEED_DONE');
  console.log('Seeded doctors:', seededDoctors.length);
  console.log('Test password for all seeded accounts:', TEST_PASSWORD);
};

run()
  .catch((err) => {
    console.error('SEED_ERROR:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
