/* Dashboard: stats, badge, adverts, notifications, listings, routes and quotes for the signed-in user.
   Loads fresh data whenever #/dashboard opens. Uses window.MK helpers (js/core.js). */
(function (root) {
  var MK = window.MK, esc = MK.esc, L = MK.L;
  function $(id) { return root.getElementById(id); }

  var SW = {
    addListing: 'Ongeza tangazo', myProfile: 'Wasifu wangu', logout: 'Toka',
    adsTitle: 'Matangazo na orodha zilizodhaminiwa',
    adsIntro: 'Timu yetu hukagua kila ombi na kuthibitisha maelezo na bei kabla halijaanza kuonekana.',
    createAdvert: 'Tengeneza tangazo', advTitle: 'Kichwa', advText: 'Maelezo (si lazima)',
    advLink: 'Kiungo (si lazima, kianze na https://)', sendRequest: 'Tuma ombi',
    sponsorTitle: 'Dhamini tangazo la bidhaa', sponsorHint: 'Orodha zilizodhaminiwa huonekana kwanza sokoni.',
    sponsorPick: 'Chagua moja ya orodha zako', myRequests: 'Maombi yangu',
    notifTitle: 'Arifa', markAll: 'Weka zote kuwa zimesomwa',
    myListings: 'Orodha zangu', addRoute: 'Ongeza njia', myRoutes: 'Njia zangu za usafiri',
    locTitle: 'Weka eneo langu', locText: 'Kuhifadhi mahali ulipo kunasaidia wanunuzi na wasafirishaji kukupata kwenye Ramani.',
    locBtn: 'Tumia eneo langu la sasa', openMap: 'Fungua Ramani',
    gWork: 'Kazi yako', gGrow: 'Kuza biashara', gAccount: 'Akaunti',
    nOverview: 'Muhtasari', nListings: 'Orodha zangu', nRoutes: 'Njia za usafiri', nNotifs: 'Arifa',
    nInsights: 'Taarifa za soko', nAsk: 'Uliza Mkulima AI', home: 'Mwanzo', nMap: 'Ramani', nBadge: 'Beji ya buluu', nAdverts: 'Matangazo na udhamini',
    nMarket: 'Sokoni', nPlan: 'Mpango na bei', nProfile: 'Wasifu wangu', nLocation: 'Weka eneo langu',
    'a:overview': 'Muhtasari', 'p:linkPh': 'https://'
  };
  var T = MK.i18n(root, SW, function () { renderAll(); });

  var S = { token: 0, plan: null, planPick: '', stats: null, badge: null, adverts: null, notifs: null, listings: null, routes: null, quotes: null, err: {}, badgeOpen: false, page: 'overview' };

  function say(text, isError) { var s = $('dashStatus'); s.textContent = text || ''; s.className = 'dash-status' + (text ? (isError ? ' err' : '') : ''); }
  function setPage(name) {
    if (!root.querySelector('[data-dashboard-page="' + name + '"]')) name = 'overview';
    var found = false;
    root.querySelectorAll('[data-dashboard-page]').forEach(function (page) {
      var active = page.dataset.dashboardPage === name;
      page.hidden = !active;
      page.classList.toggle('is-active', active);
      if (active) found = true;
    });
    if (!found) name = 'overview';
    root.querySelectorAll('.nav-link').forEach(function (link) { // also clears Marketplace, Map, My profile...
      var active = link.dataset.dashboardPageLink === name;
      link.classList.toggle('nav-active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    S.page = name;
  }
  function errText(e) { return (e && e.message) || L('Something went wrong.', 'Kuna hitilafu.'); }
  function active() { return (location.hash || '').indexOf('#/dashboard') === 0; }
  function svg(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    up: '<path d="M7 10v11H3V10zM7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7"/>',
    down: '<path d="M17 14V3h4v11zM17 14l-4 8a3 3 0 0 1-3-3v-4H4a2 2 0 0 1-2-2.3l1.4-8A2 2 0 0 1 5.4 3H17"/>',
    img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3.3 7 12 12l8.7-5M12 22V12"/>',
    sold: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.7 7L3 21l2-5.3A8 8 0 1 1 21 12z"/>',
    weight: '<path d="M6 8h12l2 12H4zM9 8a3 3 0 1 1 6 0"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a1.9 1.9 0 0 0 3.4 0"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2.2 2.2L15 10"/>',
    alert: '<path d="M12 3 2 20h20zM12 10v5M12 18h.01"/>',
    check: '<path d="M5 12.5 10 17.5 19 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  function pill(txt, cls) { return '<span class="pill ' + (cls || '') + '">' + txt + '</span>'; }
  function n(x) { return MK.num(Number(x || 0)); }

  var ROLE = { mkulima: ['Mkulima', 'Mkulima'], seller: ['Seller', 'Muuzaji'], buyer: ['Buyer', 'Mnunuzi'], transporter: ['Transporter', 'Msafirishaji'], agribusiness: ['Agribusiness', 'Kilimo cha biashara'] };
  var PLAN = { free: ['Free', 'Bure'], biashara: ['Biashara', 'Biashara'], agribusiness: ['Agribusiness', 'Agribusiness'] };
  function roleOf() { return (S.stats && S.stats.role) || (MK.me && MK.me.role) || ''; }
  function planKey() { return String((S.stats && S.stats.plan) || (MK.me && MK.me.plan) || 'free').toLowerCase(); }
  function planName() { var p = PLAN[planKey()]; return p ? L(p[0], p[1]) : planKey(); }
  function limitOf() { return Number((S.stats && S.stats.imageLimit) || (MK.me && MK.me.imageLimit) || 0); }
  function isSeller() { var r = roleOf(); return r === 'seller' || r === 'mkulima' || r === 'agribusiness' || !!(S.listings && S.listings.length); }
  function isTransporter() { return roleOf() === 'transporter' || !!(S.routes && S.routes.length); }
  function isBuyer() { return roleOf() === 'buyer'; }
  function isAgribusiness() { return roleOf() === 'agribusiness'; }
  function loadErr(key, retry) { return '<p class="err-msg">' + esc(L('Could not load this section: ', 'Imeshindwa kupakia sehemu hii: ') + errText(S.err[key])) + '</p>'; }

  /* ---------------- header ---------------- */
  function renderHead() {
    var me = MK.me; if (!me) return;
    var first = String(me.fullName || '').trim().split(/\s+/)[0] || '';
    $('dashGreeting').textContent = L('Hello', 'Habari') + (first ? ', ' + first : '');
    var r = ROLE[roleOf()], bs = S.badge && S.badge.status;
    var verified = bs ? (bs === 'active' || bs === 'expiring') : !!(me.badge && me.badge.active);
    $('headPills').innerHTML =
      (r ? pill(esc(L(r[0], r[1]))) : '') +
      pill(esc(L('Plan: ', 'Mpango: ') + planName()), 'line') +
      (verified ? pill(MK.verified() + esc(L('Verified', 'Amethibitishwa')), 'line') : '');
    var initials = String(me.fullName || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
    $('sideAvatar').textContent = initials || '?';
    $('sideName').textContent = me.fullName || '';
    $('sideRole').textContent = r ? L(r[0], r[1]) : '';
    applyNav();
    var up = $('upgradeBtn'), waiting = S.plan && S.plan.request && S.plan.request.status === 'pending';
    up.hidden = !roleOf() || roleOf() === 'buyer' || planKey() === 'agribusiness';
    up.textContent = waiting ? L('Application pending', 'Ombi linasubiri') : L('Upgrade your plan', 'Pandisha mpango wako');
    var pa = $('primaryAction'), role = roleOf();
    if (role === 'transporter') { pa.hidden = false; pa.setAttribute('href', '#/transporter-form'); $('primaryLabel').textContent = L('Add route', 'Ongeza njia'); }
    else if (role === 'seller' || role === 'mkulima' || role === 'agribusiness') { pa.hidden = false; pa.setAttribute('href', '#/seller-form'); $('primaryLabel').textContent = role === 'agribusiness' ? L('Add bulk listing', 'Ongeza orodha ya jumla') : role === 'mkulima' ? L('Add harvest listing', 'Ongeza tangazo la mavuno') : L('Add listing', 'Ongeza tangazo'); }
    else if (role === 'buyer') { pa.hidden = false; pa.setAttribute('href', '#/marketplace'); $('primaryLabel').textContent = L('Browse marketplace', 'Tembelea sokoni'); }
    else pa.hidden = true;
  }

  /* ---------------- navigation: only show what the role can use ---------------- */
  function applyNav() {
    var role = roleOf();
    var gl = $('gGrowLabel'); if (gl) gl.textContent = role === 'buyer' ? L('Explore', 'Gundua') : L('Grow your reach', 'Kuza biashara');
    root.querySelectorAll('[data-for]').forEach(function (el) {
      var f = el.dataset.for, show = true;
      if (f === 'seller') show = isSeller();
      else if (f === 'transporter') show = isTransporter();
      else if (f === 'verifiable') show = role !== 'buyer';
      else if (f === 'notbuyer') show = role !== 'buyer';
      el.hidden = !show;
    });
  }
  function updateNavMeta() {
    var c = (S.notifs || []).filter(function (i) { return !i.read; }).length, el = $('navUnread');
    el.hidden = !c; el.textContent = c > 99 ? '99+' : String(c);
    el.setAttribute('aria-label', L(c + ' unread', c + ' hazijasomwa'));
  }

  /* ---------------- stats (KPI cards) ---------------- */
  function stat(label, val, icon, sub, tone) {
    return '<div class="stat"><span class="stat-ic" aria-hidden="true">' + svg(IC[icon]) + '</span><div class="stat-body"><span class="l">' + esc(label) + '</span><strong>' + val + '</strong>' +
      (sub ? '<span class="stat-sub' + (tone ? ' ' + tone : '') + '">' + sub + '</span>' : '') + '</div></div>';
  }
  function renderStats() {
    var el = $('stats');
    if (S.err.stats) { el.innerHTML = loadErr('stats'); return; }
    var s = S.stats; if (!s) return;
    if (roleOf() === 'buyer') { el.innerHTML = ''; return; }
    var h = '';
    if (isSeller()) {
      var sl = s.seller, low = Number(sl.listings.almostOut || 0), paused = Number(sl.listings.paused || 0);
      h += stat(L('Active listings', 'Orodha hai'), n(sl.listings.available + sl.listings.almostOut), 'box',
          low ? esc(L(low + ' almost out', low + ' zinakaribia kuisha')) : paused ? esc(L(paused + ' paused', paused + ' zimesimamishwa')) : esc(L('All in stock', 'Zote zipo')), low ? 'warn' : '') +
        stat(L('Views, last 7 days', 'Waliotazama, siku 7'), n(sl.views.last7), 'eye', esc(L(n(sl.views.total) + ' in total', n(sl.views.total) + ' jumla'))) +
        stat(L('Sold out', 'Zilizouzwa'), n(sl.listings.sold), 'sold', esc(L('Removed from the market', 'Zimeondolewa sokoni'))) +
        stat(L('Reactions', 'Maoni'), n(sl.likes + sl.dislikes), 'up', esc(L(n(sl.likes) + ' up, ' + n(sl.dislikes) + ' down', n(sl.likes) + ' juu, ' + n(sl.dislikes) + ' chini')));
    }
    if (isTransporter()) {
      var t = s.transporter, pend = Number(t.quotes.pending || 0);
      h += stat(L('Routes', 'Njia'), n(t.routes), 'truck', esc(L(n(t.capacityKg) + ' kg capacity', 'Uwezo wa kg ' + n(t.capacityKg)))) +
        stat(L('Quote requests', 'Maombi ya bei'), n(pend), 'chat', pend ? esc(L('Waiting for your reply', 'Yanasubiri jibu lako')) : esc(L('Nothing waiting', 'Hakuna yanayosubiri')), pend ? 'warn' : '') +
        stat(L('Quotes accepted', 'Bei zilizokubaliwa'), n(t.quotes.accepted), 'check', '');
    }
    h += stat(L('Followers', 'Wafuasi'), n(s.followers), 'users', '');
    var rc = s.rating && s.rating.count;
    h += stat(L('Rating', 'Ukadiriaji'), rc ? '<span class="rate">' + MK.stars(s.rating.avg, rc) + '</span>' : '&ndash;', 'star', rc ? '' : esc(L('No ratings yet', 'Bado hakuna ukadiriaji')));
    el.innerHTML = h;
  }

  /* ---------------- chart ---------------- */
  function renderChart() {
    var c = $('chartCard');
    if (S.err.stats) { c.hidden = false; c.innerHTML = loadErr('stats'); return; }
    var s = S.stats; if (!s) return;
    var seller = roleOf() === 'seller' || (roleOf() !== 'transporter' && isSeller());
    var trans = !seller && isTransporter();
    if (!seller && !trans) { c.hidden = true; return; }
    c.hidden = false;
    var series = seller ? s.seller.views.series : s.transporter.quotes.series;
    var title = seller ? L('Market insights, last 14 days', 'Taarifa za soko, siku 14 zilizopita') : L('Quote requests, last 14 days', 'Maombi ya bei, siku 14 zilizopita');
    var unit = seller ? L('insights', 'taarifa') : L('requests', 'maombi');
    var total = series.reduce(function (a, p) { return a + Number(p.count || 0); }, 0);
    var max = Math.max.apply(null, series.map(function (p) { return Number(p.count || 0); }).concat([1]));
    var bars = series.map(function (p) {
      var v = Number(p.count || 0);
      return '<div class="bar' + (v ? '' : ' z') + '" title="' + esc(MK.fmtDate(p.date) + ': ' + v) + '"><i style="height:' + (v ? Math.max(4, Math.round(v / max * 100)) : 0) + '%"></i></div>';
    }).join('');
    var rows = series.map(function (p) { return '<tr><td>' + esc(MK.fmtDate(p.date)) + '</td><td>' + Number(p.count || 0) + '</td></tr>'; }).join('');
    c.innerHTML = '<h2>' + esc(title) + '</h2><p class="sub">' + esc(L('Total: ', 'Jumla: ') + total + ' ' + unit) + '</p>' +
      '<div class="bars" role="img" aria-label="' + esc(title + '. ' + L('Total: ', 'Jumla: ') + total + ' ' + unit) + '">' + bars + '</div>' +
      '<div class="axis" aria-hidden="true"><span>' + esc(MK.fmtDate(series[0].date)) + '</span><span>' + esc(MK.fmtDate(series[series.length - 1].date)) + '</span></div>' +
      (total ? '' : '<p class="chart-empty">' + esc(seller ? L('No market insights yet. Data appears when buyers open your listings.', 'Bado hakuna taarifa za soko. Taarifa huonekana wanunuzi wakifungua orodha zako.') : L('No quote requests yet. They appear here when someone asks for a quote on your routes.', 'Bado hakuna maombi ya bei. Yataonekana hapa mtu akiomba bei kwenye njia zako.')) + '</p>') +
      '<table class="sr-only"><caption>' + esc(title) + '</caption><thead><tr><th>' + esc(L('Date', 'Tarehe')) + '</th><th>' + esc(unit) + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
    if (seller) c.innerHTML += topListings();
  }
  function topListings() {
    var top = (S.stats.seller.top || []);
    var h = '<h3 class="sub-h">' + esc(L('Top listings', 'Orodha bora')) + '</h3>';
    if (!top.length) return h + '<p class="empty">' + esc(L('You have no listings yet.', 'Bado huna orodha.')) + '</p>';
    return h + '<div class="rows">' + top.map(function (t) {
      return '<div class="row-item"><div><a class="t" href="#/listing/' + Number(t.id) + '">' + esc(t.title) + '</a><div>' + MK.statusPill(t.status) + '</div></div>' +
        '<div class="mini"><span class="ic" aria-label="' + esc(L('Market insights', 'Taarifa za soko')) + '">' + svg(IC.eye) + n(t.views) + '</span><span class="ic" aria-label="' + esc(L('Thumbs up', 'Vidole gumba juu')) + '">' + svg(IC.up) + n(t.likes) + '</span><span class="ic" aria-label="' + esc(L('Thumbs down', 'Vidole gumba chini')) + '">' + svg(IC.down) + n(t.dislikes) + '</span></div></div>';
    }).join('') + '</div>';
  }

  /* ---------------- blue badge ---------------- */
  function renderBadge() {
    var c = $('badgeCard');
    if (S.err.badge) { c.innerHTML = loadErr('badge'); return; }
    var b = S.badge; if (!b) return;
    var st = b.status, price = L('KSh 2,000 every 6 months', 'KSh 2,000 kila miezi 6');
    var msg = '', btn = '';
    if (st === 'none') { msg = esc(L('Show buyers you are a trusted, verified seller or transporter.', 'Waonyeshe wanunuzi kuwa wewe ni muuzaji au msafirishaji unayeaminika.')); btn = L('Get blue badge', 'Pata beji ya buluu'); }
    else if (st === 'pending') msg = '<b>' + esc(L('Request received, our team will contact you to arrange the visit.', 'Ombi limepokelewa, timu yetu itakupigia kupanga ziara.')) + '</b>';
    else if (st === 'active' || st === 'expiring') {
      msg = '<b>' + esc(L('Valid until ', 'Inatumika hadi ') + MK.fmtDate(b.until)) + '</b> ' + esc('(' + L(b.daysLeft + ' days left', 'siku ' + b.daysLeft + ' zimebaki') + ')');
      if (st === 'expiring') { msg += '<br>' + esc(L('It ends soon. Renew to keep your badge.', 'Inaisha hivi karibuni. Fanya upya ili uendelee kuwa nayo.')); btn = L('Renew blue badge', 'Fanya upya beji ya buluu'); }
    } else if (st === 'expired') { msg = '<b>' + esc(L('Your badge ended on ', 'Beji yako iliisha tarehe ') + MK.fmtDate(b.until)) + '</b>'; btn = L('Renew blue badge', 'Fanya upya beji ya buluu'); }
    else if (st === 'rejected') {
      msg = '<b>' + esc(L('Your last request was not approved.', 'Ombi lako la mwisho halikuidhinishwa.')) + '</b>' + (b.request && b.request.note ? '<br>' + esc(L('Reason: ', 'Sababu: ') + b.request.note) : '');
      btn = L('Try again', 'Jaribu tena');
    }
    c.innerHTML = '<h2>' + esc(L('Blue badge', 'Beji ya buluu')) + '</h2>' +
      '<div class="badge-box" style="margin-top:14px"><div class="badge-ico">' + MK.verified() + '</div><div class="badge-body">' +
      '<p><b>' + esc(price) + '</b></p><p>' + msg + '</p>' +
      '<p class="fine">' + esc(L('Our team visits you in person and confirms payment. Paying alone does not grant the badge.', 'Timu yetu inakutembelea ana kwa ana na kuthibitisha malipo. Kulipa pekee hakutoi beji.')) + '</p>' +
      (btn && b.canRequest ? '<button class="btn primary" type="button" data-act="badge-open" aria-expanded="' + S.badgeOpen + '">' + esc(btn) + '</button>' : '') +
      '</div></div>' +
      (b.canRequest ? '<form class="form-in" id="badgeForm" ' + (S.badgeOpen ? '' : 'hidden') + '><label><span>' + esc(L('M-Pesa payment reference (optional)', 'Namba ya malipo ya M-Pesa (si lazima)')) + '</span><input name="paymentRef" maxlength="40" autocomplete="off"></label>' +
        '<div class="lc-actions"><button class="btn primary" type="submit">' + esc(L('Send request', 'Tuma ombi')) + '</button><button class="btn outline" type="button" data-act="badge-close">' + esc(L('Cancel', 'Ghairi')) + '</button></div></form>' : '');
  }

  /* ---------------- adverts ---------------- */
  var AD_ST = { pending: ['Pending review', 'Inasubiri ukaguzi'], active: ['Active', 'Linaonekana'], rejected: ['Rejected', 'Limekataliwa'], ended: ['Ended', 'Limeisha'] };
  function renderAdverts() {
    var sel = $('sponsorSelect'), btn = $('sponsorBtn');
    var ls = (S.listings || []).filter(function (l) { return l.status === 'available' || l.status === 'almost_out'; });
    var prev = sel.value;
    sel.innerHTML = ls.length ? ls.map(function (l) { return '<option value="' + Number(l.id) + '">' + esc(l.title) + '</option>'; }).join('') : '<option value="">' + esc(L('No available listings', 'Hakuna orodha zinazopatikana')) + '</option>';
    if (prev) sel.value = prev;
    sel.disabled = btn.disabled = !ls.length;
    var el = $('advertList');
    if (S.err.adverts) { el.innerHTML = loadErr('adverts'); return; }
    var a = S.adverts; if (!a) return;
    if (!a.length) { el.innerHTML = '<p class="empty">' + esc(L('No requests yet.', 'Bado hakuna maombi.')) + '</p>'; return; }
    el.innerHTML = '<div class="rows">' + a.map(function (x) {
      var st = AD_ST[x.status] || [x.status, x.status];
      var kind = x.kind === 'sponsored' ? L('Sponsored listing', 'Orodha iliyodhaminiwa') + (x.listing_title ? ': ' + x.listing_title : '') : L('Advert', 'Tangazo');
      var dates = x.starts_at ? MK.fmtDate(x.starts_at) + (x.ends_at ? ' - ' + MK.fmtDate(x.ends_at) : '') : L('Requested ', 'Imeombwa ') + MK.fmtDate(x.created_at);
      return '<div class="row-item" data-id="' + Number(x.id) + '"><div><span class="t">' + esc(x.title) + '</span><div class="m">' + esc(kind) + '</div><div class="m">' + esc(dates) + '</div>' +
        (x.admin_note ? '<div class="m">' + esc(L('Note from our team: ', 'Ujumbe kutoka kwa timu yetu: ') + x.admin_note) + '</div>' : '') + '</div>' +
        '<div class="mini"><span class="sp sp-' + esc(x.status) + '">' + esc(L(st[0], st[1])) + '</span>' +
        '<span>' + esc(L('Impressions ', 'Mionekano ') + n(x.impressions)) + '</span><span>' + esc(L('Clicks ', 'Mibofyo ') + n(x.clicks)) + '</span>' +
        (x.status !== 'active' ? '<button class="btn small danger" type="button" data-act="del-advert">' + esc(L('Delete', 'Futa')) + '</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }

  /* ---------------- notifications ---------------- */
  function renderNotifs() { renderNotifList(); updateNavMeta(); renderRoleActions(); }
  function renderNotifList() {
    var el = $('notifList');
    if (S.err.notifs) { el.innerHTML = loadErr('notifs'); return; }
    var items = S.notifs; if (!items) return;
    $('markAll').hidden = !items.some(function (i) { return !i.read; });
    if (!items.length) { el.innerHTML = '<p class="empty">' + esc(L('Nothing yet. You will see market insights, thumbs, new followers, ratings, quote requests and updates on your badge and adverts here.', 'Bado hakuna kitu. Utaona hapa taarifa za soko, vidole gumba, wafuasi wapya, ukadiriaji, maombi ya bei na taarifa za beji na matangazo yako.')) + '</p>'; return; }
    el.innerHTML = '<ul class="nlist">' + items.map(function (i) {
      return '<li><button class="nitem' + (i.read ? '' : ' unread') + '" type="button" data-act="notif" data-id="' + Number(i.id) + '" data-link="' + esc(i.link || '') + '"><span class="ni">' + MK.notifIcon(i.type) + '</span>' +
        '<span style="flex:1;min-width:0"><span class="nt">' + esc(MK.notifText(i)) + '</span><span class="nw">' + esc(MK.ago(i.createdAt)) + (i.read ? '' : ' · ' + esc(L('New', 'Mpya'))) + '</span></span>' + (i.read ? '' : '<span class="dot" aria-hidden="true"></span>') + '</button></li>';
    }).join('') + '</ul>';
  }

  /* ---------------- listings ---------------- */
  var STATUS_OPTS = [['available', 'Available', 'Inapatikana'], ['almost_out', 'Almost out', 'Karibu kuisha'], ['paused', 'Paused', 'Imesimamishwa'], ['sold', 'Sold out', 'Imeuzwa']];
  function renderListings() {
    var card = $('listingsCard'), el = $('listingGrid');
    if (S.err.listings) { card.hidden = false; el.innerHTML = loadErr('listings'); return; }
    var rows = S.listings; if (!rows) return;
    card.hidden = !(roleOf() === 'seller' || roleOf() === 'mkulima' || roleOf() === 'agribusiness' || rows.length);
    var limit = limitOf();
    el.innerHTML = rows.length ? rows.map(function (l) {
      var thumb = l.image_id ? '<img src="/api/listing-images/' + Number(l.image_id) + '" alt="" loading="lazy">' : svg(IC.img);
      return '<article class="listing-card" data-id="' + Number(l.id) + '"><div class="lc-top"><div class="thumb-img">' + thumb + '</div><div class="lc-info">' +
        '<h3>' + esc(l.title) + '</h3><div class="price">' + esc(MK.money(l.price_per_kg)) + ' <small>/ ' + esc(l.unit || 'kg') + '</small></div>' +
        '<div class="fine">' + esc(n(l.quantity_kg) + ' kg') + '</div></div></div>' +
        '<div class="lc-line">' + MK.statusPill(l.status) + (l.sponsored ? '<span class="tag">' + esc(L('Sponsored', 'Imedhaminiwa')) + '</span>' : '') +
        '<span class="mini"><span class="ic" aria-label="' + esc(L('Market insights', 'Taarifa za soko')) + '">' + svg(IC.eye) + n(l.views) + '</span><span class="ic" aria-label="' + esc(L('Thumbs up', 'Vidole gumba juu')) + '">' + svg(IC.up) + n(l.likes) + '</span><span class="ic" aria-label="' + esc(L('Thumbs down', 'Vidole gumba chini')) + '">' + svg(IC.down) + n(l.dislikes) + '</span>' +
        '<span class="ic" aria-label="' + esc(L('Photos', 'Picha')) + '">' + svg(IC.cam) + n(l.image_count) + (limit ? ' / ' + limit : '') + ' ' + esc(L('photos', 'picha')) + '</span></span></div>' +
        '<div class="lc-actions"><label class="sr-only" for="st' + Number(l.id) + '">' + esc(L('Status', 'Hali')) + '</label><select id="st' + Number(l.id) + '" data-act="status">' +
        STATUS_OPTS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === l.status ? ' selected' : '') + '>' + esc(L(o[1], o[2])) + '</option>'; }).join('') + '</select>' +
        '<a class="btn small outline" href="#/seller-form/' + Number(l.id) + '">' + esc(L('Edit', 'Hariri')) + '</a>' +
        '<a class="btn small outline" href="#/listing/' + Number(l.id) + '">' + esc(L('View', 'Tazama')) + '</a>' +
        '<button class="btn small danger" type="button" data-act="del-listing">' + esc(L('Delete', 'Futa')) + '</button></div>' +
        '<div class="slot"></div></article>';
    }).join('') : '<p class="empty">' + esc(L('You have no listings yet. Add your first one so buyers can find you.', 'Bado huna orodha. Ongeza ya kwanza ili wanunuzi wakupate.')) + '</p>';
  }

  /* ---------------- routes and quotes ---------------- */
  function renderRoutes() {
    var card = $('routesCard'), el = $('routeGrid'), q = S.quotes;
    var showRoutes = roleOf() === 'transporter' || !!(S.routes && S.routes.length);
    var hasQ = q && (q.received.length || q.sent.length);
    card.hidden = !(showRoutes || hasQ);
    $('routesHead').hidden = el.hidden = !showRoutes;
    if (S.err.routes) { el.hidden = false; el.innerHTML = loadErr('routes'); }
    else if (S.routes) {
      el.innerHTML = S.routes.length ? S.routes.map(function (r) {
        return '<article class="listing-card" data-id="' + Number(r.id) + '"><div class="lc-info"><h3>' + esc(r.route_name) + '</h3>' +
          '<div class="fine">' + esc(r.origin) + ' → ' + esc(r.destination) + '</div></div>' +
          '<div class="lc-line"><span class="fine">' + esc((r.vehicle || '-') + ' · ' + L('Capacity ', 'Uwezo ') + n(r.capacity_kg) + ' kg') + '</span></div>' +
          '<div class="price">' + esc(MK.money(r.rate)) + ' <small>/ km</small></div>' +
          '<div class="lc-actions"><a class="btn small outline" href="#/transporter-form/' + Number(r.id) + '">' + esc(L('Edit', 'Hariri')) + '</a>' +
          '<button class="btn small danger" type="button" data-act="del-route">' + esc(L('Delete', 'Futa')) + '</button></div></article>';
      }).join('') : '<p class="empty">' + esc(L('You have no routes yet. Add the routes you drive so sellers can ask for quotes.', 'Bado huna njia. Ongeza njia unazoendesha ili wauzaji waombe bei.')) + '</p>';
    }
    var qe = $('quotes');
    if (S.err.quotes) { qe.innerHTML = loadErr('quotes'); return; }
    if (!q) return;
    var h = '';
    if (showRoutes || q.received.length) {
      h += '<h3 class="sub-h">' + esc(L('Quote requests', 'Maombi ya bei')) + '</h3>' + (q.received.length ? q.received.map(function (x) {
        return '<div class="q-item" data-id="' + Number(x.id) + '"><p><b>' + esc(x.requester_name) + '</b>' + (x.requester_phone ? ' · <a href="tel:' + esc(String(x.requester_phone).replace(/[^\d+]/g, '')) + '">' + esc(x.requester_phone) + '</a>' : '') + ' <span class="sp sp-' + esc(x.status) + '">' + esc(qStatus(x.status)) + '</span></p>' +
          '<p class="fine">' + esc(n(x.load_kg) + ' kg · ' + (x.pickup || '-') + ' → ' + (x.destination || '-') + (x.route_name ? ' · ' + x.route_name : '')) + '</p>' +
          (x.message ? '<p>' + esc(x.message) + '</p>' : '') +
          (x.status === 'pending' ? '<div class="lc-actions"><button class="btn small primary" type="button" data-act="quote-accept">' + esc(L('Accept', 'Kubali')) + '</button><button class="btn small outline" type="button" data-act="quote-decline">' + esc(L('Decline', 'Kataa')) + '</button></div>' : '') + '</div>';
      }).join('') : '<p class="empty">' + esc(L('No quote requests yet.', 'Bado hakuna maombi ya bei.')) + '</p>');
    }
    if (q.sent.length || showRoutes) {
      h += '<h3 class="sub-h">' + esc(L('Requests I sent', 'Maombi niliyotuma')) + '</h3>' + (q.sent.length ? q.sent.map(function (x) {
        return '<div class="q-item"><p><b>' + esc(x.transporter_name) + '</b>' + (x.route_name ? ' · ' + esc(x.route_name) : '') + ' <span class="sp sp-' + esc(x.status) + '">' + esc(qStatus(x.status)) + '</span></p>' +
          '<p class="fine">' + esc(n(x.load_kg) + ' kg · ' + (x.pickup || '-') + ' → ' + (x.destination || '-')) + '</p>' +
          (x.status === 'accepted' && x.transporter_phone ? '<p>' + esc(L('Call the transporter: ', 'Mpigie msafirishaji: ')) + '<a href="tel:' + esc(String(x.transporter_phone).replace(/[^\d+]/g, '')) + '"><b>' + esc(x.transporter_phone) + '</b></a></p>' : '') + '</div>';
      }).join('') : '<p class="empty">' + esc(L('You have not asked for any quotes.', 'Hujaomba bei yoyote.')) + '</p>');
    }
    qe.innerHTML = h;
  }
  function qStatus(s) { return s === 'accepted' ? L('Accepted', 'Imekubaliwa') : s === 'declined' ? L('Declined', 'Imekataliwa') : L('Pending', 'Inasubiri'); }

  /* ---------------- plan ---------------- */
  var PLAN_PERKS = {
    free: [['Up to 5 active listings', 'Hadi matangazo 5 hai'], ['Ask Mkulima AI and Auto-write', 'Uliza Mkulima AI na uandishi wa kiotomatiki'], ['Basic profile', 'Wasifu wa msingi']],
    biashara: [['Up to 25 active listings', 'Hadi matangazo 25 hai'], ['Market insights and enquiry stats', 'Taarifa za soko na takwimu za maulizo']],
    agribusiness: [['Unlimited listings', 'Matangazo bila kikomo'], ['Dedicated customer service', 'Huduma maalum kwa wateja']]
  };
  function field(name, label, value, attrs) {
    return '<label><span>' + esc(label) + '</span><input name="' + name + '" value="' + esc(value || '') + '" ' + attrs + '></label>';
  }
  function applicationForm(d, pick) {
    var cancel = '<button class="btn outline" type="button" data-act="plan-close">' + esc(L('Cancel', 'Ghairi')) + '</button>';
    var price = d.plans.filter(function (p) { return p.key === pick; })[0].price;
    if (!price) return '<form class="form-in" id="planForm"><h3>' + esc(L('Switch to Free', 'Rudi kwa Bure')) + '</h3><input type="hidden" name="plan" value="free">' +
      '<div class="lc-actions"><button class="btn primary" type="submit">' + esc(L('Send request', 'Tuma ombi')) + '</button>' + cancel + '</div></form>';
    var me = MK.me || {};
    var options = d.plans.filter(function (p) { return p.price && p.key !== d.current; }).map(function (p) {
      var name = PLAN[p.key] ? L(PLAN[p.key][0], PLAN[p.key][1]) : p.label;
      return '<option value="' + p.key + '"' + (p.key === pick ? ' selected' : '') + '>' + esc(name + ' - KSh ' + n(p.price) + L(' / month', ' / mwezi')) + '</option>';
    }).join('');
    return '<form class="form-in" id="planForm"><h3>' + esc(L('Plan application form', 'Fomu ya maombi ya mpango')) + '</h3>' +
      '<label><span>' + esc(L('Plan', 'Mpango')) + '</span><select name="plan">' + options + '</select></label>' +
      field('contactName', L('Your full name', 'Jina lako kamili'), me.fullName, 'required maxlength="80" autocomplete="name"') +
      field('phone', L('Phone number (we will call you)', 'Namba ya simu (tutakupigia)'), me.phone, 'required maxlength="20" type="tel" autocomplete="tel"') +
      field('businessName', L('Business, farm or co-operative name', 'Jina la biashara, shamba au chama'), '', 'required maxlength="100" autocomplete="organization"') +
      field('location', L('Town or county', 'Mji au kaunti'), me.location, 'required maxlength="80"') +
      '<label><span>' + esc(L('What do you sell or transport, and how much each month? (optional)', 'Unauza au kusafirisha nini, na kiasi gani kila mwezi? (si lazima)')) + '</span><textarea name="details" rows="3" maxlength="500"></textarea></label>' +
      field('paymentRef', L('M-Pesa payment reference (optional)', 'Namba ya malipo ya M-Pesa (si lazima)'), '', 'maxlength="40" autocomplete="off"') +
      '<div class="lc-actions"><button class="btn primary" type="submit">' + esc(L('Submit application', 'Tuma maombi')) + '</button>' + cancel + '</div></form>';
  }
  function renderPlan() {
    var c = $('planCard');
    if (S.err.plan) { c.innerHTML = loadErr('plan'); return; }
    var d = S.plan; if (!d) return;
    var req = d.request, pending = req && req.status === 'pending';
    function nameOf(k) { var p = PLAN[k]; return p ? L(p[0], p[1]) : k; }
    var note = '';
    if (pending) note = '<div class="plan-note"><p><b>' + esc(L('Your request for ' + nameOf(req.plan) + ' is being reviewed.', 'Ombi lako la ' + nameOf(req.plan) + ' linakaguliwa.')) + '</b> ' + esc(L('Our team will contact you to confirm payment.', 'Timu yetu itawasiliana nawe kuthibitisha malipo.')) + '</p><button class="btn small outline" type="button" data-act="plan-cancel">' + esc(L('Cancel request', 'Ghairi ombi')) + '</button></div>';
    else if (req && req.status === 'rejected' && req.plan !== d.current) note = '<div class="plan-note"><p><b>' + esc(L('Your request for ' + nameOf(req.plan) + ' was not approved.', 'Ombi lako la ' + nameOf(req.plan) + ' halikuidhinishwa.')) + '</b>' + (req.note ? ' ' + esc(L('Reason: ', 'Sababu: ') + req.note) : '') + '</p></div>';
    var cards = d.plans.map(function (p) {
      var mine = p.key === d.current;
      var perks = [L(p.images + ' photos per listing', 'Picha ' + p.images + ' kwa kila tangazo')].concat((PLAN_PERKS[p.key] || []).map(function (x) { return L(x[0], x[1]); }));
      return '<article class="plan-opt' + (mine ? ' current' : '') + '" data-plan="' + p.key + '"><h3>' + esc(nameOf(p.key)) + '</h3>' +
        '<p class="plan-price">' + esc('KSh ' + n(p.price)) + ' <small>' + esc(L('/ month', '/ mwezi')) + '</small></p>' +
        '<ul>' + perks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        (mine ? '<span class="pill line">' + esc(L('Your current plan', 'Mpango wako wa sasa')) + '</span>'
          : pending ? (req.plan === p.key ? '<span class="pill line">' + esc(L('Requested', 'Umeombwa')) + '</span>' : '')
          : '<button class="btn ' + (p.price ? 'primary' : 'outline') + '" type="button" data-act="plan-pick" data-plan="' + p.key + '">' + esc(p.price ? L('Apply for ' + nameOf(p.key), 'Omba ' + nameOf(p.key)) : L('Switch to Free', 'Rudi kwa Bure')) + '</button>') +
        '</article>';
    }).join('');
    var pick = !pending && S.planPick && S.planPick !== d.current ? S.planPick : '';
    var form = pick ? applicationForm(d, pick) : '';
    var typed = {}, old = $('planForm');
    if (old && form) old.querySelectorAll('input,textarea,select').forEach(function (el) { typed[el.name] = el.value; });
    c.innerHTML = '<h2>' + esc(L('Your plan: ', 'Mpango wako: ') + planName()) + '</h2><p class="sub">' +
      esc(L('Choose a plan and send a request. Our team confirms payment and switches your plan; there is no online payment yet.', 'Chagua mpango na utume ombi. Timu yetu huthibitisha malipo na kubadilisha mpango wako; bado hakuna malipo mtandaoni.')) + '</p>' +
      note + '<div class="plan-grid">' + cards + '</div>' + form;
    var now = $('planForm');
    if (now) Object.keys(typed).forEach(function (k) { if (now.elements[k]) now.elements[k].value = typed[k]; });
  }

  function attnItem(tone, icon, text, hint, page, label) {
    return '<li class="attn-item"><span class="attn-ic ' + tone + '" aria-hidden="true">' + svg(IC[icon]) + '</span><div class="attn-text"><strong>' + esc(text) + '</strong><span>' + esc(hint) + '</span></div>' +
      '<button class="btn small outline" type="button" data-dashboard-page-link="' + page + '">' + esc(label) + '</button></li>';
  }
  function renderRoleActions() {
    var role = roleOf(), items = [], el = $('roleActions');
    var listings = S.listings || [], s = S.stats;
    var low = listings.filter(function (l) { return l.status === 'almost_out'; }).length;
    var paused = listings.filter(function (l) { return l.status === 'paused'; }).length;
    var soon = listings.filter(function (l) { return l.expires_at && new Date(l.expires_at) - Date.now() < 2 * 864e5 && new Date(l.expires_at) > Date.now(); }).length;
    var unread = (S.notifs || []).filter(function (i) { return !i.read; }).length;
    var bs = S.badge && S.badge.status, pend = s && s.transporter ? Number(s.transporter.quotes.pending || 0) : 0;
    if (low) items.push(attnItem('warn', 'alert', L(low + (low === 1 ? ' listing is almost out' : ' listings are almost out'), 'Orodha ' + low + ' zinakaribia kuisha'), L('Update the stock so buyers see the right amount.', 'Sasisha akiba ili wanunuzi waone kiasi sahihi.'), 'listings', L('Review', 'Kagua')));
    if (soon) items.push(attnItem('warn', 'alert', L(soon + (soon === 1 ? ' listing expires within 2 days' : ' listings expire within 2 days'), 'Orodha ' + soon + ' zinaisha ndani ya siku 2'), L('Renew or edit them to keep them in the marketplace.', 'Zisasishe ili ziendelee kuonekana sokoni.'), 'listings', L('Review', 'Kagua')));
    if (paused) items.push(attnItem('muted', 'box', L(paused + (paused === 1 ? ' listing is paused' : ' listings are paused'), 'Orodha ' + paused + ' zimesimamishwa'), L('Buyers cannot see paused listings.', 'Wanunuzi hawawezi kuona orodha zilizosimamishwa.'), 'listings', L('Review', 'Kagua')));
    if (pend) items.push(attnItem('warn', 'chat', L(pend + (pend === 1 ? ' quote request is waiting' : ' quote requests are waiting'), 'Maombi ya bei ' + pend + ' yanasubiri'), L('Reply to win the delivery.', 'Jibu ili upate kazi ya usafirishaji.'), 'routes', L('Answer', 'Jibu')));
    if (bs === 'expiring' || bs === 'expired') items.push(attnItem('warn', 'shield', bs === 'expired' ? L('Your blue badge has ended', 'Beji yako ya buluu imeisha') : L('Your blue badge ends soon', 'Beji yako ya buluu inaisha hivi karibuni'), L('Renew it to stay verified.', 'Ifanye upya ili uendelee kuthibitishwa.'), 'badge', L('Renew', 'Fanya upya')));
    if (unread) items.push(attnItem('info', 'bell', L(unread + (unread === 1 ? ' unread notification' : ' unread notifications'), 'Arifa ' + unread + ' hazijasomwa'), L('Thumbs, followers, ratings and quote updates.', 'Vidole gumba, wafuasi, ukadiriaji na maombi ya bei.'), 'notifications', L('Open', 'Fungua')));
    var firstRun = !items.length && (role === 'buyer' || (!listings.length && isSeller() && S.listings) || (!(S.routes || []).length && isTransporter() && !isSeller() && S.routes));
    var h = '<div class="card-head"><h2>' + esc(firstRun ? L('Get started', 'Anza hapa') : L('Needs your attention', 'Inahitaji umakini wako')) + '</h2></div>';
    if (items.length) h += '<ul class="attn-list">' + items.join('') + '</ul>';
    else if (role === 'buyer') h += '<div class="attn-empty"><p>' + esc(L('Find fresh produce near you and ask sellers for a price.', 'Tafuta mazao mapya karibu nawe na uombe bei kwa wauzaji.')) + '</p><a class=\"btn outline\" href=\"#/map\">' + esc(L('See sellers on the map', 'Tazama wauzaji kwenye ramani')) + '</a></div>';
    else if (!listings.length && isSeller() && S.listings) h += '<div class="attn-empty"><p>' + esc(L('You have no listings yet. Use Add listing above to post your first one.', 'Bado huna orodha. Tumia Ongeza tangazo hapo juu kuweka ya kwanza.')) + '</p></div>';
    else if (!(S.routes || []).length && isTransporter() && !isSeller() && S.routes) h += '<div class="attn-empty"><p>' + esc(L('Use Add route above to offer your first route.', 'Tumia Ongeza njia hapo juu kuweka njia yako ya kwanza.')) + '</p></div>';
    else h += '<p class="attn-clear">' + svg(IC.check) + esc(L('You are all caught up. Nothing needs your attention right now.', 'Umemaliza yote. Hakuna kinachohitaji umakini sasa.')) + '</p>';
    el.innerHTML = h;
  }

  function renderAll() {
    if (!MK.me) return;
    var role = roleOf();
    if ($('adCard')) $('adCard').hidden = role === 'buyer' || role === 'transporter';
    if ($('badgeCard')) $('badgeCard').hidden = role === 'buyer';
    if ($('planCard') && role === 'buyer') $('planCard').hidden = true;
    if (role === 'buyer' && S.page === 'plan') setPage('overview');
    renderHead(); renderRoleActions(); renderStats(); renderChart(); renderBadge(); renderAdverts(); renderNotifs(); renderListings(); renderRoutes(); renderPlan();
  }

  /* ---------------- loading ---------------- */
  function load(quiet) {
    if (!MK.me) return;
    var tok = ++S.token;
    if (!quiet) {
      $('stats').innerHTML = '<div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>';
      ['chartCard', 'badgeCard'].forEach(function (id) { $(id).hidden = false; $(id).innerHTML = '<div class="skel tall"></div>'; });
      ['notifList', 'listingGrid', 'routeGrid'].forEach(function (id) { $(id).innerHTML = '<div class="skel"></div>'; });
      renderHead();
    }
    var keys = ['stats', 'badge', 'adverts', 'notifs', 'listings', 'routes', 'quotes', 'plan'];
    var calls = [
      MK.api('GET', '/api/dashboard/stats'), MK.api('GET', '/api/badge/me'), MK.api('GET', '/api/adverts/me'),
      MK.api('GET', '/api/notifications?limit=30'), MK.api('GET', '/api/listings'), MK.api('GET', '/api/routes'), MK.api('GET', '/api/quote-requests/me'), MK.api('GET', '/api/plan/me')
    ];
    return Promise.allSettled(calls).then(function (res) {
      if (tok !== S.token) return;
      S.err = {};
      res.forEach(function (r, i) {
        var k = keys[i];
        if (r.status === 'rejected') { S.err[k] = r.reason; return; }
        var d = r.value;
        S[k] = k === 'adverts' ? (d.adverts || []) : k === 'notifs' ? (d.items || []) : d;
      });
      renderAll();
    });
  }

  /* ---------------- actions ---------------- */
  function cardId(el) { var c = el.closest('[data-id]'); return c ? c.dataset.id : null; }
  function twoStep(btn, label) {
    if (btn.dataset.confirm === '1') return true;
    btn.dataset.confirm = '1'; btn.textContent = L('Tap again to confirm', 'Gusa tena kuthibitisha');
    setTimeout(function () { if (btn.isConnected) { btn.dataset.confirm = ''; btn.textContent = label; } }, 4000);
    return false;
  }
  function fail(e) { say(errText(e), true); }

  root.addEventListener('change', function (e) {
    var sel = e.target.closest('select[data-act="status"]'); if (!sel) return;
    var card = sel.closest('.listing-card'), id = cardId(sel);
    if (sel.value === 'sold') {
      var prev = (S.listings.filter(function (l) { return String(l.id) === id; })[0] || {}).status || 'available';
      sel.value = prev;
      var slot = card.querySelector('.slot');
      slot.innerHTML = '<div class="confirm" role="alertdialog" aria-label="' + esc(L('Confirm sold out', 'Thibitisha imeuzwa')) + '"><p>' + esc(L('Mark this listing as sold out? It will be removed from the marketplace and cannot be undone.', 'Weka tangazo hili kuwa limeuzwa? Litaondolewa sokoni na haliwezi kurudishwa.')) + '</p>' +
        '<div class="lc-actions"><button class="btn small danger" type="button" data-act="sold-yes">' + esc(L('Yes, sold out and remove', 'Ndiyo, imeuzwa na iondolewe')) + '</button><button class="btn small outline" type="button" data-act="sold-no">' + esc(L('Cancel', 'Ghairi')) + '</button></div></div>';
      slot.querySelector('[data-act="sold-no"]').focus();
      return;
    }
    MK.api('PATCH', '/api/listings/' + encodeURIComponent(id) + '/status', { status: sel.value })
      .then(function () { say(L('Status updated.', 'Hali imesasishwa.')); load(true); }).catch(fail);
  });

  function showForm() {
    var f = $('planForm'); if (!f) return;
    f.scrollIntoView({ block: 'start' });
    (f.querySelector('select') || f.querySelector('button')).focus({ preventScroll: true });
  }
  root.addEventListener('click', function (e) {
    var pageLink = e.target.closest('[data-dashboard-page-link]');
    if (pageLink) {
      e.preventDefault();
      // While another page (profile, map...) is open inside the dashboard, go back to the dashboard first.
      if (S.work) { S.pendingPage = pageLink.dataset.dashboardPageLink; location.hash = '#/dashboard'; }
      else setPage(pageLink.dataset.dashboardPageLink);
      if (window.matchMedia('(max-width:760px)').matches) setSidebarOpen(false);
      return;
    }
    var sideLink = e.target.closest('.dash-sidebar a.nav-link');
    if (sideLink && window.matchMedia('(max-width:760px)').matches) setSidebarOpen(false);
    var t = e.target.closest('[data-act]'); if (!t) return;
    var act = t.dataset.act, id = cardId(t);
    if (act === 'sold-no') { t.closest('.slot').innerHTML = ''; return; }
    if (act === 'sold-yes') {
      t.disabled = true;
      MK.api('PATCH', '/api/listings/' + encodeURIComponent(id) + '/status', { status: 'sold' }).then(function (r) {
        say(r && r.deleted ? L('Marked sold out and removed.', 'Imewekwa kuwa imeuzwa na kuondolewa.') : L('Status updated.', 'Hali imesasishwa.'));
        var c = t.closest('.listing-card'); if (c) c.remove();
        load(true);
      }).catch(function (err) { t.disabled = false; fail(err); });
      return;
    }
    if (act === 'del-listing' || act === 'del-route' || act === 'del-advert') {
      if (!twoStep(t, L('Delete', 'Futa'))) return;
      var url = act === 'del-listing' ? '/api/listings/' : act === 'del-route' ? '/api/routes/' : '/api/adverts/';
      MK.api('DELETE', url + encodeURIComponent(id)).then(function () { say(L('Deleted.', 'Imefutwa.')); load(true); }).catch(fail);
      return;
    }
    if (act === 'quote-accept' || act === 'quote-decline') {
      MK.api('PATCH', '/api/quote-requests/' + encodeURIComponent(id), { status: act === 'quote-accept' ? 'accepted' : 'declined' })
        .then(function () { say(L('Response sent.', 'Jibu limetumwa.')); load(true); }).catch(fail);
      return;
    }
    if (act === 'badge-open') { S.badgeOpen = true; var f = $('badgeForm'); f.hidden = false; t.setAttribute('aria-expanded', 'true'); f.querySelector('input').focus(); return; }
    if (act === 'badge-close') { S.badgeOpen = false; $('badgeForm').hidden = true; return; }
    if (act === 'plan-pick') { S.planPick = t.dataset.plan; renderPlan(); showForm(); return; }
    if (act === 'upgrade') {
      setPage('plan');
      if (!S.plan) return;
      if (!(S.plan.request && S.plan.request.status === 'pending')) S.planPick = S.plan.current === 'biashara' ? 'agribusiness' : 'biashara';
      renderPlan(); if (S.planPick) showForm(); return;
    }
    if (act === 'plan-close') { S.planPick = ''; renderPlan(); return; }
    if (act === 'plan-cancel') {
      t.disabled = true;
      MK.api('DELETE', '/api/plan/request').then(function () { say(L('Request cancelled.', 'Ombi limeghairiwa.')); load(true); }).catch(function (err) { t.disabled = false; fail(err); });
      return;
    }
    if (act === 'notif') {
      var link = t.dataset.link, nid = Number(t.dataset.id);
      MK.api('POST', '/api/notifications/read', { ids: [nid] }).catch(function () {}).then(function () {
        S.notifs.forEach(function (i) { if (i.id === nid) i.read = true; });
        renderNotifs(); MK.refreshSession();
        if (/^#\/[\w\-\/]*$/.test(link) && link !== '#/dashboard') location.hash = link;
      });
    }
  });

  root.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    var btn = f.querySelector('button[type="submit"]');
    function done() { if (btn) btn.disabled = false; }
    if (btn) btn.disabled = true;
    if (f.id === 'badgeForm') {
      MK.api('POST', '/api/badge/request', { paymentRef: f.paymentRef.value.trim() }).then(function () {
        S.badgeOpen = false; say(L('Request received. Our team will contact you to arrange the visit.', 'Ombi limepokelewa. Timu yetu itakupigia kupanga ziara.')); load(true);
      }).catch(fail).then(done);
    } else if (f.id === 'planForm') {
      var data = {};
      f.querySelectorAll('input,textarea,select').forEach(function (el) { data[el.name] = el.value.trim(); });
      var missing = Array.prototype.filter.call(f.querySelectorAll('[required]'), function (el) { return !el.value.trim(); })[0];
      if (missing) { say(L('Fill in all the required fields.', 'Jaza sehemu zote zinazohitajika.'), true); missing.focus(); return done(); }
      MK.api('POST', '/api/plan/request', data).then(function () {
        S.planPick = ''; say(L('Request sent. Our team will confirm payment and switch your plan.', 'Ombi limetumwa. Timu yetu itathibitisha malipo na kubadilisha mpango wako.')); load(true);
      }).catch(fail).then(done);
    } else if (f.id === 'advertForm') {
      var title = f.title.value.trim(), link = f.linkUrl.value.trim();
      if (!title) { say(L('Give your advert a title.', 'Weka kichwa cha tangazo.'), true); f.title.focus(); return done(); }
      if (link && !/^https:\/\//i.test(link)) { say(L('The link must start with https://', 'Kiungo lazima kianze na https://'), true); f.linkUrl.focus(); return done(); }
      MK.api('POST', '/api/adverts', { kind: 'advert', title: title, body: f.body.value.trim(), linkUrl: link }).then(function () {
        f.reset(); say(L('Advert sent. Our team will review it and confirm details and price.', 'Tangazo limetumwa. Timu yetu italikagua na kuthibitisha maelezo na bei.')); load(true);
      }).catch(fail).then(done);
    } else if (f.id === 'sponsorForm') {
      if (!f.listingId.value) { say(L('Choose a listing first.', 'Chagua orodha kwanza.'), true); return done(); }
      MK.api('POST', '/api/adverts', { kind: 'sponsored', listingId: Number(f.listingId.value) }).then(function () {
        say(L('Sponsorship request sent. Our team will confirm details and price.', 'Ombi la udhamini limetumwa. Timu yetu itathibitisha maelezo na bei.')); load(true);
      }).catch(fail).then(done);
    } else done();
  });

  $('markAll').addEventListener('click', function () {
    MK.api('POST', '/api/notifications/read', {}).then(function () {
      (S.notifs || []).forEach(function (i) { i.read = true; }); renderNotifs(); MK.refreshSession();
    }).catch(fail);
  });

  $('logoutBtn').addEventListener('click', function () {
    MK.api('POST', '/api/logout', null, { quiet: true }).catch(function () {}).then(function () {
      MK.refreshSession(); location.hash = '#/login';
    });
  });

  var sidebar = $('top'), sidebarToggle = $('sidebarToggle'), sidebarBackdrop = $('sidebarBackdrop');
  var wasMobile = window.matchMedia('(max-width:760px)').matches;
  function setSidebarOpen(open) {
    var mobile = window.matchMedia('(max-width:760px)').matches;
    sidebar.classList.toggle('mobile-nav-open', mobile && open);
    sidebar.classList.toggle('sidebar-collapsed', !mobile && !open);
    sidebarToggle.setAttribute('aria-expanded', String(open));
    sidebarToggle.setAttribute('aria-label', open ? L('Hide navigation', 'Ficha menyu') : L('Show navigation', 'Onyesha menyu'));
    sidebarBackdrop.hidden = !(mobile && open);
  }
  sidebarToggle.addEventListener('click', function () {
    setSidebarOpen(sidebarToggle.getAttribute('aria-expanded') !== 'true');
  });
  sidebarBackdrop.addEventListener('click', function () { setSidebarOpen(false); });
  window.addEventListener('resize', function () {
    var isMobile = window.matchMedia('(max-width:760px)').matches;
    if (isMobile !== wasMobile) { wasMobile = isMobile; setSidebarOpen(!isMobile); }
  });
  setSidebarOpen(!wasMobile);

  $('locBtn').addEventListener('click', function () {
    var b = this;
    if (!navigator.geolocation) { say(L('Your device cannot share its location.', 'Kifaa chako hakiwezi kushiriki eneo.'), true); return; }
    b.disabled = true; say(L('Finding your location...', 'Inatafuta eneo lako...'));
    navigator.geolocation.getCurrentPosition(function (p) {
      MK.api('POST', '/api/users/location', { lat: p.coords.latitude, lng: p.coords.longitude, name: (MK.me && MK.me.location) || '' })
        .then(function () { say(L('Location saved. Buyers and transporters can now find you on the Map.', 'Eneo limehifadhiwa. Wanunuzi na wasafirishaji sasa wanaweza kukupata kwenye Ramani.')); })
        .catch(fail).then(function () { b.disabled = false; });
    }, function (err) {
      b.disabled = false;
      say(err && err.code === 1 ? L('Location access was denied. You can allow it in your browser settings and try again.', 'Ruhusa ya eneo imekataliwa. Unaweza kuiruhusu kwenye mipangilio ya kivinjari na ujaribu tena.') : L('We could not find your location. Try again.', 'Hatukuweza kupata eneo lako. Jaribu tena.'), true);
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
  });

  /* ---------------- workspace: other pages open inside the dashboard ---------------- */
  var WORK = {
    'seller-form': { section: 'listings', nav: 'listings', title: function (id) { return id ? L('Edit listing', 'Hariri tangazo') : L('Add listing', 'Ongeza tangazo'); } },
    'transporter-form': { section: 'routes', nav: 'routes', title: function (id) { return id ? L('Edit route', 'Hariri njia') : L('Add route', 'Ongeza njia'); } },
    profile: { nav: 'profile', title: function (id) { return !id || (MK.me && String(MK.me.id) === String(id)) ? L('My profile', 'Wasifu wangu') : L('Profile', 'Wasifu'); } },
    listing: { section: 'listings', nav: 'listings', title: function () { return L('Listing', 'Tangazo'); } },
    map: { nav: 'map', title: function () { return L('Map', 'Ramani'); } },
    ai: { nav: 'ai', title: function () { return L('Ask Mkulima AI', 'Uliza Mkulima AI'); } },
    market: { nav: 'market', title: function () { return L('Market insights', 'Taarifa za soko'); } },
    marketplace: { nav: 'marketplace', title: function () { return L('Marketplace', 'Sokoni'); } }
  };
  var SECTION = { listings: ['My listings', 'Orodha zangu'], routes: ['Transport routes', 'Njia za usafiri'] };
  function crumb(label, page) {
    return '<li><a href="#/dashboard"' + (page ? ' data-crumb-page="' + page + '"' : '') + '>' + esc(label) + '</a></li>';
  }
  function onFrame(d) {
    var framed = !!(d && d.framed), w = framed && WORK[d.key === 'market' ? 'market' : d.view];
    $('top').classList.toggle('work-mode', !!w);
    $('workArea').hidden = !w;
    if (!w) {
      if (S.work) { S.work = false; $('crumbs').hidden = true; if (MK.me) renderHead(); setPage(S.page); }
      return;
    }
    var parts = String(d.hash || '').replace(/^#\/?/, '').split('/'), id = parts[1] || '', title = w.title(id);
    S.work = true;
    var items = crumb(L('Dashboard', 'Dashibodi')) + (w.section ? crumb(L(SECTION[w.section][0], SECTION[w.section][1]), w.section) : '') +
      '<li aria-current="page"><span>' + esc(title) + '</span></li>';
    $('crumbs').innerHTML = '<ol>' + items + '</ol>'; $('crumbs').hidden = false;
    $('dashGreeting').textContent = title;
    $('headPills').innerHTML = ''; $('primaryAction').hidden = true; $('upgradeBtn').hidden = true;
    root.querySelectorAll('.nav-link').forEach(function (l) { l.classList.remove('nav-active'); l.removeAttribute('aria-current'); });
    var on = root.querySelector('.nav-link[href="#/' + w.nav + '"], .nav-link[data-dashboard-page-link="' + w.nav + '"]');
    if (on) { on.classList.add('nav-active'); on.setAttribute('aria-current', 'page'); }
    $('workArea').scrollTop = 0;
    say('');
    if (window.matchMedia('(max-width:760px)').matches) setSidebarOpen(false);
  }
  document.addEventListener('mk:frame', function (e) { onFrame(e.detail); });
  root.addEventListener('click', function (e) {
    var c = e.target.closest('[data-crumb-page]'); if (c) S.pendingPage = c.dataset.crumbPage;
  });

  /* ---------------- events ---------------- */
  document.addEventListener('mk:route', function (e) { if (e.detail && e.detail.view === 'dashboard') { say(''); setPage(location.hash.split('/')[2] || S.pendingPage || 'overview'); S.pendingPage = null; S.planPick = ''; setSidebarOpen(!window.matchMedia('(max-width:760px)').matches); S.badgeOpen = false; load(); } });
  document.addEventListener('mk:auth', function () { if (active() && MK.me) load(); });
  document.addEventListener('mk:notifications-read', function () {
    if (!active()) return;
    MK.api('GET', '/api/notifications?limit=30').then(function (d) { S.notifs = d.items || []; S.err.notifs = null; renderNotifs(); }).catch(function () {});
  });
  T.apply();
  if (active() && MK.me) load();
})(window.__r.dashboard);
