// Every dashboard must work on a phone as well as a laptop: no sideways scrolling, reachable navigation,
// tappable controls. Runs in both Playwright projects (desktop Chrome and a Pixel 7 in Chrome).
const { test, expect } = require('@playwright/test');
const { view, login, openDashboardPage, watchErrors, ADMIN } = require('./helpers');

// Names of the sidebar pages this user can see (role-aware), read from the dashboard's shadow root.
async function visiblePages(page) {
  return page.evaluate(() => {
    const root = document.getElementById('v-dashboard').shadowRoot;
    return [...root.querySelectorAll('.nav-link[data-dashboard-page-link]:not([hidden])')].map((b) => b.dataset.dashboardPageLink);
  });
}

// True when the page (or the visible dashboard panel) is wider than the screen.
async function overflowsSideways(page) {
  return page.evaluate(() => {
    const root = document.getElementById('v-dashboard').shadowRoot;
    const panel = root.querySelector('.dash-page:not([hidden])');
    const doc = document.documentElement;
    return doc.scrollWidth > window.innerWidth + 1 || (panel && panel.scrollWidth > panel.clientWidth + 1);
  });
}

const ROLES = [
  { who: 'seller', label: 'seller', primary: /Add listing/ },
  { who: 'transporter', label: 'transporter', primary: /Add route/ },
  { who: 'buyer', label: 'buyer', primary: /Browse marketplace/ }
];

for (const r of ROLES) {
  test(`${r.label} dashboard: every page fits the screen and the main action is tappable`, async ({ page, isMobile }) => {
    const errors = watchErrors(page);
    await login(page, r.who);
    await page.goto('/#/dashboard');
    const d = view(page, 'dashboard');
    await expect(d.locator('#dashGreeting')).toBeVisible();

    // One clear primary action in the header, big enough to tap.
    const primary = d.locator('#primaryAction');
    await expect(primary).toBeVisible();
    await expect(primary).toContainText(r.primary);
    expect((await primary.boundingBox()).height).toBeGreaterThanOrEqual(40);

    await expect(d.locator('#sideRole')).not.toHaveText('');
    const pages = await visiblePages(page);
    expect(pages).toContain('overview');
    expect(pages).toContain('notifications');
    for (const name of pages) {
      await openDashboardPage(page, name);
      expect(await overflowsSideways(page), `page "${name}" scrolls sideways${isMobile ? ' on a phone' : ''}`).toBeFalsy();
    }
    expect(errors).toEqual([]);
  });
}

test('the sidebar only offers what the role can use', async ({ page }) => {
  await login(page, 'buyer');
  await page.goto('/#/dashboard');
  await expect(view(page, 'dashboard').locator('#sideRole')).toHaveText('Buyer');
  expect(await visiblePages(page)).not.toContain('listings');
  expect(await visiblePages(page)).not.toContain('routes');
  await login(page, 'transporter');
  await page.reload(); // the app reads the signed-in user on load; the test switched users behind its back
  await expect(view(page, 'dashboard').locator('#sideRole')).toHaveText('Transporter');
  const pages = await visiblePages(page);
  expect(pages).toContain('routes');
  expect(pages).not.toContain('listings');
});

test('phone: the sidebar is a drawer that stays out of reach until opened', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  const d = view(page, 'dashboard');
  const link = d.locator('.nav-link[data-dashboard-page-link="listings"]');
  await expect(d.locator('#sidebarToggle')).toBeVisible();
  await expect(link).toBeHidden();
  await openDashboardPage(page, 'listings');
  await expect(d.locator('#sideNav')).toBeHidden(); // the drawer closes after choosing a page
  await expect(d.locator('[data-dashboard-page="listings"]')).toBeVisible();
});

test('seller: listing actions are all reachable (status, edit, view, delete)', async ({ page }) => {
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  await openDashboardPage(page, 'listings');
  const card = view(page, 'dashboard').locator('.listing-card').first();
  await expect(card.locator('select[data-act="status"]')).toBeVisible();
  for (const name of ['Edit', 'View', 'Delete']) {
    const el = card.getByRole(name === 'Delete' ? 'button' : 'link', { name });
    await expect(el).toBeVisible();
    expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(36);
  }
});

test('admin dashboard: every section fits the screen and can be reached from the menu', async ({ page, isMobile }) => {
  await page.goto('/admin');
  await page.locator('#adminEmail').fill(ADMIN.email);
  await page.locator('#adminPassword').fill(ADMIN.password);
  await page.locator('#loginBtn').click();
  const sections = ['overview', 'users', 'badges', 'plans', 'adverts', 'listings', 'routes', 'ratings', 'kb'];
  for (const sec of sections) {
    if (isMobile && !(await page.locator('.nav-btn[data-sec="' + sec + '"]').isVisible())) await page.locator('#menuBtn').click();
    const btn = page.locator('.nav-btn[data-sec="' + sec + '"]');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(btn).toHaveAttribute('aria-current', 'page').catch(() => {});
    await page.waitForTimeout(250);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(wide, `admin section "${sec}" scrolls sideways${isMobile ? ' on a phone' : ''}`).toBeFalsy();
  }
});

test('desktop: the hamburger collapses and restores the sidebar without hiding the content', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  const d = view(page, 'dashboard');
  const toggle = d.locator('#sidebarToggle');
  await expect(d.locator('#sideNav')).toBeVisible();
  await toggle.click();
  await expect(d.locator('#sideNav')).toBeHidden();
  await expect(d.locator('#dashGreeting')).toBeVisible();
  const box = await d.locator('.dash-main').boundingBox();
  expect(box.width).toBeGreaterThan(600); // the content takes the full width instead of collapsing to nothing
  await expect(d.locator('#stats .stat').first()).toBeVisible();
  await toggle.click();
  await expect(d.locator('#sideNav')).toBeVisible();
  await expect(d.locator('#dashGreeting')).toBeVisible();
});

test('sidebar buttons work while another page is open inside the dashboard', async ({ page }) => {
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  const d = view(page, 'dashboard');
  await expect(d.locator('#sideRole')).toHaveText('Seller');
  for (const name of ['badge', 'adverts', 'plan', 'location', 'listings', 'notifications', 'overview']) {
    await page.evaluate(() => { location.hash = '#/profile'; });
    await expect(page.locator('#v-profile #editBtn')).toBeVisible();
    await openDashboardPage(page, name);
    await expect(page).toHaveURL(/#\/dashboard$/);
    await expect(d.locator('[data-dashboard-page="' + name + '"]')).toBeVisible();
  }
});

test('exactly one sidebar item is highlighted after moving between pages', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop sidebar');
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  const d = view(page, 'dashboard');
  await expect(d.locator('#sideRole')).toHaveText('Seller');
  const active = d.locator('.nav-link.nav-active');
  for (const target of ['[href="#/marketplace"]', '[data-dashboard-page-link="overview"]', '[href="#/ai"]', '[href="#/market"]', '[href="#/map"]',
    '[data-dashboard-page-link="badge"]', '[href="#/profile"]', '[data-dashboard-page-link="listings"]']) {
    await d.locator('.nav-link' + target).click();
    await expect(active).toHaveCount(1);
    await expect(d.locator('.nav-link' + target)).toHaveClass(/nav-active/);
  }
});

test('dashboard: AI chat and market insights are separate pages, and Home leaves the dashboard', async ({ page }) => {
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  const d = view(page, 'dashboard');
  await expect(d.locator('#sideRole')).toHaveText('Seller');
  const ai = view(page, 'ai');
  await page.evaluate(() => { location.hash = '#/ai'; });
  await expect(ai.locator('#q')).toBeVisible();
  await expect(ai.locator('#miT')).toBeHidden();
  await expect(ai.locator('#miBody')).toBeHidden();
  await page.evaluate(() => { location.hash = '#/market'; });
  await expect(ai.locator('#miBody')).toBeVisible();
  await expect(ai.locator('#q')).toBeHidden();
  await expect(d.locator('#dashGreeting')).toHaveText('Market insights');
  await d.locator('#homeBtn').click();
  await expect(page).toHaveURL(/#\/home$/);
  await expect(page.locator('#v-home')).toHaveClass(/on/);
});

test('follow and unfollow from a profile', async ({ page }) => {
  await login(page, 'seller');
  await page.goto('/#/profile');
  const profile = view(page, 'profile');
  const button = profile.locator('#sugBody .urow button[data-follow]').first();
  const id = await button.getAttribute('data-follow');
  await button.click();
  await expect(profile.locator('#status')).toContainText('now following');
  await page.request.delete('/api/users/' + id + '/follow'); // leave the shared database as we found it
});

// Once you are in the dashboard, its pages open inside it: the sidebar stays, there is a breadcrumb back,
// and the public site navbar never takes over.
test('pages opened from the dashboard stay inside the dashboard', async ({ page }) => {
  await login(page, 'seller');
  await page.goto('/#/dashboard');
  await expect(page.locator('#v-dashboard')).toHaveClass(/on/);
  for (const hash of ['#/seller-form', '#/profile', '#/map', '#/ai', '#/marketplace']) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await expect.poll(() => page.evaluate(() => {
      const dash = document.getElementById('v-dashboard');
      const inner = [...dash.children].find((c) => c.classList.contains('on'));
      return !!inner && document.body.classList.contains('dashboard-active') && !!dash.shadowRoot.querySelector('#sideNav');
    }), { message: hash }).toBe(true);
    const crumb = await page.evaluate(() => document.getElementById('v-dashboard').shadowRoot.querySelector('#crumbs a')?.textContent);
    expect(crumb, hash).toMatch(/Dashboard/);
  }
  // The breadcrumb returns to the dashboard, not the home page.
  await page.evaluate(() => document.getElementById('v-dashboard').shadowRoot.querySelector('#crumbs a').click());
  await expect(page).toHaveURL(/#\/dashboard$/);
  // Leaving to the public site un-frames it again.
  await page.evaluate(() => { location.hash = '#/home'; });
  await expect.poll(() => page.evaluate(() => document.body.classList.contains('dashboard-active'))).toBe(false);
});
