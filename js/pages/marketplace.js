(function (root) {
  var MK = window.MK, esc = MK.esc;
  var $ = function (id) { return root.getElementById(id); };
  var SW = {
    mkEyebrow: 'Sokoni', mkTitle: 'Angalia matangazo yote', mkAi: 'Uliza Mkulima AI', mkSearchLabel: 'Mazao', mkSearchPh: 'Viazi, samaki, mahindi…', mkPlaceLabel: 'Mji au soko', mkPlacePh: 'Mji au soko', mkSearchBtn: 'Tafuta', mkEmptyTitle: 'Hakuna tangazo limepatikana', mkEmptyText: 'Jaribu utafutaji au kundi jingine'
  };
  var lang = MK.lang ? MK.lang() : 'en';
  var EN = {}, cat = 'all', items = [], query = '', place = '';
  root.querySelectorAll('[data-t]').forEach(function (e) { EN[e.dataset.t] = e.textContent; });
  root.querySelectorAll('[data-p]').forEach(function (e) { EN['p_' + e.dataset.p] = e.placeholder; });
  function t(k) { return lang === 'sw' && SW[k] != null ? SW[k] : EN[k]; }
  function L(en, sw) { return lang === 'sw' ? sw : en; }
  function applyLanguage() {
    lang = MK.lang ? MK.lang() : lang;
    root.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = t(e.dataset.t); });
    root.querySelectorAll('[data-p]').forEach(function (e) { e.placeholder = lang === 'sw' ? SW[e.dataset.p] : EN['p_' + e.dataset.p]; });
    renderAdverts();
    render();
  }

  var CATS = [
    ['all','All','Yote',/.+/], ['vegetables','Vegetables','Mboga',/potato|viazi|tomato|nyanya|onion|vitunguu|cabbage|kabichi|kale|sukuma|carrot|spinach/i],
    ['fruit','Fruit','Matunda',/mango|banana|pineapple|orange|avocado|pawpaw|watermelon|tunda/i], ['grains','Grains','Nafaka',/maize|mahindi|bean|ndengu|rice|wheat|millet|pea/i],
    ['fish','Fish','Samaki',/fish|samaki|tilapia|omena|dagaa/i], ['livestock','Livestock','Mifugo',/cow|cattle|ng'ombe|goat|mbuzi|sheep|kondoo|chicken|kuku|milk|maziwa/i]
  ];

  function chips() {
    $('mkCats').innerHTML = CATS.map(function (c) {
      return '<button type="button" data-cat="' + c[0] + '" aria-pressed="' + (cat === c[0]) + '">' + esc(lang === 'sw' ? c[2] : c[1]) + '</button>';
    }).join('');
  }
  $('mkCats').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; cat = b.dataset.cat; chips(); render(); };

  function imgFor(l) {
    if (l.image_id) return '/api/listing-images/' + Number(l.image_id);
    var s = ((l.commodity || '') + ' ' + (l.title || '')).toLowerCase();
    var name = /fish|samaki/i.test(s) ? 'fishing' : /cow|cattle|ng'ombe/i.test(s) ? 'livestock' : /goat|mbuzi|sheep|kondoo/i.test(s) ? 'sheep-goats' : /maize|mahindi/i.test(s) ? 'maize' : /mango|banana|fruit|tunda/i.test(s) ? 'fruits' : 'stall';
    return '/assets/images/landing/' + name + '-sm.webp';
  }
  function gradeText(v) {
    var g = String(v || '').trim().replace(/^(?:Grade\s*|Daraja\s*)+/i, '').replace(/\s+/g, ' ').trim();
    return g ? (lang === 'sw' ? 'Daraja ' : 'Grade ') + g : '';
  }
  function card(l) {
    var grade = gradeText(l.grade);
    return '<article class="mk-card">' +
      '<div class="mk-badges"><span>' + MK.statusPill(l.status) + '</span>' + (l.is_demo ? '<span class="mk-demo">Demo</span>' : '') + '</div>' +
      '<img src="' + imgFor(l) + '" alt="" loading="lazy" width="480" height="360">' +
      '<div class="mk-body">' + (l.sponsored ? '<span class="mk-spon">' + esc(L('Sponsored','Imedhaminiwa')) + '</span>' : '') +
      '<h2>' + esc(l.title) + '</h2><div class="mk-price">KSh ' + Number(l.price_per_kg || 0).toLocaleString('en-KE') + ' <small>/ kg, ' + esc(L('asking', 'bei ya kuuliza')) + '</small></div>' +
      '<div class="mk-meta"><span>' + MK.num(l.quantity_kg) + ' kg</span><span>' + esc(l.area || '-') + '</span>' + (grade ? '<span>' + esc(grade) + '</span>' : '') + '</div>' +
      '<div class="mk-seller"><span>' + esc(l.seller_name || '') + (l.seller_verified ? ' ' + MK.verified() : '') + '</span></div>' +
      '<a class="view-listing" href="#/listing/' + Number(l.id) + '"><span>' + esc(L('View listing', 'Fungua tangazo')) + '</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div></article>';
  }

  function render() {
    var c = CATS.find(function (x) { return x[0] === cat; }) || CATS[0];
    var list = items.filter(function (l) {
      var inCategory = cat === 'all' || c[3].test((l.commodity || '') + ' ' + (l.title || ''));
      var inPlace = !place || String(l.area || '').toLowerCase().indexOf(place.toLowerCase()) > -1;
      return inCategory && inPlace;
    });
    $('mkGrid').innerHTML = list.map(card).join('');
    $('mkEmpty').hidden = list.length > 0;
    $('mkCount').textContent = L(list.length + ' listing' + (list.length === 1 ? '' : 's'), 'Matangazo ' + list.length);
  }

  function load() {
    $('mkGrid').innerHTML = '<div class="mk-card" style="min-height:220px"></div>'.repeat(4);
    var u = '/api/marketplace/listings?limit=200' + (query ? '&q=' + encodeURIComponent(query) : '');
    fetch(u).then(function (r) { return r.json(); }).then(function (d) { items = d.listings || []; render(); }).catch(function () { items = []; render(); });
  }

  /* Sponsored adverts (only real, admin-approved ones). Adverts with nowhere to go are not clickable. */
  var adverts = [];
  function renderAdverts() {
    $('mkAds').hidden = !adverts.length;
    $('mkAds').innerHTML = adverts.map(function (a) {
      var url = a.link_url && /^https?:\/\//i.test(a.link_url) ? a.link_url : '';
      var href = url || (a.listing_id ? '#/listing/' + Number(a.listing_id) : '');
      var tag = href ? 'a' : 'div';
      return '<' + tag + ' class="mk-ad" data-id="' + Number(a.id) + '"' + (href ? ' href="' + esc(href) + '"' : '') + (url ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
        '<span class="mk-spon">' + esc(L('Sponsored', 'Imedhaminiwa')) + '</span><b>' + esc(a.title) + '</b>' +
        (a.body ? '<span>' + esc(a.body) + '</span>' : '') + (a.advertiser ? '<small>' + esc(a.advertiser) + '</small>' : '') + '</' + tag + '>';
    }).join('');
  }
  $('mkAds').onclick = function (e) {
    var a = e.target.closest('a.mk-ad');
    if (a) fetch('/api/adverts/' + Number(a.dataset.id) + '/click', { method: 'POST', keepalive: true }).catch(function () {});
  };
  fetch('/api/adverts/active').then(function (r) { return r.json(); })
    .then(function (d) { adverts = d.adverts || []; renderAdverts(); }).catch(function () {});

  $('mkSearch').onsubmit = function (e) {
    e.preventDefault(); query = $('mkQuery').value.trim(); place = $('mkPlace').value.trim(); cat = 'all'; chips();
    var params = [];
    if (query) params.push('q=' + encodeURIComponent(query));
    if (place) params.push('place=' + encodeURIComponent(place));
    location.hash = '#/marketplace' + (params.length ? '?' + params.join('&') : '');
    load();
  };
  document.addEventListener('mk:lang', applyLanguage);
  document.addEventListener('mk:route', function (ev) { if (ev.detail && ev.detail.key === 'marketplace') applyLanguage(); });

  var hashQuery = location.hash.indexOf('?') >= 0 ? location.hash.slice(location.hash.indexOf('?') + 1) : '';
  var params = new URLSearchParams(hashQuery);
  query = params.get('q') || '';
  place = params.get('place') || '';
  if (query) $('mkQuery').value = query;
  if (place) $('mkPlace').value = place;
  chips(); applyLanguage(); load();
})(window.__r.marketplace);
