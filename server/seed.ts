import bcrypt from 'bcryptjs';
import { db, createNotification } from './db.ts';
import { analyzeImageSignature } from './ai/agents.ts';
import { evaluateAndStoreMatch, LostItemRow, FoundItemRow } from './ai/orchestrator.ts';

export async function seedDatabaseIfEmpty(): Promise<void> {
  const userCount = db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number };
  if (userCount.cnt > 0) return;

  console.log('[Seed] Initializing FindIt AI demo users, items, and AI matches...');

  const userHash = bcrypt.hashSync('DemoUser123!', 10);
  const adminHash = bcrypt.hashSync('AdminFindIt123!', 10);

  const alexId = Number(
    db
      .prepare(`INSERT INTO users (name, email, password_hash, role, phone, city) VALUES (?, ?, ?, 'user', ?, ?)`)
      .run('Alex Rivera', 'alex@findit.ai', userHash, '+1 (415) 555-0142', 'San Francisco, CA').lastInsertRowid
  );

  const mayaId = Number(
    db
      .prepare(`INSERT INTO users (name, email, password_hash, role, phone, city) VALUES (?, ?, ?, 'user', ?, ?)`)
      .run('Maya Chen', 'maya@findit.ai', userHash, '+1 (415) 555-0189', 'San Francisco, CA').lastInsertRowid
  );

  const liamId = Number(
    db
      .prepare(`INSERT INTO users (name, email, password_hash, role, phone, city) VALUES (?, ?, ?, 'user', ?, ?)`)
      .run('Liam Patel', 'liam@findit.ai', userHash, '+1 (415) 555-0164', 'San Francisco, CA').lastInsertRowid
  );

  db.prepare(`INSERT INTO users (name, email, password_hash, role, phone, city) VALUES (?, ?, ?, 'admin', ?, ?)`).run(
    'Jordan Vance (Admin)',
    'admin@findit.ai',
    adminHash,
    '+1 (415) 555-0100',
    'San Francisco, CA'
  );

  // Demo Lost Items
  const lostSeeds = [
    {
      userId: alexId,
      itemName: 'Black Pebble-Grain Leather Bifold Wallet',
      category: 'Wallets',
      description:
        'Slim black genuine pebble-grain leather bifold wallet lost near the Ferry Building cafe tables. Has subtle wear along the fold.',
      imageUrl: '/demo-images/lost-wallet.jpg',
      lostDate: '2026-12-06',
      locationName: 'Ferry Building Marketplace, Embarcadero',
      latitude: 37.7955,
      longitude: -122.3937,
      identifyingDetails: 'Contains Chase Sapphire card, SF Library card, and a folded coffee punch card with initials AR.',
      contactInfo: 'alex@findit.ai',
      status: 'matched',
    },
    {
      userId: alexId,
      itemName: 'Navy Blue Canvas Laptop Backpack',
      category: 'Bags',
      description:
        'Navy blue canvas commuter backpack with brown leather accent straps and brass buckles. Lost near Civic Center library steps.',
      imageUrl: '/demo-images/lost-backpack.jpg',
      lostDate: '2026-12-05',
      locationName: 'SF Main Public Library, Civic Center',
      latitude: 37.7791,
      longitude: -122.4157,
      identifyingDetails: 'Red micro-carabiner clipped inside front pocket, 14-inch laptop sleeve with a teal sticky note.',
      contactInfo: 'alex@findit.ai',
      status: 'matched',
    },
    {
      userId: liamId,
      itemName: 'Silver Titanium Smartphone in Clear Case',
      category: 'Mobile Phones',
      description:
        'Modern silver titanium smartphone inside a transparent MagSafe-style clear protective case. Left on an outdoor marble table.',
      imageUrl: '/demo-images/lost-phone.jpg',
      lostDate: '2026-12-07',
      locationName: 'Union Square Plaza, Powell St',
      latitude: 37.7879,
      longitude: -122.4075,
      identifyingDetails: 'Lock screen shows Yosemite Half Dome photo; tiny blue guitar pick tucked inside the back of the clear case.',
      contactInfo: 'liam@findit.ai',
      status: 'matched',
    },
    {
      userId: alexId,
      itemName: 'Silver Stainless Steel Wristwatch (Navy Dial)',
      category: 'Watches',
      description:
        'Classic silver stainless steel analog wristwatch with a deep navy blue sunburst dial and date window.',
      imageUrl: '/demo-images/lost-watch.jpg',
      lostDate: '2026-12-04',
      locationName: 'Yerba Buena Gardens, SOMA',
      latitude: 37.7854,
      longitude: -122.4026,
      identifyingDetails: 'Engraved "J.R. 2024" lightly on the steel caseback; minor hairline scuff near the 4 o-clock lug.',
      contactInfo: 'alex@findit.ai',
      status: 'active',
    },
    {
      userId: liamId,
      itemName: 'Navy Canvas Commuter Daypack (Recovered Demo)',
      category: 'Bags',
      description:
        'Recovered demo backpack: navy blue canvas daypack with brown leather straps left on BART platform bench.',
      imageUrl: '/demo-images/lost-backpack.jpg',
      lostDate: '2026-11-28',
      locationName: 'Montgomery BART Station',
      latitude: 37.7894,
      longitude: -122.4014,
      identifyingDetails: 'Silver USB-C braided cable and luggage tag inside front pocket.',
      contactInfo: 'liam@findit.ai',
      status: 'recovered',
    },
  ];

  // Demo Found Items
  const foundSeeds = [
    {
      userId: mayaId,
      itemName: 'Found Black Leather Bifold Wallet',
      category: 'Wallets',
      description:
        'Picked up a black textured leather bifold wallet resting on a stone park bench near the waterfront promenade.',
      imageUrl: '/demo-images/found-wallet.jpg',
      foundDate: '2026-12-06',
      locationName: 'Sue Bierman Park, Embarcadero',
      latitude: 37.7959,
      longitude: -122.3962,
      privateDetails: 'Inside are a blue Chase Sapphire credit card, municipal library card, and stamped coffee loyalty card signed AR.',
      contactInfo: 'maya@findit.ai',
      status: 'matched',
    },
    {
      userId: mayaId,
      itemName: 'Found Navy Blue Backpack with Leather Trim',
      category: 'Bags',
      description:
        'Found an unattended navy blue canvas daypack with brown leather straps on a transit terminal bench.',
      imageUrl: '/demo-images/found-backpack.jpg',
      foundDate: '2026-12-05',
      locationName: 'Civic Center Transit Concourse',
      latitude: 37.7798,
      longitude: -122.4138,
      privateDetails: 'Has a small red carabiner inside front zip pouch and a teal sticky note tucked in the padded laptop sleeve.',
      contactInfo: 'maya@findit.ai',
      status: 'matched',
    },
    {
      userId: mayaId,
      itemName: 'Found Titanium Smartphone in Clear Case',
      category: 'Mobile Phones',
      description:
        'Found a silver titanium smartphone with a clear protective case left on a cafe counter near Market & Powell.',
      imageUrl: '/demo-images/found-phone.jpg',
      foundDate: '2026-12-07',
      locationName: 'Powell & Market Cafe Counter',
      latitude: 37.7848,
      longitude: -122.4079,
      privateDetails: 'Wallpaper shows Half Dome mountain sunset; a small blue guitar pick is wedged behind the transparent case.',
      contactInfo: 'maya@findit.ai',
      status: 'matched',
    },
    {
      userId: liamId,
      itemName: 'Found Silver Analog Watch with Blue Face',
      category: 'Watches',
      description:
        'Turned in a silver metal link wristwatch with a dark blue dial found sitting on a public gallery shelf.',
      imageUrl: '/demo-images/found-watch.jpg',
      foundDate: '2026-12-05',
      locationName: 'Metreon Mezzanine Lounge, SOMA',
      latitude: 37.7844,
      longitude: -122.4034,
      privateDetails: 'Caseback has subtle engraving "J.R. 2024" and a small scratch near the lower right lug.',
      contactInfo: 'liam@findit.ai',
      status: 'active',
    },
    {
      userId: mayaId,
      itemName: 'Found Navy Canvas Commuter Daypack',
      category: 'Bags',
      description:
        'Recovered demo item: navy canvas backpack with brown leather trim handed in at Montgomery Station booth.',
      imageUrl: '/demo-images/found-backpack.jpg',
      foundDate: '2026-11-28',
      locationName: 'Montgomery Station Mezzanine',
      latitude: 37.7892,
      longitude: -122.4018,
      privateDetails: 'Contains braided USB-C cord and two-prong airline adapter.',
      contactInfo: 'maya@findit.ai',
      status: 'recovered',
    },
  ];

  const insertedLost: LostItemRow[] = [];
  for (const item of lostSeeds) {
    const sig = await analyzeImageSignature(item.imageUrl, item.category);
    const id = Number(
      db
        .prepare(
          `INSERT INTO lost_items (
            user_id, item_name, category, description, image_url, lost_date,
            location_name, latitude, longitude, identifying_details, contact_info,
            status, is_demo, ai_image_tags, ai_color_palette, image_hash
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
        )
        .run(
          item.userId,
          item.itemName,
          item.category,
          item.description,
          item.imageUrl,
          item.lostDate,
          item.locationName,
          item.latitude,
          item.longitude,
          item.identifyingDetails,
          item.contactInfo,
          item.status,
          JSON.stringify(sig.tags),
          JSON.stringify(sig.palette),
          sig.dHash
        ).lastInsertRowid
    );
    insertedLost.push(db.prepare(`SELECT * FROM lost_items WHERE id = ?`).get(id) as unknown as LostItemRow);
  }

  const insertedFound: FoundItemRow[] = [];
  for (const item of foundSeeds) {
    const sig = await analyzeImageSignature(item.imageUrl, item.category);
    const id = Number(
      db
        .prepare(
          `INSERT INTO found_items (
            user_id, item_name, category, description, image_url, found_date,
            location_name, latitude, longitude, private_identifying_details, contact_info,
            status, is_demo, ai_image_tags, ai_color_palette, image_hash
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
        )
        .run(
          item.userId,
          item.itemName,
          item.category,
          item.description,
          item.imageUrl,
          item.foundDate,
          item.locationName,
          item.latitude,
          item.longitude,
          item.privateDetails,
          item.contactInfo,
          item.status,
          JSON.stringify(sig.tags),
          JSON.stringify(sig.palette),
          sig.dHash
        ).lastInsertRowid
    );
    insertedFound.push(db.prepare(`SELECT * FROM found_items WHERE id = ?`).get(id) as unknown as FoundItemRow);
  }

  // Run multi-agent orchestrator on matching demo pairs
  for (let i = 0; i < Math.min(insertedLost.length, insertedFound.length); i++) {
    await evaluateAndStoreMatch(insertedLost[i], insertedFound[i], false);
  }

  // Record the pre-recovered demo pair in recovery_records
  const recoveredMatch = db
    .prepare(`SELECT id FROM ai_matches WHERE lost_item_id = ? AND found_item_id = ?`)
    .get(insertedLost[4].id, insertedFound[4].id) as { id: number } | undefined;

  if (recoveredMatch) {
    db.prepare(`UPDATE ai_matches SET status = 'verified' WHERE id = ?`).run(recoveredMatch.id);
    db.prepare(
      `INSERT INTO recovery_records (lost_item_id, found_item_id, match_id, owner_user_id, finder_user_id, handover_notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      insertedLost[4].id,
      insertedFound[4].id,
      recoveredMatch.id,
      liamId,
      mayaId,
      'Demo verification completed and item returned at Montgomery Station.'
    );
  }

  // Seed helpful initial notifications for demo accounts
  createNotification(
    alexId,
    'match_found',
    'Excellent Match: Black Leather Bifold Wallet',
    'FindIt AI matched your lost wallet with a found report at Sue Bierman Park (0.22 km away). Click to request verification.',
    '/matches'
  );
  createNotification(
    alexId,
    'match_found',
    'Excellent Match: Navy Blue Backpack',
    'FindIt AI detected a high-confidence match at Civic Center Transit Concourse.',
    '/matches'
  );
  createNotification(
    mayaId,
    'match_found',
    '3 Found Items Have Potential Owners',
    'Your found reports (Wallet, Backpack, Smartphone) matched recent lost-item filings.',
    '/matches'
  );

  console.log('[Seed] Demo database populated successfully.');
}
