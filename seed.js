// Run once:  npm run seed
// Adds the starting list of services to MongoDB Atlas and creates the indexes. Safe to run again.
require('dotenv').config();
const connectDB = require('./config/db');
const Service = require('./models/Service');
const User = require('./models/User');
const Provider = require('./models/Provider');
const Booking = require('./models/Booking');
const BookingHistory = require('./models/BookingHistory');
const Transaction = require('./models/Transaction');
const Notification = require('./models/Notification');
const Counter = require('./models/Counter');

const services = [
  { name: 'AC Repair & Service', nameUr: 'اے سی کی مرمت اور سروس', category: 'home', price: 2500, icon: 'wind', description: 'Gas refill, cleaning, installation and repair for split and window ACs.' },
  { name: 'Electrician', nameUr: 'الیکٹریشن', category: 'home', price: 1200, icon: 'zap', description: 'Wiring, switches, fans, breakers and any electrical fault fixed safely.' },
  { name: 'Plumber', nameUr: 'پلمبر', category: 'home', price: 1000, icon: 'droplets', description: 'Leaks, taps, geysers, tanks and blocked drains sorted quickly.' },
  { name: 'Home Deep Cleaning', nameUr: 'گھر کی مکمل صفائی', category: 'home', price: 4500, icon: 'sparkles', description: 'Kitchen, bathrooms, floors and sofas cleaned by a trained crew.' },
  { name: 'Carpenter', nameUr: 'کارپینٹر', category: 'home', price: 1500, icon: 'hammer', description: 'Doors, wardrobes, beds and furniture repair or assembly.' },
  { name: 'Painter', nameUr: 'پینٹر', category: 'home', price: 3500, icon: 'paint', description: 'Interior and exterior painting with clean finishing.' },
  { name: 'Doctor Home Visit', nameUr: 'ڈاکٹر کا گھر پر معائنہ', category: 'healthcare', price: 3000, icon: 'stethoscope', description: 'A qualified doctor examines you at home and writes a prescription.' },
  { name: 'Nurse at Home', nameUr: 'گھر پر نرس', category: 'healthcare', price: 2000, icon: 'syringe', description: 'Injections, drips, dressing and post-surgery care at home.' },
  { name: 'Physiotherapy', nameUr: 'فزیوتھراپی', category: 'healthcare', price: 2500, icon: 'activity', description: 'One-on-one physiotherapy session at your doorstep.' },
  { name: 'Lab Sample Collection', nameUr: 'لیب ٹیسٹ کا نمونہ', category: 'healthcare', price: 800, icon: 'flask', description: 'Blood and other samples collected at home, reports sent online.' },
  { name: 'Elderly Care Attendant', nameUr: 'بزرگوں کی دیکھ بھال', category: 'healthcare', price: 3500, icon: 'care', description: 'A trained attendant for daily care and companionship.' },
];

(async () => {
  await connectDB();
  await Service.bulkWrite(services.map((s) => ({ updateOne: { filter: { name: s.name }, update: { $setOnInsert: s }, upsert: true } })));
  await Promise.all([User, Provider, Booking, BookingHistory, Transaction, Notification, Counter, Service].map((m) => m.init()));
  console.log(`Done. ${await Service.countDocuments()} services are in your database.`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
