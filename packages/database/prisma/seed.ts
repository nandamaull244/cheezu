import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_FRAMES = [
  {
    id: 'korea',
    name: 'Aesthetic Korea',
    category: 'Korea',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FFEEDE',
    innerBgHex: '#FAF6F0',
    textColorHex: '#4A3B32',
    footerLabel: 'cheezu · seoul cafe',
    footerRight: '12.12.26',
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 1,
  },
  {
    id: 'retro',
    name: 'Retro',
    category: 'Retro',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#F59E0B',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · warm film',
    footerRight: '04 CUTS',
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 2,
  },
  {
    id: 'minimalis',
    name: 'Minimalis',
    category: 'Minimalis',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: false,
    price: 0,
    badgeText: 'FREE',
    frameBgHex: '#FAF6F0',
    innerBgHex: '#FFFDF9',
    textColorHex: '#4A3B32',
    footerLabel: 'studio.cheezu.id',
    footerRight: 'oat edition',
    showOnLanding: true,
    allowUserCustom: true,
    sortOrder: 3,
  },
  {
    id: 'birthday',
    name: 'Birthday',
    category: 'Birthday',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 5000,
    badgeText: 'Rp5.000',
    frameBgHex: '#FFDDB8',
    innerBgHex: '#FFFDF9',
    textColorHex: '#2A1700',
    footerLabel: 'cheezu · happy day',
    footerRight: 'WISH',
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 4,
  },
  {
    id: 'event',
    name: 'Event',
    category: 'Event',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 10000,
    badgeText: 'Rp10.000',
    frameBgHex: '#FFDAD8',
    innerBgHex: '#FAF6F0',
    textColorHex: '#410006',
    footerLabel: 'cheezu · event',
    footerRight: '2026',
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 5,
  },
  {
    id: 'wedding',
    name: 'Wedding',
    category: 'Wedding',
    layoutType: 'strip-1x4',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    isPremium: true,
    price: 20000,
    badgeText: 'Rp20.000',
    frameBgHex: '#D3FBDA',
    innerBgHex: '#FFFDF9',
    textColorHex: '#00210E',
    footerLabel: 'cheezu · forever',
    footerRight: 'LOVE',
    showOnLanding: false,
    allowUserCustom: false,
    sortOrder: 6,
  },
];

async function main() {
  for (const frame of DEFAULT_FRAMES) {
    await prisma.frameTemplate.upsert({
      where: { id: frame.id },
      update: frame,
      create: frame,
    });
  }

  await prisma.landingConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      heroTitle: 'Hai, Cheezu! Your Cute Moment Starts Here',
      heroSubtitle:
        'Photo booth langsung di browser. Tanpa instal aplikasi, tanpa antre.',
      announcementText: 'Studio Online',
      promoEnabled: true,
      promoBadge: 'PROMO SPESIAL',
      promoTitle: 'Gratis Studio Lighting + Upload Layout Canva Sendiri!',
      promoSubtitle:
        'Foto bareng teman di LDR Room tanpa batas, atau buka semua frame premium mulai Rp5.000 via QRIS.',
      promoCode: 'CHEEZU26',
      campaignEnabled: false,
      campaignName: 'Ramadhan Kareem',
      campaignTag: 'Ramadhan',
      campaignBadge: 'EDISI RAMADHAN',
      campaignTitle: 'Abadikan Momen Bukber & Lebaran di Cheezu!',
      campaignSubtitle:
        'Pakai koleksi frame & stiker spesial Ramadhan edisi terbatas bersama keluarga dan sahabat.',
      campaignAccentHex: '#84A98C',
      featuredFrameIds: ['korea', 'retro', 'minimalis'],
    },
  });

  console.log(`Seeded ${DEFAULT_FRAMES.length} Cheezu frame templates & landing config.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
