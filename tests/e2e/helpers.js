const { expect } = require('@playwright/test');

const DEMO_PASSWORD = 'Mkulima@2026';
const USERS = {
  buyer: 'buyer@demo.mkulima.test',
  seller: 'seller@demo.mkulima.test',
  seller2: 'seller2@demo.mkulima.test',
  transporter: 'transporter@demo.mkulima.test'
};
const ADMIN = { email: 'admin@test.local', password: 'TestAdmin-Password-1' };

// A view is a shadow-DOM host: #v-home, #v-dashboard, #v-seller-form ...
function view(page, name) {
  return page.locator('#v-' + name);
}

// The dashboard is a sidebar layout: My listings, Notifications, Transport routes, Blue badge... are separate panels.
// Open one (expanding the sidebar first on small screens) and wait for it to show.
async function openDashboardPage(page, name) {
  const d = view(page, 'dashboard');
  const link = d.locator('.nav-link[data-dashboard-page-link="' + name + '"]');
  const toggle = d.locator('#sidebarToggle');
  // On phones the sidebar is an off-canvas drawer; it must be opened before its links can be tapped.
  await expect(toggle).toBeVisible();
  await expect(async () => {
    if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
    await link.click({ timeout: 2000 });
  }).toPass({ timeout: 15000 });
  await expect(d.locator('[data-dashboard-page="' + name + '"]')).toBeVisible();
}

// Open the phone menu. The page scripts attach the button's handler a moment after load, so retry until it opens.
async function openMobileMenu(page) {
  const btn = page.locator('#hb');
  await expect(async () => {
    if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
  }).toPass({ timeout: 15000 });
}

// Log in through the API; the session cookie is shared with the page.
async function login(page, who) {
  const res = await page.request.post('/api/login', { data: { email: USERS[who] || who, password: DEMO_PASSWORD } });
  expect(res.ok()).toBeTruthy();
}

// Fail the test on uncaught page errors and console errors.
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // Map tiles and third-party fonts can fail offline; they are not app errors.
    if (/tile\.openstreetmap|fonts\.g|net::ERR_INTERNET_DISCONNECTED|net::ERR_NAME_NOT_RESOLVED|Failed to load resource: the server responded with a status of 401/.test(t)) return;
    errors.push('console: ' + t);
  });
  return errors;
}

function unique(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

module.exports = { DEMO_PASSWORD, USERS, ADMIN, view, login, openDashboardPage, openMobileMenu, watchErrors, unique };
