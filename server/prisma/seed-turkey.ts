/**
 * Additive, removable demo data for the Turkey pilot.
 *
 *   npx ts-node prisma/seed-turkey.ts            create demo users, shipments, trips
 *   npx ts-node prisma/seed-turkey.ts --remove   delete exactly what this script created
 *
 * Everything is keyed by the "seed-tr-" id prefix, so it never touches real data
 * and running it twice does not duplicate anything.
 */
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const allowSelfSigned = process.env.DATABASE_SSL_ALLOW_SELF_SIGNED === 'true';
const pool = new Pool({
  connectionString: allowSelfSigned ? url.replace(/sslmode=require/gi, 'sslmode=no-verify') : url,
  ssl: /sslmode=|ssl=true/i.test(url) ? { rejectUnauthorized: !allowSelfSigned } : undefined,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const PREFIX = 'seed-tr-';

// [first, last, home city, portrait gender, portrait number] - portraits are real-looking photos from randomuser.me
const PEOPLE: [string, string, string, 'men' | 'women', number][] = [
  ['Elif', 'Yılmaz', 'İstanbul', 'women', 44], ['Mehmet', 'Kaya', 'Ankara', 'men', 32], ['Zeynep', 'Demir', 'İzmir', 'women', 65],
  ['Can', 'Şahin', 'Antalya', 'men', 75], ['Ayşe', 'Çelik', 'Bursa', 'women', 12], ['Burak', 'Aydın', 'İstanbul', 'men', 11],
  ['Selin', 'Arslan', 'Ankara', 'women', 90], ['Emre', 'Doğan', 'İzmir', 'men', 52], ['Defne', 'Koç', 'İstanbul', 'women', 28],
  ['Kerem', 'Öztürk', 'Antalya', 'men', 18], ['Naz', 'Aksoy', 'Bursa', 'women', 33], ['Onur', 'Polat', 'İstanbul', 'men', 64],
];

// [origin, dest] using city + country
const TR = 'Turkey';
const ROUTES: [string, string, string, string][] = [
  ['İstanbul', TR, 'Ankara', TR], ['İstanbul', TR, 'İzmir', TR], ['İstanbul', TR, 'Antalya', TR],
  ['Ankara', TR, 'İstanbul', TR], ['İzmir', TR, 'İstanbul', TR], ['Bursa', TR, 'Ankara', TR],
  ['Antalya', TR, 'İstanbul', TR], ['Ankara', TR, 'İzmir', TR], ['İstanbul', TR, 'Bursa', TR],
  ['İzmir', TR, 'Antalya', TR], ['İstanbul', TR, 'Berlin', 'Germany'], ['İstanbul', TR, 'Stockholm', 'Sweden'],
  ['İstanbul', TR, 'London', 'United Kingdom'], ['Ankara', TR, 'Amsterdam', 'Netherlands'],
  ['Berlin', 'Germany', 'İstanbul', TR], ['Stockholm', 'Sweden', 'İstanbul', TR],
];

const CONTENT: [string, string, number][] = [
  ['Documents (contract papers)', 'DOCUMENT', 0.3], ['Clothing, 2 jackets', 'PACKAGE', 2],
  ['Laptop charger and accessories', 'PACKAGE', 1.2], ['Gift box, handmade ceramics', 'BOX', 3.5],
  ['Books (4)', 'PACKAGE', 3], ['Passport renewal envelope', 'ENVELOPE', 0.1],
  ['Medication (sealed, prescribed)', 'PACKAGE', 0.8], ['Baby clothes', 'PACKAGE', 1.5],
  ['Spare phone parts', 'PACKAGE', 0.6], ['Turkish delight and coffee', 'BOX', 2.5],
];

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pick = <T,>(xs: T[]) => xs[rnd(0, xs.length - 1)];
const days = (n: number) => new Date(Date.now() + n * 86400000);
const intl = (r: (typeof ROUTES)[number]) => r[1] !== r[3];

/** Same scale the app suggests, with some human variation, rounded to ₺50. */
const price = (international: boolean, kg: number) => {
  const base = international ? 600 : 200;
  const perKg = international ? 300 : 60;
  const raw = (base + perKg * kg) * (0.85 + Math.random() * 0.4);
  return Math.max(150, Math.round(raw / 50) * 50);
};

async function remove() {
  const travels = await prisma.travel.deleteMany({ where: { travelerId: { startsWith: PREFIX } } });
  const ships = await prisma.shipment.deleteMany({ where: { senderId: { startsWith: PREFIX } } });
  const users = await prisma.user.deleteMany({ where: { id: { startsWith: PREFIX } } });
  console.log(`Removed ${users.count} users, ${ships.count} shipments, ${travels.count} trips.`);
}

async function create() {
  const ids: string[] = [];
  for (const [i, [firstName, lastName, city, gender, portrait]] of PEOPLE.entries()) {
    const id = `${PREFIX}${String(i + 1).padStart(2, '0')}`;
    ids.push(id);
    const data = {
      email: `${id}@seed.raven.test`,
      firstName,
      lastName,
      phone: `5${rnd(30, 59)}${rnd(1000000, 9999999)}`,
      phoneCode: '+90',
      country: TR,
      countryCode: 'TR',
      city,
      dateOfBirth: new Date(rnd(1980, 2000), rnd(0, 11), rnd(1, 28)),
      verificationStatus: 'verified' as const,
      avatar: `https://randomuser.me/api/portraits/${gender}/${portrait}.jpg`,
    };
    await prisma.user.upsert({ where: { id }, update: data, create: { id, ...data } });
  }

  const existingShipments = await prisma.shipment.count({ where: { senderId: { startsWith: PREFIX } } });
  if (existingShipments === 0) {
    for (let i = 0; i < 25; i++) {
      const r = pick(ROUTES);
      const [content, packageType, weight] = pick(CONTENT);
      const sender = pick(ids);
      const start = rnd(2, 20);
      const person = PEOPLE[ids.indexOf(sender)];
      await prisma.shipment.create({
        data: {
          originCountry: r[1], originCity: r[0], destCountry: r[3], destCity: r[2],
          weight, weightUnit: 'kg', content, packageType: packageType as any,
          dateStart: days(start), dateEnd: days(start + rnd(4, 12)),
          price: price(intl(r), weight),
          imageUrl: `https://picsum.photos/seed/raven-${i}-${rnd(1, 9999)}/800/600`,
          currency: 'TRY', status: 'OPEN',
          senderFullName: `${person[0]} ${person[1]}`, senderPhoneCode: '+90',
          senderId: sender,
        },
      });
    }
  }

  const existingTrips = await prisma.travel.count({ where: { travelerId: { startsWith: PREFIX } } });
  if (existingTrips === 0) {
    for (let i = 0; i < 15; i++) {
      const r = pick(ROUTES);
      const dep = rnd(2, 25);
      await prisma.travel.create({
        data: {
          fromCountry: r[1], fromCity: r[0], toCountry: r[3], toCity: r[2],
          departureDate: days(dep), arrivalDate: days(dep),
          availableWeight: rnd(2, 15), weightUnit: 'kg',
          pricePerKg: intl(r) ? rnd(5, 8) * 50 : rnd(1, 2) * 50, currency: 'TRY',
          travelerId: pick(ids),
        },
      });
    }
  }

  const [u, s, t] = await Promise.all([
    prisma.user.count({ where: { id: { startsWith: PREFIX } } }),
    prisma.shipment.count({ where: { senderId: { startsWith: PREFIX } } }),
    prisma.travel.count({ where: { travelerId: { startsWith: PREFIX } } }),
  ]);
  console.log(`Demo data ready: ${u} users, ${s} shipments, ${t} trips.`);
}

(process.argv.includes('--remove') ? remove() : create())
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
