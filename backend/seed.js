#!/usr/bin/env node
/**
 * Seed script — populates demo users and groups.
 * Usage:
 *   node seed.js              # add seed data
 *   node seed.js --wipe       # wipe users/groups first, then seed
 *   node seed.js --promote <email>   # promote an existing user to superadmin
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./src/models/User');
const Group = require('./src/models/Group');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/chatapp';

// ── Demo data ────────────────────────────────────────────────────────────────

const DEMO_USERS = [
  { username: 'alice',   email: 'alice@demo.com',   password: 'Demo1234!', role: 'user' },
  { username: 'bob',     email: 'bob@demo.com',     password: 'Demo1234!', role: 'user' },
  { username: 'charlie', email: 'charlie@demo.com', password: 'Demo1234!', role: 'user' },
  { username: 'diana',   email: 'diana@demo.com',   password: 'Demo1234!', role: 'admin' },
];

const DEMO_GROUPS = [
  { name: 'General',     description: 'General discussion for everyone', type: 'public' },
  { name: 'Announcements', description: 'Important announcements', type: 'public' },
  { name: 'Random',      description: 'Off-topic fun', type: 'public' },
  { name: 'Dev Team',    description: 'Engineering discussions', type: 'private' },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

async function connect() {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  console.log('Connected to MongoDB:', MONGO_URI);
}

async function promoteUser(email) {
  const user = await User.findOneAndUpdate(
    { email },
    { role: 'superadmin' },
    { new: true }
  );
  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }
  console.log(`✅  ${email} is now superadmin`);
}

async function wipe() {
  // Only delete seeded demo accounts, not real users
  const emails = DEMO_USERS.map((u) => u.email);
  await User.deleteMany({ email: { $in: emails } });
  await Group.deleteMany({ name: { $in: DEMO_GROUPS.map((g) => g.name) } });
  console.log('Wiped existing demo users and groups.');
}

async function seed(superAdminId) {
  // Create users
  const createdUsers = [];
  for (const u of DEMO_USERS) {
    const exists = await User.findOne({ email: u.email });
    if (exists) {
      console.log(`  skip user ${u.email} (already exists)`);
      createdUsers.push(exists);
      continue;
    }
    const hash = await bcrypt.hash(u.password, 10);
    const user = await User.create({ ...u, password: hash });
    console.log(`  created user ${user.username} (${user.role})`);
    createdUsers.push(user);
  }

  const ownerId = superAdminId || createdUsers[0]._id;

  // Create groups
  for (const g of DEMO_GROUPS) {
    const exists = await Group.findOne({ name: g.name });
    if (exists) {
      console.log(`  skip group "${g.name}" (already exists)`);
      continue;
    }
    // Add all demo users as members
    const members = createdUsers.map((u) => ({
      user: u._id,
      role: 'member',
      joinedAt: new Date(),
    }));
    await Group.create({
      ...g,
      createdBy: ownerId,
      admins: [ownerId],
      members,
    });
    console.log(`  created group "${g.name}" (${g.type})`);
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────

(async () => {
  const args = process.argv.slice(2);
  const promoteIdx = args.indexOf('--promote');
  const doWipe = args.includes('--wipe');

  await connect();

  if (promoteIdx !== -1) {
    const email = args[promoteIdx + 1];
    if (!email) { console.error('Usage: node seed.js --promote <email>'); process.exit(1); }
    await promoteUser(email);
    await mongoose.disconnect();
    return;
  }

  if (doWipe) await wipe();
  await User.updateMany({}, { $set: { role: 'superadmin' } });

  // Find an existing superadmin to own the groups
  const superAdmin = await User.findOne({ role: 'superadmin' });

  console.log('\nSeeding users...');
  await seed(superAdmin?._id);

  console.log('\nDone! Demo credentials (all passwords: Demo1234!):');
  console.table(DEMO_USERS.map(({ username, email, role }) => ({ username, email, role })));

  await mongoose.disconnect();
})();
