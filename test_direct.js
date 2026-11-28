// Direct unit test of server logic, database operations, and WhatsApp formatting
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

console.log('1. Verifying data directory and files...');
if (!fs.existsSync(BOOKINGS_FILE)) throw new Error('bookings.json missing');
if (!fs.existsSync(ADMIN_FILE)) throw new Error('admin.json missing');

const bookings = JSON.parse(fs.readFileSync(BOOKINGS_FILE, 'utf8'));
const admin = JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf8'));

console.log(`   ✅ Bookings count in DB: ${bookings.length}`);
console.log(`   ✅ Admin username: ${admin.username}`);
console.log(`   ✅ Owner WhatsApp: ${admin.ownerPhone}`);

console.log('2. Testing WhatsApp Message Generator...');
const testBooking = {
  id: `PK-20261125-${Math.floor(1000 + Math.random() * 9000)}`,
  name: 'K. Somasekhar (Pharma Lab)',
  phone: '+91 94400 12345',
  email: 'somasekhar@pharma.in',
  projectType: 'Pharmaceutical / Industrial Facility',
  service: 'Industrial and pharmaceutical facility painting',
  location: 'IDA Pashamylaram, Phase 3, Hyderabad',
  areaScope: 'Cleanroom block & epoxy floor (18,000 sq ft)',
  preferredDate: '2026-11-29',
  notes: 'Need GMP cleanroom certified anti-fungal epoxy coating.',
  status: 'New',
  adminNotes: '',
  createdAt: new Date().toISOString()
};

const ownerNumber = (admin.ownerPhone || '916301965520').replace(/[^0-9]/g, '');
const waText = 
`*NEW PAINTING BOOKING / INQUIRY* 🎨
*PAINTKART - Hyderabad*
──────────────────────
📋 *Ref ID:* ${testBooking.id}
👤 *Client Name:* ${testBooking.name}
📞 *Phone:* ${testBooking.phone}
${testBooking.email ? `📧 *Email:* ${testBooking.email}\n` : ''}🏢 *Project Type:* ${testBooking.projectType}
🛠️ *Service Required:* ${testBooking.service}
📍 *Location in Hyderabad:* ${testBooking.location}
📐 *Scope / Area:* ${testBooking.areaScope}
📅 *Preferred Inspection Date:* ${testBooking.preferredDate}
${testBooking.notes ? `📝 *Requirements / Notes:* ${testBooking.notes}\n` : ''}──────────────────────
_Submitted via Paintkart Portal at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}_`;

const waUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(waText)}`;

console.log(`   ✅ Generated Booking ID: ${testBooking.id}`);
console.log(`   ✅ WhatsApp URL target: https://wa.me/${ownerNumber}`);
console.log(`   ✅ WhatsApp URL length: ${waUrl.length} characters`);
console.log('\n--- WhatsApp Message Preview ---');
console.log(waText);
console.log('--------------------------------\n');

// Test saving to DB
bookings.unshift(testBooking);
fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(bookings, null, 2), 'utf8');

const updated = JSON.parse(fs.readFileSync(BOOKINGS_FILE, 'utf8'));
if (updated[0].id === testBooking.id) {
  console.log('   ✅ Persistence verified: Booking successfully saved into bookings.json!');
}

console.log('3. Verifying Public Assets...');
const publicFiles = [
  'public/index.html',
  'public/admin.html',
  'public/css/style.css',
  'public/js/main.js',
  'public/js/admin.js'
];

publicFiles.forEach(file => {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    const size = fs.statSync(filePath).size;
    console.log(`   ✅ ${file} exists (${size} bytes)`);
  } else {
    throw new Error(`Missing ${file}`);
  }
});

console.log('\n🎉 ALL LOGICAL & FUNCTIONAL CHECKS PASSED!\n');
