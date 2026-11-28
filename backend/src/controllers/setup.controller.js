// First-run setup: create the store's first admin from the website.
//
// Only works while there is no admin user. Because anyone could open a new
// site before its owner, it also needs a setup code: SETUP_TOKEN from .env,
// or (if that is not set) a random code printed to the server log at start-up.
const crypto = require('crypto');
const User = require('../models/user.model');

let generatedToken = null;
let creating = false;

const setupToken = () => process.env.SETUP_TOKEN || generatedToken;

const adminExists = async () => (await User.countDocuments({ role: 'admin' })) > 0;

// Called once at start-up: prints the setup code when the store has no admin
const announceSetupIfNeeded = async () => {
  try {
    if (await adminExists()) return;
    if (!process.env.SETUP_TOKEN) {
      generatedToken = crypto.randomBytes(6).toString('hex').toUpperCase();
    }
    console.log('\n================================================================');
    console.log(' No admin account yet. Open /setup on the website to create one.');
    console.log(process.env.SETUP_TOKEN
      ? ' Setup code: the SETUP_TOKEN value from your .env file'
      : ` Setup code: ${generatedToken}  (changes every restart; set SETUP_TOKEN to fix it)`);
    console.log('================================================================\n');
  } catch (err) {
    console.error('Could not check for an admin account:', err.message);
  }
};

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// @desc    Is first-run setup still needed?
// @route   GET /api/setup/status
// @access  Public
const getSetupStatus = async (req, res) => {
  res.status(200).json({ success: true, needsSetup: !(await adminExists()) });
};

// @desc    Create the first admin
// @route   POST /api/setup/admin
// @access  Public, only while no admin exists, with the setup code
const createFirstAdmin = async (req, res) => {
  if (creating || (await adminExists())) {
    return res.status(403).json({ success: false, error: 'Setup is already complete. Please sign in.' });
  }
  const { setupCode, name, email, password } = req.body || {};
  if (!setupToken() || !safeEqual(String(setupCode || '').trim().toUpperCase(), String(setupToken()).toUpperCase())) {
    return res.status(401).json({ success: false, error: 'The setup code is not correct. It is shown in the server log.' });
  }
  if (!name || !email || !password) {
    return res.status(400).json({ success: false, error: 'Name, email and password are required' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
  }

  creating = true;
  try {
    if (await adminExists()) {
      return res.status(403).json({ success: false, error: 'Setup is already complete. Please sign in.' });
    }
    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    let admin;
    if (existing) {
      // Promote an existing account (e.g. the owner signed up as a customer first)
      existing.role = 'admin';
      existing.status = 'active';
      existing.isEmailVerified = true;
      existing.password = password;
      existing.name = name;
      admin = await existing.save();
    } else {
      admin = await User.create({
        name,
        email,
        password,
        role: 'admin',
        status: 'active',
        isEmailVerified: true
      });
    }
    generatedToken = null;
    console.log('First admin account created; /setup is now closed.');
    const token = admin.getSignedJwtToken();
    res.status(201).json({
      success: true,
      token,
      user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role, isEmailVerified: true }
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  } finally {
    creating = false;
  }
};

module.exports = { getSetupStatus, createFirstAdmin, announceSetupIfNeeded };
