const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BACKEND_ROOT = path.resolve(__dirname, '..');

function collectRoutes(router, prefix = '') {
  const out = [];
  for (const layer of router.stack || []) {
    if (layer.route) {
      const routePath = `${prefix}${layer.route.path}`;
      const methods = Object.keys(layer.route.methods).sort();
      for (const m of methods) {
        out.push(`${m.toUpperCase()} ${routePath}`);
      }
    } else if (layer.name === 'router' && layer.handle?.stack) {
      out.push(...collectRoutes(layer.handle, prefix));
    }
  }
  return out;
}

function walkJs(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'tests'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(full, out);
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

describe('Backend route integrity & security invariants', () => {
  const routeFiles = [
    'admin', 'auth', 'banners', 'config', 'customers', 'delivery',
    'foods', 'grocery', 'orders', 'pushNotifications', 'restaurants', 'vendors', 'zones',
  ];

  it('loads all 13 route modules with zero duplicate METHOD+path entries', () => {
    for (const name of routeFiles) {
      const router = require(path.join(BACKEND_ROOT, 'routes', name));
      const routes = collectRoutes(router);
      const seen = new Map();
      const dups = [];
      for (const r of routes) {
        seen.set(r, (seen.get(r) || 0) + 1);
        if (seen.get(r) === 2) dups.push(r);
      }
      assert.ok(routes.length > 0, `routes/${name} should register at least 1 route`);
      assert.deepEqual(dups, [], `Duplicate routes in routes/${name}: ${dups.join(', ')}`);
    }
  });

  it('keeps split admin.js aggregator thin with all 85 routes preserved', () => {
    const adminPath = path.join(BACKEND_ROOT, 'routes', 'admin.js');
    const lines = fs.readFileSync(adminPath, 'utf8').split(/\r?\n/).length;
    assert.ok(lines <= 60, `Expected thin admin.js aggregator (<=60L), got ${lines}L`);

    const router = require(adminPath);
    const routes = collectRoutes(router);
    assert.equal(routes.length, 85);
  });

  it('preserves all 20 authController exports and security helpers', () => {
    const authController = require(path.join(BACKEND_ROOT, 'controllers', 'authController'));
    const expected = [
      'forgotPassword', 'resetPassword', 'sendVerificationOTP', 'verifyEmailOTP',
      'sendRegistrationOTP', 'verifyRegistrationOTP', 'registerCustomer', 'loginCustomer',
      'sendCustomerLoginOTP', 'verifyCustomerLoginOTP', 'sendCustomerRegistrationOTP',
      'verifyCustomerRegistrationOTP', 'registerVendor', 'loginVendor', 'registerDelivery',
      'loginDelivery', 'registerAdmin', 'loginAdmin', 'loginWithPIN', 'validateToken',
    ];
    assert.deepEqual(Object.keys(authController), expected);

    const shared = require(path.join(BACKEND_ROOT, 'controllers', 'auth', 'shared'));
    assert.equal(shared.PLAY_STORE_REVIEWER_PHONE, '+919005754137');
    assert.match(shared.generateSecureOTP(), /^\d{6}$/);
    assert.equal(shared.safeEqual('123456', '123456'), true);
    assert.equal(shared.safeEqual('123456', '12345'), false);
    assert.equal(shared.safeEqual('123456', null), false);
    assert.equal(shared.getModelByRole('unknown'), null);
  });

  it('keeps zero hardcoded MongoDB URIs across backend source and scripts', () => {
    const files = walkJs(BACKEND_ROOT);
    const offenders = files.filter((f) => /mongodb(\+srv)?:\/\//.test(fs.readFileSync(f, 'utf8')));
    assert.deepEqual(offenders, [], `Hardcoded MongoDB URIs found in: ${offenders.join(', ')}`);
  });
});
