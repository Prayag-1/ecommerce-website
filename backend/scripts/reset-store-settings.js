// Clears store details saved in the database by a previous setup (contact
// details, SEO text, homepage titles), so the values in store.config.json are
// used again. Run it once when handing the app to a new store:
//
//   MONGODB_URI=mongodb://... npm run reset-store-settings
//
// It does not touch products, orders, customers, banner images, homepage
// product picks or social links.
require('dotenv').config();
const mongoose = require('mongoose');
const Settings = require('../src/models/settings.model');

(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Set MONGODB_URI first.');
    process.exit(2);
  }
  await mongoose.connect(uri);
  const removed = await Settings.deleteMany({ key: { $in: ['contact', 'seo'] } });
  const home = await Settings.updateOne(
    { key: 'homepage' },
    {
      $unset: {
        'data.featuredProductsTitle': '',
        'data.featuredProductsSubtitle': '',
        'data.newArrivalsTitle': '',
        'data.newArrivalsSubtitle': '',
        'data.newsletterTitle': '',
        'data.newsletterSubtitle': ''
      }
    }
  );
  console.log(`Cleared contact/SEO settings (${removed.deletedCount}) and homepage titles (${home.modifiedCount}).`);
  console.log('The store now uses the name, contact details and text in store.config.json.');
  await mongoose.disconnect();
})().catch(err => {
  console.error(err.message);
  process.exit(1);
});
