const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding KIZUNA database...\n');

  // Clear existing data
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.trustLog.deleteMany(),
    prisma.report.deleteMany(),
    prisma.meetupParticipant.deleteMany(),
    prisma.meetup.deleteMany(),
    prisma.message.deleteMany(),
    prisma.chatMember.deleteMany(),
    prisma.chatRoom.deleteMany(),
    prisma.communityMember.deleteMany(),
    prisma.community.deleteMany(),
    prisma.eventRsvp.deleteMany(),
    prisma.event.deleteMany(),
    prisma.postComment.deleteMany(),
    prisma.postLike.deleteMany(),
    prisma.post.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const password = await bcrypt.hash('kizuna123', 12);

  // ─── USERS ────────────────────────────────────────────────
  const users = await Promise.all([
    prisma.user.create({
      data: {
        username: 'AkiraVortex', displayName: 'Akira Vortex', email: 'akira@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna1',
        city: 'Surat', area: 'Vesu', state: 'Gujarat', trustScore: 92, trustLevel: 'elite', isVerified: true,
        bio: 'Gamer | Anime lover | Football ⚽',
        interests: JSON.stringify(['Gaming', 'Anime', 'Football', 'Tech', 'Movies', 'Travel']),
        mood: '🎮 Gaming mode', isOnline: true, themeColor: 0, bannerIndex: 0,
        socialLinks: JSON.stringify({ instagram: 'akira_vortex', discord: 'AkiraVortex#1337', github: 'akiravortex' }),
      },
    }),
    prisma.user.create({
      data: {
        username: 'NeonMiku', displayName: 'Priya Sharma', email: 'priya@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna2',
        city: 'Surat', area: 'Adajan', state: 'Gujarat', trustScore: 85, trustLevel: 'gold', isVerified: true,
        bio: 'Anime artist | Cosplayer ✨',
        interests: JSON.stringify(['Anime', 'Art', 'Cosplay']),
        mood: '🎨 Creating', isOnline: true,
      },
    }),
    prisma.user.create({
      data: {
        username: 'CyberRonin', displayName: 'Arjun Patel', email: 'arjun@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna3',
        city: 'Surat', area: 'Vesu', state: 'Gujarat', trustScore: 78, trustLevel: 'gold', isVerified: true,
        bio: 'Valorant grinder | Bike enthusiast',
        interests: JSON.stringify(['Gaming', 'Bikes', 'Tech']),
        mood: '🏍️ Riding',
      },
    }),
    prisma.user.create({
      data: {
        username: 'SakuraBloom', displayName: 'Sakura', email: 'sakura@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna4',
        city: 'Ahmedabad', area: 'SG Highway', state: 'Gujarat', trustScore: 88, trustLevel: 'gold', isVerified: true,
        bio: 'Music producer | DJ 🎧',
        interests: JSON.stringify(['Music', 'EDM', 'Events']),
        mood: '🎵 In the zone', isOnline: true,
      },
    }),
    prisma.user.create({
      data: {
        username: 'PhantomX', displayName: 'Rahul Dev', email: 'rahul@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna5',
        city: 'Surat', area: 'Piplod', state: 'Gujarat', trustScore: 65, trustLevel: 'silver', isVerified: true,
        bio: 'Cricket & chai lover 🏏',
        interests: JSON.stringify(['Cricket', 'Food', 'Movies']),
        mood: '☕ Chilling',
      },
    }),
    prisma.user.create({
      data: {
        username: 'ZenithKai', displayName: 'Kai Zenith', email: 'kai@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna6',
        city: 'Surat', area: 'Vesu', state: 'Gujarat', trustScore: 95, trustLevel: 'elite', isVerified: true,
        bio: 'Community builder | Event organizer 🚀',
        interests: JSON.stringify(['Events', 'Networking', 'Sports']),
        mood: '🚀 Building', isOnline: true,
      },
    }),
    prisma.user.create({
      data: {
        username: 'LunaWave', displayName: 'Riya Mehta', email: 'riya@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna7',
        city: 'Surat', area: 'Pal', state: 'Gujarat', trustScore: 72, trustLevel: 'silver', isVerified: true,
        bio: 'Photographer | Traveler 📸',
        interests: JSON.stringify(['Photography', 'Travel', 'Food']),
        mood: '📸 Exploring', isOnline: true,
      },
    }),
    prisma.user.create({
      data: {
        username: 'BlazeFury', displayName: 'Vikram Singh', email: 'vikram@kizuna.test', passwordHash: password,
        avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Kizuna8',
        city: 'Mumbai', area: 'Andheri', state: 'Maharashtra', trustScore: 80, trustLevel: 'gold', isVerified: true,
        bio: 'Fitness freak | MMA 🥊',
        interests: JSON.stringify(['Fitness', 'MMA', 'Running']),
        mood: '💪 Training',
      },
    }),
  ]);

  console.log(`✅ Created ${users.length} users`);

  // ─── POSTS ────────────────────────────────────────────────
  const posts = await Promise.all([
    prisma.post.create({
      data: {
        userId: users[5].id, type: 'sports', visibility: 'city',
        content: '⚽ Need 4 more football players at 6 PM near VR Mall, Vesu! Bring your own boots. Skill level: intermediate. Let\'s gooo! 🔥',
        city: 'Surat', area: 'Vesu', state: 'Gujarat',
        eventTime: new Date(Date.now() + 6 * 60 * 60 * 1000),
        tags: JSON.stringify(['football', 'sports', 'vesu']),
      },
    }),
    prisma.post.create({
      data: {
        userId: users[1].id, type: 'anime', visibility: 'city',
        content: '🎌 Anime watch party this Saturday! We\'re binging Jujutsu Kaisen S2. Snacks included. Max 8 people at my place in Adajan. DM for address!',
        city: 'Surat', area: 'Adajan', state: 'Gujarat',
        tags: JSON.stringify(['anime', 'watchparty', 'jjk']),
      },
    }),
    prisma.post.create({
      data: {
        userId: users[2].id, type: 'gaming', visibility: 'city',
        content: '🎮 Valorant 5-stack tonight! Need 2 more for ranked. Diamond+ only. Discord VC. Let\'s hit Ascendant! 💎',
        city: 'Surat', area: 'Vesu', state: 'Gujarat',
        tags: JSON.stringify(['valorant', 'gaming', 'ranked']),
      },
    }),
    prisma.post.create({
      data: {
        userId: users[6].id, type: 'food', visibility: 'city',
        content: '🍕 Anyone up for a food crawl in Pal-Adajan area? Planning to hit 5 street food spots tonight. Starting at 7 PM from Pal Chowk!',
        city: 'Surat', area: 'Pal', state: 'Gujarat',
        tags: JSON.stringify(['food', 'streetfood', 'foodcrawl']),
      },
    }),
    prisma.post.create({
      data: {
        userId: users[4].id, type: 'sports', visibility: 'city',
        content: '🏏 Cricket match this Sunday morning at Vesu ground! Need players for both teams. 20-20 format. Come join! 🏆',
        city: 'Surat', area: 'Vesu', state: 'Gujarat',
        tags: JSON.stringify(['cricket', 'sports', 'sunday']),
      },
    }),
    prisma.post.create({
      data: {
        userId: users[3].id, type: 'music', visibility: 'city',
        content: '🎵 Open mic night at Café Mosaic, SG Highway! Singers, rappers, poets — all welcome. 8 PM onwards. Let\'s vibe!',
        city: 'Ahmedabad', area: 'SG Highway', state: 'Gujarat',
        tags: JSON.stringify(['music', 'openmic', 'live']),
      },
    }),
  ]);

  // Add some likes
  for (const post of posts.slice(0, 4)) {
    for (const user of users.slice(0, 5)) {
      if (user.id !== post.userId) {
        await prisma.postLike.create({ data: { postId: post.id, userId: user.id } });
      }
    }
  }

  console.log(`✅ Created ${posts.length} posts with likes`);

  // ─── EVENTS ───────────────────────────────────────────────
  const events = await Promise.all([
    prisma.event.create({
      data: {
        organizerId: users[5].id, title: 'Surat Gamers Meetup 2025', category: 'gaming',
        description: 'Biggest gaming meetup in Surat! PC/Console setups, tournaments, cosplay, and prizes.',
        city: 'Surat', area: 'Vesu', state: 'Gujarat', venue: 'VR Mall, Vesu',
        startTime: new Date('2026-06-15T18:00:00'), endTime: new Date('2026-06-15T23:00:00'), maxParticipants: 100,
      },
    }),
    prisma.event.create({
      data: {
        organizerId: users[1].id, title: 'Anime Expo Gujarat', category: 'anime',
        description: 'Cosplay contest, manga swap, figure showcase, and anime trivia night!',
        city: 'Surat', area: 'Adajan', state: 'Gujarat', venue: 'City Light Community Hall',
        startTime: new Date('2026-06-22T14:00:00'), endTime: new Date('2026-06-22T21:00:00'), maxParticipants: 200,
      },
    }),
    prisma.event.create({
      data: {
        organizerId: users[0].id, title: 'Midnight Football League', category: 'sports',
        description: 'Under-the-lights football tournament. Teams of 7. Register now!',
        city: 'Surat', area: 'Vesu', state: 'Gujarat', venue: 'Vesu Sports Complex',
        startTime: new Date('2026-06-08T21:00:00'), endTime: new Date('2026-06-09T01:00:00'), maxParticipants: 56,
      },
    }),
    prisma.event.create({
      data: {
        organizerId: users[6].id, title: 'Street Photography Walk', category: 'hobby',
        description: 'Golden hour photo walk through old Surat. All camera types welcome.',
        city: 'Surat', area: 'Nanpura', state: 'Gujarat', venue: 'Dutch Garden',
        startTime: new Date('2026-06-10T17:00:00'), endTime: new Date('2026-06-10T19:30:00'), maxParticipants: 20,
      },
    }),
  ]);

  // RSVP some users
  for (const event of events) {
    for (const user of users.slice(0, 4)) {
      await prisma.eventRsvp.create({ data: { eventId: event.id, userId: user.id, status: 'going' } });
    }
  }

  console.log(`✅ Created ${events.length} events with RSVPs`);

  // ─── COMMUNITIES ──────────────────────────────────────────
  const communities = await Promise.all([
    prisma.community.create({
      data: {
        ownerId: users[5].id, name: 'Surat Gamers', category: 'Gaming', city: 'Surat', state: 'Gujarat', color: '#7c3aed', isVerified: true,
        description: 'The ultimate gaming community for Surat. LAN parties, tournaments, and more.',
      },
    }),
    prisma.community.create({
      data: {
        ownerId: users[1].id, name: 'Gujarat Anime Club', category: 'Anime', city: 'Gujarat', state: 'Gujarat', color: '#ec4899', isVerified: true,
        description: 'For all anime and manga fans across Gujarat. Watch parties, cosplay, merch.',
      },
    }),
    prisma.community.create({
      data: {
        ownerId: users[0].id, name: 'Vesu Football Squad', category: 'Sports', city: 'Surat', state: 'Gujarat', color: '#10b981',
        description: 'Daily football at Vesu grounds. All skill levels welcome.',
      },
    }),
    prisma.community.create({
      data: {
        ownerId: users[6].id, name: 'Surat Foodies', category: 'Food', city: 'Surat', state: 'Gujarat', color: '#f59e0b', isVerified: true,
        description: 'Street food crawls, restaurant reviews, cooking sessions.',
      },
    }),
    prisma.community.create({
      data: {
        ownerId: users[2].id, name: 'Code & Coffee Surat', category: 'Tech', city: 'Surat', state: 'Gujarat', color: '#06b6d4',
        description: 'Dev meetups, hackathons, and coding sessions with coffee.',
      },
    }),
    prisma.community.create({
      data: {
        ownerId: users[2].id, name: 'Surat Riders Club', category: 'Auto', city: 'Surat', state: 'Gujarat', color: '#ef4444', isVerified: true,
        description: 'Bike rides, road trips, and meetups for two-wheeler enthusiasts.',
      },
    }),
  ]);

  // Add members to communities
  for (const community of communities) {
    for (const user of users.slice(0, 6)) {
      await prisma.communityMember.upsert({
        where: { communityId_userId: { communityId: community.id, userId: user.id } },
        create: { communityId: community.id, userId: user.id, role: user.id === community.ownerId ? 'owner' : 'member' },
        update: {},
      });
    }
  }

  console.log(`✅ Created ${communities.length} communities with members`);

  // ─── CHAT ROOMS & MESSAGES ────────────────────────────────
  // DM between Akira and NeonMiku
  const dm1 = await prisma.chatRoom.create({
    data: {
      type: 'dm',
      members: { create: [{ userId: users[0].id }, { userId: users[1].id }] },
    },
  });

  await prisma.message.createMany({
    data: [
      { roomId: dm1.id, senderId: users[1].id, content: 'Hey! Are you coming to the anime watch party?', type: 'text' },
      { roomId: dm1.id, senderId: users[0].id, content: 'Yes! What time should I arrive?', type: 'text' },
      { roomId: dm1.id, senderId: users[1].id, content: 'Around 3:30 PM. I\'ll send the address on Saturday morning 🎌', type: 'text' },
    ],
  });

  // DM between Akira and CyberRonin
  const dm2 = await prisma.chatRoom.create({
    data: {
      type: 'dm',
      members: { create: [{ userId: users[0].id }, { userId: users[2].id }] },
    },
  });

  await prisma.message.createMany({
    data: [
      { roomId: dm2.id, senderId: users[2].id, content: 'GG bro! That was insane 🔥', type: 'text' },
      { roomId: dm2.id, senderId: users[0].id, content: 'Fr! We almost clutched that 1v3', type: 'text' },
    ],
  });

  // Group chat for Vesu Football Squad
  const groupChat = await prisma.chatRoom.create({
    data: {
      type: 'group', name: 'Vesu Football Squad',
      members: { create: users.slice(0, 5).map(u => ({ userId: u.id })) },
    },
  });

  await prisma.message.createMany({
    data: [
      { roomId: groupChat.id, senderId: users[5].id, content: 'Match confirmed for Sunday at Vesu grounds!', type: 'text' },
      { roomId: groupChat.id, senderId: users[0].id, content: 'Let\'s go! I\'ll bring the ball', type: 'text' },
      { roomId: groupChat.id, senderId: users[4].id, content: 'Count me in 🏏', type: 'text' },
    ],
  });

  // Surat Gamers community chat
  const gamersChat = await prisma.chatRoom.create({
    data: {
      type: 'community', name: 'Surat Gamers', communityId: communities[0].id,
      members: { create: users.slice(0, 4).map(u => ({ userId: u.id })) },
    },
  });

  await prisma.message.createMany({
    data: [
      { roomId: gamersChat.id, senderId: users[5].id, content: 'Tournament brackets are out! Check the pinned message.', type: 'text' },
      { roomId: gamersChat.id, senderId: users[2].id, content: 'Looking for a Valorant duo for tonight', type: 'text' },
    ],
  });

  console.log(`✅ Created chat rooms and messages`);

  // ─── NOTIFICATIONS ────────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: users[0].id, type: 'event', title: 'Football match starting soon!', body: 'Your football match at Vesu starts in 2 hours' },
      { userId: users[0].id, type: 'social', title: 'NeonMiku liked your post', body: 'Your football meetup post got 24 likes' },
      { userId: users[0].id, type: 'community', title: 'New post in Surat Gamers', body: 'CyberRonin: Looking for Valorant duo...', read: true },
      { userId: users[0].id, type: 'safety', title: 'Meetup safety reminder', body: 'Your meetup with NeonMiku is tomorrow. Stay safe!', read: true },
    ],
  });

  // ─── TRUST LOGS ───────────────────────────────────────────
  for (const user of users) {
    await prisma.trustLog.create({ data: { userId: user.id, scoreChange: user.trustScore, reason: 'Account created' } });
  }

  console.log(`✅ Created notifications and trust logs`);
  console.log('\n🎉 Seed complete!\n');
  console.log('Default login: akira@kizuna.test / kizuna123');
  console.log('All users password: kizuna123');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
