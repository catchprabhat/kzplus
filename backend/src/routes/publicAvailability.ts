import express, { Request, Response, Router } from 'express';
import { sql } from '../config/database';
import { FLEET_CARS, FleetCar } from '../data/fleet';

const router: Router = express.Router();

const TRIGGER_PHRASES = [
  'available cars',
  'available car',
  'cars today',
  'today cars',
  'availability',
  'available',
  'free cars',
];

export function todayInIst(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function normalizeMessage(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isAvailabilityTrigger(raw: string): boolean {
  const text = normalizeMessage(raw);
  if (!text) return false;
  return TRIGGER_PHRASES.some((phrase) => text === phrase || text.includes(phrase));
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildWhatsAppMessage(
  date: string,
  available: FleetCar[],
  booked: FleetCar[]
): string {
  const heading = `Jix Auto Care — cars available today (${formatDisplayDate(date)})`;
  if (available.length === 0) {
    return `${heading}\n\nNo cars are free today. ${booked.length} car(s) are booked.`;
  }

  const lines = available.map(
    (car, index) =>
      `${index + 1}. ${car.name} (${car.type}, ${car.transmission}, ${car.fuel})`
  );

  return [
    heading,
    '',
    ...lines,
    '',
    `${available.length} car(s) free today.`,
  ].join('\n');
}

export async function getTodaysAvailability() {
  const date = todayInIst();
  const bookedRows = await sql`
    SELECT DISTINCT car_id
    FROM car_bookings
    WHERE status != 'cancelled' AND status != 'deleted'
      AND DATE(pickup_date) <= DATE(${date}::timestamp)
      AND DATE(drop_date) >= DATE(${date}::timestamp)
  ` as Array<{ car_id: string }>;

  const bookedIds = new Set(bookedRows.map((row) => String(row.car_id)));
  const available = FLEET_CARS.filter((car) => !bookedIds.has(car.id));
  const booked = FLEET_CARS.filter((car) => bookedIds.has(car.id));
  const message = buildWhatsAppMessage(date, available, booked);

  return { date, timezone: 'Asia/Kolkata', available, booked, message };
}

function extractIncomingText(req: Request): string {
  const body = req.body || {};
  if (typeof body.Body === 'string') return body.Body;
  if (typeof body.body === 'string') return body.body;
  if (typeof body.message === 'string') return body.message;
  if (typeof body.text === 'string') return body.text;
  if (typeof body.q === 'string') return body.q;

  const metaText = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.text?.body;
  if (typeof metaText === 'string') return metaText;

  if (typeof req.query.q === 'string') return req.query.q;
  return '';
}

function wantsTwiml(req: Request): boolean {
  const body = req.body || {};
  if (typeof body.Body === 'string' && (body.From || body.To)) return true;
  const accept = String(req.headers.accept || '');
  return accept.includes('xml');
}

router.get('/available-cars', async (_req: Request, res: Response) => {
  try {
    const result = await getTodaysAvailability();
    res.json(result);
  } catch (error) {
    console.error('Error fetching public available cars:', error);
    res.status(500).json({ error: 'Failed to fetch available cars' });
  }
});

router.all('/whatsapp', async (req: Request, res: Response) => {
  try {
    const incoming = extractIncomingText(req);
    const triggered = incoming.trim() === '' || isAvailabilityTrigger(incoming);
    const help =
      'Send AVAILABLE CARS to see which Jix Auto Care cars are free today.';

    if (!triggered) {
      if (wantsTwiml(req)) {
        res.type('text/xml');
        return res.send(
          `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xmlEscape(help)}</Message></Response>`
        );
      }
      return res.json({ ok: true, matched: false, message: help });
    }

    const result = await getTodaysAvailability();
    if (wantsTwiml(req)) {
      res.type('text/xml');
      return res.send(
        `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xmlEscape(result.message)}</Message></Response>`
      );
    }

    return res.json({ ok: true, matched: true, ...result });
  } catch (error) {
    console.error('Error handling WhatsApp availability request:', error);
    const fallback = 'Could not fetch available cars right now. Please try again.';
    if (wantsTwiml(req)) {
      res.type('text/xml');
      return res.status(500).send(
        `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${xmlEscape(fallback)}</Message></Response>`
      );
    }
    res.status(500).json({ error: fallback });
  }
});

export default router;
