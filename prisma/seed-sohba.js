import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: '.env.local' });
dotenv.config();

const prisma = new PrismaClient();

const PASSWORD_PLAIN = 'Password123!';

const TEST_USERS = [
  {
    key: 'main',
    name: 'روان أحمد',
    email: 'sohba.main@test.com',
    phone: '01010000001',
    city: 'القاهرة',
    country: 'EG',
    bio: 'محاربة للذئبة الحمراء، بحب أشارك تجربتي وأتعرف على صحبة إيجابية',
    linkingCode: 'SOHBA-MAIN-01',
  },
  {
    key: 'noor',
    name: 'نور محمد',
    email: 'sohba.noor@test.com',
    phone: '01010000002',
    city: 'القاهرة',
    country: 'EG',
    bio: 'متعايشة مع الذئبة من 4 سنين، مهتمة بالتغذية الصحية',
    linkingCode: 'SOHBA-NOOR-02',
  },
  {
    key: 'mariam',
    name: 'مريم حسن',
    email: 'sohba.mariam@test.com',
    phone: '01010000003',
    city: 'الإسكندرية',
    country: 'EG',
    bio: 'بحب القراءة والمشي الصباحي',
    linkingCode: 'SOHBA-MARIAM-03',
  },
  {
    key: 'hend',
    name: 'هند إبراهيم',
    email: 'sohba.hend@test.com',
    phone: '01010000004',
    city: 'الجيزة',
    country: 'EG',
    bio: 'متشخصة جديد ومحتاجة أصدقاء نفهم بعض',
    linkingCode: 'SOHBA-HEND-04',
  },
  {
    key: 'salma',
    name: 'سلمى علي',
    email: 'sohba.salma@test.com',
    phone: '01010000005',
    city: 'المنصورة',
    country: 'EG',
    bio: 'طالبة صيدلة ومحاربة ذئبة',
    linkingCode: 'SOHBA-SALMA-05',
  },
  {
    key: 'yasmine',
    name: 'ياسمين طارق',
    email: 'sohba.yasmine@test.com',
    phone: '01010000006',
    city: 'طنطا',
    country: 'EG',
    bio: 'مهتمة باليوجا وتخفيف التوتر',
    linkingCode: 'SOHBA-YASMINE-06',
  },
  {
    key: 'lara',
    name: 'لارا سامي',
    email: 'sohba.lara@test.com',
    phone: '01010000007',
    city: 'القاهرة',
    country: 'EG',
    bio: 'بحب الرسم والموسيقى الهادية',
    linkingCode: 'SOHBA-LARA-07',
  },
];

async function upsertFriendship(requesterId, addresseeId, status) {
  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId, addresseeId },
        { requesterId: addresseeId, addresseeId: requesterId },
      ],
    },
  });

  if (existing) {
    return prisma.friendship.update({
      where: { id: existing.id },
      data: { requesterId, addresseeId, status },
    });
  }

  return prisma.friendship.create({
    data: { requesterId, addresseeId, status },
  });
}

async function ensureThreadWithMessages(userAId, userBId, messages, lastReadA) {
  let thread = await prisma.chatThread.findFirst({
    where: {
      type: 'FRIEND_DIRECT',
      AND: [
        { participants: { some: { userId: userAId } } },
        { participants: { some: { userId: userBId } } },
      ],
    },
  });

  if (!thread) {
    thread = await prisma.chatThread.create({
      data: {
        type: 'FRIEND_DIRECT',
        participants: {
          create: [
            { userId: userAId, lastReadAt: lastReadA },
            { userId: userBId, lastReadAt: new Date() },
          ],
        },
      },
    });
  } else {
    await prisma.chatParticipant.updateMany({
      where: { threadId: thread.id, userId: userAId },
      data: { lastReadAt: lastReadA },
    });
  }

  const existingCount = await prisma.chatMessage.count({ where: { threadId: thread.id } });
  if (existingCount === 0) {
    for (const msg of messages) {
      await prisma.chatMessage.create({
        data: {
          threadId: thread.id,
          senderId: msg.senderId,
          text: msg.text,
          createdAt: msg.createdAt,
        },
      });
    }
  }

  return thread;
}

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD_PLAIN, 10);
  const usersByKey = {};

  for (const item of TEST_USERS) {
    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: {
        name: item.name,
        city: item.city,
        bio: item.bio,
        isActive: true,
        lastSeenAt: new Date(Date.now() - 10 * 60 * 1000),
      },
      create: {
        name: item.name,
        email: item.email,
        phone: item.phone,
        passwordHash,
        role: 'PATIENT',
        country: item.country,
        city: item.city,
        bio: item.bio,
        lastSeenAt: new Date(Date.now() - 10 * 60 * 1000),
        patientProfile: {
          create: {
            gender: 'FEMALE',
            lupusType: 'SLE',
            linkingCode: item.linkingCode,
          },
        },
      },
    });
    usersByKey[item.key] = user;
  }

  const mainUser = usersByKey.main;
  const noor = usersByKey.noor;
  const mariam = usersByKey.mariam;
  const hend = usersByKey.hend;
  const salma = usersByKey.salma;

  // 1. Accepted friendships
  await upsertFriendship(mainUser.id, noor.id, 'accepted');
  await upsertFriendship(mariam.id, mainUser.id, 'accepted');

  // 2. Incoming pending request (Hend -> Main)
  const incomingReq = await upsertFriendship(hend.id, mainUser.id, 'pending');

  // 3. Outgoing pending request (Main -> Salma)
  const outgoingReq = await upsertFriendship(mainUser.id, salma.id, 'pending');

  // 4. Chat threads & sample messages
  const now = Date.now();
  const noorThread = await ensureThreadWithMessages(
    mainUser.id,
    noor.id,
    [
      {
        senderId: mainUser.id,
        text: 'أهلاً يا نور! مبسوطة إننا بقينا أصدقاء على صحبة',
        createdAt: new Date(now - 60 * 60 * 1000),
      },
      {
        senderId: noor.id,
        text: 'أهلاً بيكي يا روان، أنا كمان مبسوطة جداً!',
        createdAt: new Date(now - 50 * 60 * 1000),
      },
      {
        senderId: noor.id,
        text: 'عاملة إيه النهاردة مع الجو ده؟',
        createdAt: new Date(now - 15 * 60 * 1000),
      },
      {
        senderId: noor.id,
        text: 'طمنيني عليكي لما تفتحي',
        createdAt: new Date(now - 5 * 60 * 1000),
      },
    ],
    new Date(now - 30 * 60 * 1000) // 2 unread messages from Noor
  );

  const mariamThread = await ensureThreadWithMessages(
    mainUser.id,
    mariam.id,
    [
      {
        senderId: mariam.id,
        text: 'صباح الخير يا روان، متابعة مع دكتور مين في القاهرة؟',
        createdAt: new Date(now - 120 * 60 * 1000),
      },
      {
        senderId: mainUser.id,
        text: 'صباح النور يا مريم، هبعتلك تفاصيل دكتورتي حالاً',
        createdAt: new Date(now - 110 * 60 * 1000),
      },
    ],
    new Date(now - 100 * 60 * 1000) // all read
  );

  console.log(
    JSON.stringify(
      {
        password: PASSWORD_PLAIN,
        users: Object.fromEntries(
          Object.entries(usersByKey).map(([k, u]) => [k, { id: u.id, name: u.name, email: u.email }])
        ),
        requests: {
          incomingFromHendId: incomingReq.id,
          outgoingToSalmaId: outgoingReq.id,
        },
        threads: {
          withNoor: noorThread.id,
          withMariam: mariamThread.id,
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
