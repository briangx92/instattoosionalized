/* Site: the public website's hours, banner, announcements, home page photos, prices, services, policies and reviews. Edits are a draft until published. */
(function () {
  'use strict';
  var OA = window.OA, h = OA.h, S = OA.store, ui = OA.ui, act = OA.act;
  var TABS = [['hours', 'Hours and contact'], ['banner', 'Banner'], ['announcements', 'Announcements'], ['photos', 'Home photos'], ['prices', 'Prices'], ['services', 'Services'], ['policies', 'Policies'], ['reviews', 'Reviews'], ['publish', 'Publish']];

  function draftNote(el, msg, bad) { el.className = 'saved' + (bad ? ' bad' : ''); el.textContent = msg; }
  var SAVED = 'Saved to the draft. Not on the live site until you publish.';

  /* ---------- hours + contact ---------- */
  function hours(site) {
    var saved = h('div', { class: 'saved', 'aria-live': 'polite' }), rows = h('div', { class: 'hours' });
    site.hours.forEach(function (d) {
      var on = h('input', { type: 'checkbox', checked: !!d.open, 'aria-label': d.day + ' open' }), o = ui.input(d.open || '12:00', { type: 'time', 'aria-label': d.day + ' opens' }), c = ui.input(d.close || '17:00', { type: 'time', 'aria-label': d.day + ' closes' });
      var row = h('div', { class: 'hrow' }, h('label', { class: 'check hday' }, on, h('span', { text: d.day })), h('div', { class: 'times' }, o, h('span', { text: 'to' }), c), h('span', { class: 'closed-tag', text: 'Closed' }));
      function sync() { row.classList.toggle('shut', !on.checked); o.disabled = c.disabled = !on.checked; }
      function save() {
        if (on.checked && OA.mins(c.value) <= OA.mins(o.value)) { draftNote(saved, d.day + ' has to close after it opens. Not saved.', true); return; }
        d.open = on.checked ? o.value : null; d.close = on.checked ? c.value : null; S.commit(); draftNote(saved, SAVED); sync();
      }
      [on, o, c].forEach(function (x) { x.addEventListener('change', save); }); sync(); rows.appendChild(row);
    });
    var shop = site.shop, f = { phone: OA.phoneInput(shop.phone), street: ui.input(shop.street), town: ui.input(shop.town), region: ui.input(shop.region), zip: ui.input(shop.zip), facebook: ui.input(shop.facebook, { type: 'url', placeholder: 'https://facebook.com/...' }) };
    var saved2 = h('div', { class: 'saved', 'aria-live': 'polite' });
    function saveShop() {
      var errs = [];
      if (!OA.phoneOk(f.phone.value, shop.phone)) errs.push(OA.PHONE_MSG);
      if (!f.street.value.trim() || !f.town.value.trim()) errs.push('The address needs a street and a town.');
      if (f.facebook.value && !/^https?:\/\/\S+\.\S+/.test(f.facebook.value)) errs.push('The Facebook link has to start with https://');
      if (errs.length) { draftNote(saved2, errs[0] + ' Not saved.', true); return; }
      shop.phone = f.phone.value.trim(); shop.street = f.street.value.trim(); shop.town = f.town.value.trim(); shop.region = f.region.value.trim(); shop.zip = f.zip.value.trim(); shop.facebook = f.facebook.value.trim();
      S.commit(); draftNote(saved2, SAVED);
    }
    Object.keys(f).forEach(function (k) { f[k].addEventListener('change', saveShop); });
    return h('div', { class: 'two' },
      h('section', { class: 'card' }, h('h2', { text: 'Opening hours' }), h('p', { class: 'note', text: 'These show on the site and on the contact page. Closed days are skipped when the portal picks the next open day.' }), rows, saved),
      h('section', { class: 'card' }, h('h2', { text: 'Contact' }), h('div', { class: 'form-grid' }, ui.field('Phone', f.phone, null, 'span2'), ui.field('Street', f.street, null, 'span2'), ui.field('Town', f.town), ui.field('State', f.region), ui.field('ZIP', f.zip), ui.field('Facebook page', f.facebook, null, 'span2')), saved2));
  }

  /* ---------- banner ---------- */
  function banner(site) {
    var b = site.banner, saved = h('div', { class: 'saved', 'aria-live': 'polite' });
    var on = h('input', { type: 'checkbox', checked: b.on }), text = ui.area(b.text, { rows: 2, maxlength: 140, placeholder: 'e.g. Closed Thursday for a convention. Back Friday at noon.' }), s = ui.input(b.start, { type: 'date' }), e = ui.input(b.end, { type: 'date' });
    var count = h('div', { class: 'hint' }), prev = h('div', { class: 'banner-prev' });
    function paint() { count.textContent = text.value.length + ' of 140 characters'; OA.clear(prev); if (on.checked && text.value.trim()) prev.appendChild(h('div', { class: 'bp', text: text.value.trim() })); else prev.appendChild(h('span', { class: 'note', text: on.checked ? 'Add a message to see the preview.' : 'The banner is off.' })); }
    function save() {
      if (on.checked && !text.value.trim()) { draftNote(saved, 'The banner is on but has no message. Not saved.', true); paint(); return; }
      if (s.value && e.value && e.value < s.value) { draftNote(saved, 'The end date is before the start date. Not saved.', true); return; }
      b.on = on.checked; b.text = text.value.trim(); b.start = s.value; b.end = e.value; S.commit(); draftNote(saved, SAVED); paint();
    }
    [on, text, s, e].forEach(function (x) { x.addEventListener('change', save); }); text.addEventListener('input', paint); paint();
    return h('section', { class: 'card narrow' }, h('h2', { text: 'Site banner' }), h('p', { class: 'note', text: 'A short notice across the top of every page: holidays, closures, walk-in days.' }),
      h('label', { class: 'check' }, on, h('span', { text: 'Show the banner' })), ui.field('Message', text), count, h('div', { class: 'form-grid' }, ui.field('Start showing', s, 'Optional'), ui.field('Stop showing', e, 'Optional. Leave blank to keep it up until you turn it off.')), h('h3', { text: 'Preview' }), prev, saved);
  }

  /* ---------- announcements ---------- */
  function announcements(site) {
    var list = site.announcements, root = h('div', {});
    root.appendChild(h('section', { class: 'card narrow' }, h('h2', { text: 'Announcements' }),
      h('p', { class: 'note', text: 'Short notices near the top of the home page: a closure, a guest artist, a flash day. Each one shows from its start date to its end date. Leave the end date blank to keep it up until you remove it. The site shows up to 3 at a time, pinned ones first.' })));
    if (!list.length) root.appendChild(ui.empty('No announcements yet', 'Add one when the shop has something visitors should see before they ask.'));
    list.forEach(function (a, i) {
      var saved = h('div', { class: 'saved', 'aria-live': 'polite' }), L = OA.LIMITS;
      var kind = ui.select(OA.ANN_KINDS, a.kind, { 'aria-label': 'Kind' }), title = ui.input(a.title, { maxlength: L.annTitle, 'aria-label': 'Title', placeholder: 'e.g. Closed for the Allentown convention' });
      var body = ui.area(a.body, { rows: 3, maxlength: L.annBody, 'aria-label': 'Message', placeholder: 'A sentence or two. Plain text only.' });
      var link = ui.input(a.link, { type: 'url', maxlength: L.annLink, 'aria-label': 'Link', placeholder: 'https://' });
      var start = ui.input(a.start, { type: 'date', 'aria-label': 'Start showing' }), end = ui.input(a.end, { type: 'date', 'aria-label': 'Stop showing' });
      var pin = h('input', { type: 'checkbox', checked: !!a.pinned }), count = h('div', { class: 'hint' }), chip = h('span', {});
      function paint() {
        count.textContent = body.value.length + ' of ' + L.annBody + ' characters';
        var st = OA.annStatus({ start: start.value, end: end.value }, OA.todayISO()), c = ui.chip(st === 'live' ? 'Showing now' : st === 'soon' ? 'Starts ' + OA.fmtShort(start.value) : 'Ended', st === 'live' ? 'ok' : st === 'soon' ? 'warn' : '');
        chip.className = c.className; chip.textContent = c.textContent;
      }
      function save() {
        var d = { id: a.id, kind: kind.value, title: title.value.trim(), body: body.value.trim(), link: link.value.trim(), start: start.value, end: end.value, pinned: pin.checked };
        var p = d.title ? OA.annProblem(d) : '';
        if (p) { draftNote(saved, p + ' Not saved.', true); return; }
        Object.assign(a, d); S.commit(); OA.updateChrome(); paint();
        draftNote(saved, d.title ? SAVED : 'Saved to the draft. Add a title before you publish.');
      }
      [kind, title, body, link, start, end, pin].forEach(function (x) { x.addEventListener('change', save); });
      body.addEventListener('input', paint); paint();
      root.appendChild(h('section', { class: 'card narrow ann' },
        h('div', { class: 'row' }, h('h3', { text: a.title || 'New announcement' }), chip),
        h('div', { class: 'form-grid' }, ui.field('Kind', kind), ui.field('Title', title, null, 'span2'), ui.field('Message', body, null, 'span2'), count,
          ui.field('Link', link, 'Optional. Has to start with https://', 'span2'), ui.field('Start showing', start), ui.field('Stop showing', end, 'Optional')),
        h('label', { class: 'check' }, pin, h('span', { text: 'Pin to the top' })),
        h('div', { class: 'row' }, ui.btn('Remove', function () { list.splice(i, 1); S.commit(); OA.updateChrome(); OA.rerender(); }, 'small quiet'), saved)));
    });
    root.appendChild(ui.btn('Add an announcement', function () {
      if (list.length >= OA.LIMITS.annMax) { ui.fail('That is the most the site can hold (' + OA.LIMITS.annMax + '). Remove one first.'); return; }
      list.push({ id: OA.uid('an'), kind: 'notice', title: '', body: '', link: '', start: OA.todayISO(), end: '', pinned: false }); S.commit(); OA.updateChrome(); OA.rerender();
    }, 'primary'));
    return root;
  }

  /* ---------- home page photos ---------- */
  /* The integrated design (Brian, approved 2026-12-14): the book on top
     exactly as the home page shows it, and one tools card under it with
     three tools, one visible at a time. Groups decides who feeds the
     book while nobody has picked photos; Grab pulls in newest photos
     with a live preview; Pick photos is the by-hand work: the picks
     list and the grouped library. View state lives in module vars so
     it survives the rerender every edit causes. */
  var toolTab = 'groups';
  var picksMode = 'book';
  var picksPage = 0;
  var libOpen = '';
  var libShown = {};
  var gCounts = null;
  var photosWide = null;
  var hpLockAt = 0;

  function tipPair(label, text) {
    var t = h('div', { class: 'hint tip-text', hidden: true, text: text });
    var b = h('button', { type: 'button', class: 'tip-btn', 'aria-expanded': 'false', 'aria-label': label, text: '?', on: { click: function () { t.hidden = !t.hidden; b.setAttribute('aria-expanded', String(!t.hidden)); } } });
    return { btn: b, text: t };
  }
  function fmtPhotoDate(d) {
    if (!d || !/^\d{4}-\d{2}-\d{2}/.test(d)) return '';
    return OA.fmtShort(d) + ', ' + d.slice(0, 4);
  }

  function photos(site) {
    if (!Array.isArray(site.homePhotos)) site.homePhotos = [];
    if (site.homeGroups !== null && !Array.isArray(site.homeGroups)) site.homeGroups = null;
    if (!Array.isArray(site.artists)) site.artists = [];
    if (!site.portfolio) site.portfolio = {};
    var MAX = OA.LIMITS.homeMax;
    var picks = site.homePhotos;
    var artists = site.artists.filter(function (a) { return !a.removedAt; });
    var bySrc = {};
    artists.forEach(function (a) {
      (site.portfolio[a.slug] || []).forEach(function (p) { if (p.src && !bySrc[p.src]) bySrc[p.src] = { a: a, p: p }; });
    });
    /* Picks belonging to a removed artist stay in the draft but are
       out of the book, the same rule publishing follows, so this
       preview never shows a book the live site would not. */
    var removedSrcs = {};
    site.artists.forEach(function (a) {
      if (!a || !a.removedAt) return;
      (site.portfolio[a.slug] || []).forEach(function (p) { if (p.src) removedSrcs[p.src] = 1; });
    });
    /* A pick is live only while its photo is really on the site:
       still in the portfolio, switched on, the artist shown. A pick
       that fails that (photo hidden or deleted, artist hidden) is
       dead: it stays in the draft and is flagged below, but it is
       out of the preview and takes no seat in the book, the same
       rule publishing follows. Removed artists' picks stay fully
       out of this list, as before. */
    var liveSet = {};
    artists.forEach(function (a) {
      if (!a.visible) return;
      (site.portfolio[a.slug] || []).forEach(function (p) { if (p.src && p.onSite) liveSet[p.src] = 1; });
    });
    var deadPicks = [];
    picks.forEach(function (p, i) { if (!removedSrcs[p.src] && !liveSet[p.src]) deadPicks.push({ p: p, pi: i }); });
    var livePicks = picks.filter(function (p) { return !!liveSet[p.src]; });
    function ownPhotos(a) { return OA.recentPicks(site, 9999, a.slug); }
    function dateOf(src) { var w = bySrc[src]; return w && w.p.date ? w.p.date : ''; }
    function capOf(src, cap) { return cap || (bySrc[src] ? bySrc[src].p.cap || '' : ''); }
    function onSlugs() { return Array.isArray(site.homeGroups) ? site.homeGroups.slice() : artists.map(function (a) { return a.slug; }); }
    function isOn(a) { return onSlugs().indexOf(a.slug) >= 0; }
    function roundRobin(lists, cap) {
      var out = [], seen = {}, i = 0;
      while (out.length < cap && lists.some(function (l) { return i < l.length; })) {
        lists.forEach(function (l) { var p = l[i]; if (p && out.length < cap && !seen[p.src]) { seen[p.src] = 1; out.push(p); } });
        i++;
      }
      return out;
    }
    function autoFill() {
      var lists = artists.filter(isOn).map(ownPhotos);
      return roundRobin(lists, MAX).map(function (p) { return { src: p.src, cap: p.cap || '', d: dateOf(p.src) }; });
    }
    function effective() {
      if (livePicks.length) {
        var out = [];
        picks.forEach(function (p, i) { if (liveSet[p.src]) out.push({ src: p.src, cap: p.cap || '', d: dateOf(p.src), pi: i }); });
        return out;
      }
      return autoFill();
    }
    function commit() { S.commit(); OA.updateChrome(); OA.rerender(); }
    /* A double-click must not land twice: after a change the rerender
       puts a different photo's button under the same spot, so a second
       click within a beat is the same action, not a new decision. */
    function lockOk() { var t = Date.now(); if (t - hpLockAt < 350) return false; hpLockAt = t; return true; }

    var root = h('div', {});

    /* ----- the book, as the home page shows it ----- */
    var bookItems = effective();
    var auto = !livePicks.length;
    var bookTip = tipPair('About this book', 'The book as it appears on the home page. The tag says whether it is filling itself or showing your picks.');
    var bookCard = h('section', { class: 'card' },
      h('div', { class: 'row' }, h('h2', { text: 'See recent work' }), ui.chip(auto ? 'Automatic' : 'Your picks', auto ? '' : 'ok'), bookTip.btn),
      bookTip.text);
    if (!bookItems.length) {
      bookCard.appendChild(h('p', { class: 'note', text: artists.length ? 'The book is empty. Switch a group on in the Groups tool, or pick photos by hand in Pick photos.' : 'The book is empty. Add an artist first, on the Artists tab.' }));
    } else {
      var grid = h('div', { class: 'hp-book' });
      bookItems.forEach(function (p) {
        var w = bySrc[p.src];
        var imgWrap = h('div', { class: 'hp-bimg' }, OA.img.el(p.src, p.cap || 'Portfolio photo', ''));
        if (w) imgWrap.appendChild(h('span', { class: 'hp-pill', text: OA.nick(w.a) }));
        grid.appendChild(h('article', { class: 'hp-btile' }, imgWrap,
          h('div', { class: 'hp-bcap', text: p.cap || 'Untitled' }),
          h('div', { class: 'hp-bdate', text: fmtPhotoDate(p.d) })));
      });
      bookCard.appendChild(grid);
      var names = artists.filter(isOn).map(function (a) { return OA.nick(a); });
      bookCard.appendChild(h('p', { class: 'note', text: auto
        ? bookItems.length + (bookItems.length === 1 ? ' photo' : ' photos') + ' · from ' + names.join(', ') + ' · newest first, spread evenly.'
        : bookItems.length + (bookItems.length === 1 ? ' photo' : ' photos') + ' · your picks, in book order.' }));
    }
    root.appendChild(bookCard);

    /* ----- the tools ----- */
    var toolsTip = tipPair('About the tools', 'One tool at a time. Groups decides who feeds the book, Grab pulls in newest photos, Pick photos is the by-hand work.');
    var tools = h('section', { class: 'card' },
      h('div', { class: 'row' }, h('h3', { text: 'Book tools' }), toolsTip.btn),
      toolsTip.text);
    var seg = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Book tools' });
    [['groups', 'Groups'], ['grab', 'Grab'], ['pick', 'Pick photos']].forEach(function (t) {
      seg.appendChild(h('button', { type: 'button', class: 'seg-b' + (toolTab === t[0] ? ' on' : ''), text: t[1], on: { click: function () { toolTab = t[0]; OA.rerender(); } } }));
    });
    if (!artists.length) {
      tools.appendChild(h('p', { class: 'note', text: 'Add an artist first, on the Artists tab. Their photos will show up here.' }));
    } else {
      tools.appendChild(seg);
      if (toolTab === 'groups') tools.appendChild(groupsPanel());
      if (toolTab === 'grab') tools.appendChild(grabPanel());
      if (toolTab === 'pick') tools.appendChild(pickPanel());
    }
    root.appendChild(tools);
    return root;

    /* ----- Groups: who feeds the book ----- */
    function groupsPanel() {
      var panel = h('div', { style: 'margin-top:12px' });
      var gt = tipPair('About groups', 'Whoever is switched on feeds the book when nobody has picked photos by hand.');
      panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'hp-ptitle', text: 'Groups in the book' }), gt.btn));
      panel.appendChild(gt.text);
      if (livePicks.length) panel.appendChild(h('p', { class: 'note', text: 'Your picks are showing, so the book is not drawing from the groups right now.' }));
      artists.forEach(function (a) {
        var on = isOn(a);
        var sw = h('button', { type: 'button', class: 'hp-sw' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(on), 'aria-label': a.name + ' in the book' });
        var row = h('div', { class: 'hp-grow' + (on ? '' : ' off'), on: { click: function () { setGroup(a, !isOn(a)); } } },
          h('div', { class: 'hp-gt' },
            h('div', { class: 'hp-gname', text: a.name }),
            h('div', { class: 'hp-gc', text: ownPhotos(a).length + ' photos · ' + (on ? 'in the book' : 'not in the book') })),
          sw);
        panel.appendChild(row);
      });
      return panel;
    }
    function setGroup(a, want) {
      var cur = onSlugs(), i = cur.indexOf(a.slug);
      if (want && i < 0) cur.push(a.slug);
      if (!want && i >= 0) cur.splice(i, 1);
      var all = artists.map(function (x) { return x.slug; });
      site.homeGroups = (cur.length === all.length && all.every(function (s) { return cur.indexOf(s) >= 0; })) ? null : cur;
      commit();
    }

    /* ----- Grab: newest photos by count, with a preview ----- */
    function grabCounts() {
      if (!gCounts) { gCounts = { all: 5 }; artists.forEach(function (a) { gCounts[a.slug] = 0; }); }
      artists.forEach(function (a) { if (gCounts[a.slug] == null) gCounts[a.slug] = 0; });
      if (gCounts.all == null) gCounts.all = 0;
      return gCounts;
    }
    function grabPlan() {
      var counts = grabCounts();
      var pickedSet = {};
      picks.forEach(function (p) { pickedSet[p.src] = 1; });
      var plan = [], inPlan = {}, room = MAX - livePicks.length;
      function take(p) { if (p && !pickedSet[p.src] && !inPlan[p.src] && plan.length < room) { inPlan[p.src] = 1; plan.push({ src: p.src, cap: p.cap || '' }); } }
      artists.forEach(function (a) {
        var want = counts[a.slug] || 0;
        if (!want) return;
        var got = 0;
        ownPhotos(a).forEach(function (p) { if (got < want) { var b = plan.length; take(p); if (plan.length > b) got++; } });
        if (got < want) {
          var lists = artists.map(ownPhotos), i = 0;
          while (got < want && lists.some(function (l) { return i < l.length; })) {
            lists.forEach(function (l) { if (got < want) { var b = plan.length; take(l[i]); if (plan.length > b) got++; } });
            i++;
          }
        }
      });
      var spread = counts.all || 0;
      if (spread) {
        var lists2 = artists.map(ownPhotos), i2 = 0, got2 = 0;
        while (got2 < spread && lists2.some(function (l) { return i2 < l.length; })) {
          lists2.forEach(function (l) { if (got2 < spread) { var b = plan.length; take(l[i2]); if (plan.length > b) got2++; } });
          i2++;
        }
      }
      return plan;
    }
    function grabPanel() {
      var counts = grabCounts();
      var panel = h('div', { style: 'margin-top:12px' });
      var gt = tipPair('About grab', 'Stacks onto the picks; what is already picked stays put. If an artist runs short, the rest tops up from the other artists’ newest. The preview shows exactly which photos would come in, in the order they would land.');
      panel.appendChild(h('div', { class: 'row' }, h('span', { class: 'hp-ptitle', text: 'Grab recent photos' }), gt.btn));
      panel.appendChild(gt.text);
      var chips = h('div', { class: 'hp-chips' });
      function chip(key, label, wide) {
        var c = h('div', { class: 'hp-chip' + (wide ? ' wide' : '') + (counts[key] > 0 ? ' on' : '') });
        var minus = h('button', { type: 'button', class: 'hp-step', text: '−', 'aria-label': 'One less from ' + label, on: { click: function () { counts[key] = Math.max(0, (counts[key] || 0) - 1); OA.rerender(); } } });
        if (!counts[key]) minus.disabled = true;
        var plus = h('button', { type: 'button', class: 'hp-step', text: '+', 'aria-label': 'One more from ' + label, on: { click: function () { counts[key] = Math.min(MAX, (counts[key] || 0) + 1); OA.rerender(); } } });
        if (counts[key] >= MAX) plus.disabled = true;
        c.appendChild(h('span', { class: 'hp-cn', text: label }));
        c.appendChild(minus);
        c.appendChild(h('span', { class: 'hp-cnt', text: String(counts[key] || 0) }));
        c.appendChild(plus);
        return c;
      }
      artists.forEach(function (a) { chips.appendChild(chip(a.slug, OA.nick(a), false)); });
      chips.appendChild(chip('all', 'Spread across everyone', true));
      panel.appendChild(chips);
      var plan = grabPlan();
      var total = counts.all || 0;
      artists.forEach(function (a) { total += counts[a.slug] || 0; });
      var parts = [];
      artists.forEach(function (a) { if (counts[a.slug]) parts.push(counts[a.slug] + ' from ' + OA.nick(a)); });
      if (counts.all) parts.push(counts.all + ' spread across everyone');
      var tallyTxt = 'That grabs ' + plan.length + (plan.length === 1 ? ' photo' : ' photos') + ': ' + parts.join(', ') + '.';
      if (plan.length < total) {
        var room = MAX - livePicks.length;
        tallyTxt += room <= 0 ? ' The book is full.' : (plan.length >= room ? ' The book only has room for ' + room + ' more.' : ' Only ' + plan.length + ' unpicked ' + (plan.length === 1 ? 'photo is' : 'photos are') + ' left to grab.');
      }
      panel.appendChild(h('p', { class: 'note', style: 'margin:10px 0', text: !total ? 'Tap + on an artist first, to say how many to grab.' : tallyTxt }));
      if (plan.length) {
        var prev = h('div', { class: 'hp-gprev' });
        prev.appendChild(h('span', { class: 'hp-glab', text: 'These come in, in this order:' }));
        plan.forEach(function (p, i) {
          var w = bySrc[p.src];
          var th = h('div', { class: 'hp-gth' }, OA.img.el(p.src, p.cap || 'Portfolio photo', ''));
          th.appendChild(h('span', { class: 'hp-gn', text: String(i + 1) }));
          if (w) th.appendChild(h('span', { class: 'hp-ga', text: OA.nick(w.a) }));
          prev.appendChild(th);
        });
        panel.appendChild(prev);
      }
      panel.appendChild(ui.btn('Grab them', function () {
        if (!lockOk()) return;
        if (!total) { ui.fail('Tap + on an artist first, to say how many to grab.'); return; }
        var fresh = grabPlan();
        if (!fresh.length) { ui.fail(livePicks.length >= MAX ? 'The book is already full (' + MAX + '). Remove some first.' : 'Those photos are already in the book.'); return; }
        fresh.forEach(function (p) { picks.push({ src: p.src, cap: p.cap || '' }); });
        gCounts = { all: 0 };
        commit();
        ui.toast('Grabbed ' + fresh.length + (fresh.length === 1 ? ' photo' : ' photos') + ' for the home page.');
      }, 'primary'));
      return panel;
    }

    /* ----- Pick photos: the picks list and the library ----- */
    function pickPanel() {
      var panel = h('div', { style: 'margin-top:12px' });
      var head = h('div', { class: 'row' }, h('span', { class: 'hp-ptitle', text: 'Picked for the home page (' + bookItems.length + ' of ' + MAX + ')' }));
      if (auto) head.appendChild(ui.chip('Automatic'));
      var pt = tipPair('About the picks', 'The number on each photo is its place in the book. The By artist and Newest first views only rearrange this list on screen; the book order is what ships.');
      head.appendChild(pt.btn);
      panel.appendChild(head);
      panel.appendChild(pt.text);
      panel.appendChild(h('p', { class: 'note', text: auto ? 'Filling itself from the groups that are switched on.' : 'Views rearrange this list on screen only; the book order is what ships.' }));
      var segRow = h('div', { class: 'row' });
      var seg2 = h('div', { class: 'seg', 'aria-label': 'How to arrange the picks' });
      [['book', 'Book order'], ['artist', 'By artist'], ['new', 'Newest first']].forEach(function (m) {
        seg2.appendChild(h('button', { type: 'button', class: 'seg-b' + (picksMode === m[0] ? ' on' : ''), text: m[1], on: { click: function () { picksMode = m[0]; picksPage = 0; OA.rerender(); } } }));
      });
      segRow.appendChild(seg2);
      if (picks.length) segRow.appendChild(ui.btn('Remove all', function () { if (!lockOk()) return; site.homePhotos = []; picksPage = 0; commit(); }, 'small quiet'));
      panel.appendChild(segRow);
      renderPickList(panel);
      var lt = tipPair('About the library', 'Grouped, and closed until you open one. Artist groups show eight at a time with a Show more. A photo that is in the book leaves its group until you remove it.');
      panel.appendChild(h('div', { class: 'row', style: 'margin-top:20px' }, h('span', { class: 'hp-ptitle', text: 'Photo library' }), lt.btn));
      panel.appendChild(lt.text);
      renderLibrary(panel);
      return panel;
    }
    function pickItems() {
      return bookItems.map(function (p, i) { return { p: p, slot: i + 1, pi: auto ? -1 : (p.pi != null ? p.pi : i) }; });
    }
    function renderDead(panel) {
      if (!deadPicks.length) return;
      panel.appendChild(h('p', { class: 'note', style: 'margin-top:16px', text: 'Still saved as picks, but not in the book while the photo or the artist is off the site:' }));
      var wrap = h('div', {});
      deadPicks.forEach(function (it) {
        var p = it.p, w = bySrc[p.src];
        var row = h('div', { class: 'hp-prow' });
        row.appendChild(OA.img.el(p.src, p.cap || 'Home page photo', 'hp-prowimg'));
        var cap = h('span', { class: 'hp-prowcap', text: (p.cap || (w ? 'Photo by ' + OA.nick(w.a) : 'Home page photo')) + ' ' });
        cap.appendChild(ui.chip('Not on the site right now', 'warn'));
        row.appendChild(cap);
        if (!auto) row.appendChild(ui.btn('Remove', function () { if (!lockOk()) return; picks.splice(it.pi, 1); commit(); }, 'small quiet'));
        wrap.appendChild(row);
      });
      panel.appendChild(wrap);
    }
    function renderPickList(panel) {
      var items = pickItems();
      var wide = window.innerWidth >= 860;
      photosWide = wide;
      if (picksMode === 'artist') {
        artists.forEach(function (a) {
          var mine = items.filter(function (it) { var w = bySrc[it.p.src]; return w && w.a.slug === a.slug; });
          if (!mine.length) return;
          panel.appendChild(h('div', { class: 'hp-ghead' },
            h('span', { style: 'flex:1', text: a.name + ' ' }),
            h('span', { class: 'note', text: '· ' + mine.length + (mine.length === 1 ? ' photo' : ' photos') })));
          if (wide) panel.appendChild(pickTiles(mine, false));
          else panel.appendChild(pickRows(mine, false, false));
        });
        renderDead(panel);
        return;
      }
      var ordered = items;
      if (picksMode === 'new') ordered = items.slice().sort(function (x, y) { return (y.p.d || '') < (x.p.d || '') ? -1 : (y.p.d || '') > (x.p.d || '') ? 1 : x.slot - y.slot; });
      if (wide) panel.appendChild(pickTiles(ordered, picksMode === 'book'));
      else panel.appendChild(pickRows(ordered, true, picksMode === 'book'));
      renderDead(panel);
    }
    function pickTiles(items, canDrag) {
      var grid = h('div', { class: 'hp-pgrid' });
      var dragI = null;
      items.forEach(function (it) {
        var p = it.p, w = bySrc[p.src];
        var t = h('article', { class: 'hp-ptile' });
        if (!auto && canDrag) t.draggable = true;
        var im = h('div', { class: 'hp-pimg' }, OA.img.el(p.src, p.cap || 'Home page photo', ''));
        im.appendChild(h('span', { class: 'hp-num', text: String(it.slot) }));
        t.appendChild(im);
        t.appendChild(h('div', { class: 'hp-pcap', text: p.cap || (w ? 'Photo by ' + OA.nick(w.a) : 'Home page photo') }));
        if (p.d) t.appendChild(h('div', { class: 'hp-pdate', text: fmtPhotoDate(p.d) }));
        if (!auto) {
          t.appendChild(ui.btn('Remove', function () { if (!lockOk()) return; picks.splice(it.pi, 1); commit(); }, 'small quiet'));
          if (canDrag) {
            t.addEventListener('dragstart', function (e) { dragI = it.pi; t.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', String(it.pi)); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* some browsers need this wrapped */ } });
            t.addEventListener('dragend', function () { dragI = null; t.classList.remove('dragging'); });
            t.addEventListener('dragover', function (e) { if (dragI !== null && dragI !== it.pi) e.preventDefault(); });
            t.addEventListener('drop', function (e) { e.preventDefault(); if (dragI !== null && dragI !== it.pi) { act.moveHomePhoto(dragI, it.pi); OA.updateChrome(); OA.rerender(); } });
          }
        }
        grid.appendChild(t);
      });
      return grid;
    }
    function pickRows(items, paged, canReorder) {
      var wrap = h('div', {});
      var pages = 1, shown = items;
      if (paged) {
        pages = Math.max(1, Math.ceil(items.length / 5));
        if (picksPage >= pages) picksPage = pages - 1;
        if (picksPage < 0) picksPage = 0;
        shown = items.slice(picksPage * 5, picksPage * 5 + 5);
      }
      var dragI = null;
      shown.forEach(function (it) {
        var p = it.p, w = bySrc[p.src];
        var row = h('div', { class: 'hp-prow' });
        if (!auto && canReorder) {
          row.draggable = true;
          row.appendChild(h('span', { class: 'hp-hnd', text: '≡' }));
        }
        row.appendChild(OA.img.el(p.src, p.cap || 'Home page photo', 'hp-prowimg'));
        var cap = h('span', { class: 'hp-prowcap', text: it.slot + '. ' + (p.cap || (w ? 'Photo by ' + OA.nick(w.a) : 'Home page photo')) });
        if (p.d) cap.appendChild(h('small', { text: fmtPhotoDate(p.d) }));
        row.appendChild(cap);
        if (!auto) {
          if (canReorder) {
            row.appendChild(ui.btn('↑', function () { act.moveHomePhotoBy(it.pi, -1); OA.updateChrome(); OA.rerender(); }, 'small quiet'));
            row.appendChild(ui.btn('↓', function () { act.moveHomePhotoBy(it.pi, 1); OA.updateChrome(); OA.rerender(); }, 'small quiet'));
          }
          row.appendChild(ui.btn('Remove', function () { if (!lockOk()) return; picks.splice(it.pi, 1); commit(); }, 'small quiet'));
          if (canReorder) {
            row.addEventListener('dragstart', function (e) { dragI = it.pi; row.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', String(it.pi)); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* some browsers need this wrapped */ } });
            row.addEventListener('dragend', function () { dragI = null; row.classList.remove('dragging'); });
            row.addEventListener('dragover', function (e) { if (dragI !== null && dragI !== it.pi) e.preventDefault(); });
            row.addEventListener('drop', function (e) { e.preventDefault(); if (dragI !== null && dragI !== it.pi) { act.moveHomePhoto(dragI, it.pi); OA.updateChrome(); OA.rerender(); } });
          }
        }
        wrap.appendChild(row);
      });
      if (paged && pages > 1) {
        var pg = h('div', { class: 'hp-pager' });
        var pv = ui.btn('‹ Prev', function () { picksPage--; OA.rerender(); }, 'small quiet'); if (!picksPage) pv.disabled = true;
        var nx = ui.btn('Next ›', function () { picksPage++; OA.rerender(); }, 'small quiet'); if (picksPage >= pages - 1) nx.disabled = true;
        pg.appendChild(pv);
        pg.appendChild(h('span', { class: 'note', text: 'Page ' + (picksPage + 1) + ' of ' + pages }));
        pg.appendChild(nx);
        wrap.appendChild(pg);
      }
      return wrap;
    }

    /* ----- the library: grouped, closed until opened ----- */
    function chevEl(open) {
      var c = h('span', { class: 'hp-chev' + (open ? ' open' : '') });
      c.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
      return c;
    }
    function libTile(p, showName) {
      var t = h('article', { class: 'hp-tile' });
      var wrap = h('div', { class: 'hp-timg' }, OA.img.el(p.src, p.cap || 'Portfolio photo', ''));
      if (showName) { var w = bySrc[p.src]; if (w) wrap.appendChild(h('span', { class: 'hp-pill', text: OA.nick(w.a) })); }
      var add = h('button', { type: 'button', class: 'hp-addbtn', text: '+', title: 'Add this photo', 'aria-label': 'Add this photo', on: { click: function () {
        if (!lockOk()) return;
        if (livePicks.length >= MAX) { ui.fail('That is the most the home page book can hold (' + MAX + '). Remove one first.'); return; }
        picks.push({ src: p.src, cap: p.cap || '' });
        commit();
      } } });
      wrap.appendChild(add);
      t.appendChild(wrap);
      return t;
    }
    function renderLibrary(panel) {
      var pickedSet = {};
      picks.forEach(function (p) { pickedSet[p.src] = 1; });
      var allPool = OA.recentPicks(site, 9999, '');
      var groups = [{ key: 'new', title: 'Newest photos', count: 'Latest 12 across everyone', photos: allPool.filter(function (p) { return !pickedSet[p.src]; }).slice(0, 12), mixed: true }];
      artists.forEach(function (a) {
        var own = ownPhotos(a);
        groups.push({ key: a.slug, title: a.name, count: own.length + (own.length === 1 ? ' photo' : ' photos'), total: own.length, photos: own.filter(function (p) { return !pickedSet[p.src]; }), mixed: false, slug: a.slug });
      });
      var anyPhotos = groups.some(function (g) { return g.photos.length; }) || artists.some(function (a) { return ownPhotos(a).length; });
      if (!anyPhotos) { panel.appendChild(h('p', { class: 'note', text: 'No artist photos are on the website yet. Add photos on an artist’s page first.' })); return; }
      groups.forEach(function (g) {
        var open = libOpen === g.key;
        var box = h('div', { class: 'hp-lgroup' });
        var head = h('div', { class: 'hp-lhead', tabindex: '0', role: 'button', 'aria-expanded': String(open) });
        head.appendChild(chevEl(open));
        head.appendChild(h('span', { class: 'hp-lt', text: g.title }));
        if (g.slug) {
          var mine = picks.filter(function (x) { var w = bySrc[x.src]; return w && w.a.slug === g.slug; }).length;
          if (mine > 0) head.appendChild(ui.btn('Remove all', function (e) {
            if (e && e.stopPropagation) e.stopPropagation();
            if (!lockOk()) return;
            site.homePhotos = picks.filter(function (x) { var w = bySrc[x.src]; return !(w && w.a.slug === g.slug); });
            commit();
          }, 'small quiet'));
        }
        head.appendChild(h('span', { class: 'hp-lc', text: g.count }));
        head.addEventListener('click', function () { libOpen = open ? '' : g.key; OA.rerender(); });
        head.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); libOpen = open ? '' : g.key; OA.rerender(); } });
        box.appendChild(head);
        if (open) {
          var body = h('div', { class: 'hp-lbody' });
          if (!g.photos.length) {
            body.appendChild(h('p', { class: 'note', text: 'Everything in this group is already in the book.' }));
          } else {
            var n = g.mixed ? g.photos.length : (libShown[g.key] || 8);
            var tiles = h('div', { class: 'hp-tiles' });
            g.photos.slice(0, n).forEach(function (p) { tiles.appendChild(libTile(p, g.mixed)); });
            body.appendChild(tiles);
            if (!g.mixed && g.photos.length > n) {
              var left = g.photos.length - n;
              body.appendChild(ui.btn('Show more · ' + left + ' left', function () { libShown[g.key] = n + 8; OA.rerender(); }, 'hp-showmore'));
            }
          }
          box.appendChild(body);
        }
        panel.appendChild(box);
      });
    }
  }

  /* Keep the picks layout honest when the window crosses the desktop
     breakpoint, the way the scratch design switched tiles and rows. */
  if (typeof window !== 'undefined' && !window.__hpResize) {
    window.__hpResize = true;
    window.addEventListener('resize', function () {
      var w = window.innerWidth >= 860;
      if (photosWide !== null && w !== photosWide) {
        photosWide = w;
        /* Only the photos view cares about the breakpoint; a resize on
           another view must never rerender it out from under typing. */
        if (document.querySelector('.hp-book') && OA.rerender) OA.rerender();
      }
    });
  }

  /* ---------- prices ---------- */
  function prices(site) {
    var root = h('div', {}), saved = h('div', { class: 'saved', 'aria-live': 'polite' });
    function save() { S.commit(); draftNote(saved, SAVED); OA.updateChrome(); }
    site.prices.forEach(function (g) {
      var card = h('section', { class: 'card narrow' }, h('h2', { text: g.group }));
      if (g.sample) {
        var ok = h('input', { type: 'checkbox' });
        ok.addEventListener('change', function () { if (ok.checked) { g.sample = false; save(); OA.rerender(); } });
        card.appendChild(h('div', { class: 'sample-warn' }, h('strong', { text: 'Sample prices.' }), h('span', { text: ' 717 Digital Studio put these in as placeholders. Replace them with the shop’s real prices before publishing.' }), h('label', { class: 'check' }, ok, h('span', { text: 'These prices are correct' }))));
      }
      var rows = h('div', { class: 'price-rows' });
      g.items.forEach(function (it, i) {
        var n = ui.input(it[0], { 'aria-label': 'Service' }), p = OA.moneyInput(it[1], { 'aria-label': 'Price', placeholder: '$80' });
        function upd() { var amt = OA.money(p.value); if (!n.value.trim() || !OA.moneyOk(p.value)) { draftNote(saved, 'Each price needs a name and an amount. Not saved.', true); return; } it[0] = n.value.trim(); it[1] = amt; save(); }
        n.addEventListener('change', upd); p.addEventListener('change', upd);
        rows.appendChild(h('div', { class: 'prow' }, n, p, ui.btn('Remove', function () { g.items.splice(i, 1); save(); OA.rerender(); }, 'small quiet')));
      });
      card.appendChild(rows);
      card.appendChild(ui.btn('Add a price', function () { g.items.push(['New item', '$0']); save(); OA.rerender(); }, 'small'));
      root.appendChild(card);
    });
    root.appendChild(saved);
    return root;
  }

  /* ---------- services ---------- */
  function services(site) {
    var saved = h('div', { class: 'saved', 'aria-live': 'polite' }), root = h('section', { class: 'card narrow' }, h('h2', { text: 'Services people can ask about' }), h('p', { class: 'note', text: 'These are the choices on the website’s request form.' }));
    function save() { S.commit(); draftNote(saved, SAVED); OA.updateChrome(); }
    site.services.forEach(function (sv, i) {
      var n = ui.input(sv.name, { 'aria-label': 'Name' }), b = ui.input(sv.blurb, { 'aria-label': 'Short description' }), fam = ui.select([['tattoo', 'Tattoo'], ['piercing', 'Piercing']], sv.family, { 'aria-label': 'Kind' });
      function upd() { if (!n.value.trim()) { draftNote(saved, 'A service needs a name. Not saved.', true); return; } sv.name = n.value.trim(); sv.blurb = b.value.trim(); sv.family = fam.value; save(); }
      [n, b, fam].forEach(function (x) { x.addEventListener('change', upd); });
      root.appendChild(h('div', { class: 'srow' }, fam, n, b, ui.btn('Remove', function () { site.services.splice(i, 1); save(); OA.rerender(); }, 'small quiet')));
    });
    root.appendChild(ui.btn('Add a service', function () { site.services.push({ id: OA.uid('sv'), family: 'tattoo', name: 'New service', blurb: '' }); save(); OA.rerender(); }, 'small'));
    root.appendChild(saved); return root;
  }

  /* ---------- policies ---------- */
  function policies(site) {
    var p = site.policies, saved = h('div', { class: 'saved', 'aria-live': 'polite' });
    var f = { deposit: ui.area(p.deposit, { rows: 3, maxlength: OA.LIMITS.policy }), age: ui.area(p.age, { rows: 3, maxlength: OA.LIMITS.policy, placeholder: 'e.g. Clients must be 18 or older with a valid photo ID.' }), aftercare: ui.area(p.aftercare, { rows: 4, maxlength: OA.LIMITS.policy, placeholder: 'A few lines on caring for a new tattoo or piercing.' }) };
    Object.keys(f).forEach(function (k) { f[k].addEventListener('change', function () { p[k] = f[k].value.trim(); if (k === 'deposit') OA.syncDepositFromPolicy(); S.commit(); draftNote(saved, SAVED); OA.updateChrome(); }); });
    return h('section', { class: 'card narrow' }, h('h2', { text: 'Policies on the site' }), h('p', { class: 'note', text: 'Shown on the Policies page and in the Good to know box on the homepage. Blank boxes do not show. Say only what the shop actually does. A blank line starts a new paragraph.' }), ui.field('Deposit', f.deposit, 'The amount in this text and the Deposit amount under Settings stay in sync. Change either one and the other follows, so the site never shows two different deposits.'), ui.field('Age and ID', f.age), ui.field('Aftercare', f.aftercare), saved);
  }

  /* ---------- reviews ---------- */
  function reviews(site) {
    var set = S.state.settings, page = h('div', {});

    /* The link is the hub: clients land on it to leave a review, texts fill {reviewLink} from it,
       and the website's reviews button points at it. One key (settings.reviewLink), edited here. */
    var linkSaved = h('div', { class: 'saved', 'aria-live': 'polite' });
    var linkIn = ui.input(set.reviewLink, { type: 'url', placeholder: 'https://g.page/r/...', 'aria-label': 'Google review link' });
    linkIn.addEventListener('change', function () {
      var v = linkIn.value.trim();
      if (v && !/^https:\/\/\S+\.\S+/.test(v)) { draftNote(linkSaved, 'The review link has to start with https://. Not saved.', true); return; }
      set.reviewLink = v;
      var m = /[?&]placeid=([\w-]+)/.exec(v); if (m) set.googlePlaceId = m[1];
      S.commit(); draftNote(linkSaved, SAVED); OA.updateChrome(); setTimeout(function () { OA.rerender(); }, 0);
    });
    var hub = h('section', { class: 'card narrow' }, h('h2', { text: 'Your Google review link' }),
      h('p', { class: 'note', text: 'This is where clients land to leave the shop a review. It fills the {reviewLink} blank in texts, and the “Read the reviews on Google” button on the website points at it too.' }),
      ui.field('Review link', linkIn, 'Find it in Google Search or Maps: open the shop’s Business Profile, choose “Ask for reviews”, and copy the link.'), linkSaved,
      h('div', { class: 'row' }, h('a', { class: 'btn', href: 'https://business.google.com/reviews', target: '_blank', rel: 'noopener', text: 'Read and reply on Google' }),
        h('span', { class: 'note', text: 'Replies happen on Google for now. Sign in there as the shop and every review is listed with a Reply button.' })));
    page.appendChild(hub);

    /* Ask for a review: the counter card (also the print target) plus the text version. */
    var ask = h('section', { class: 'card narrow counter-card' }, h('h2', { class: 'no-print', text: 'Ask for a review' }));
    if (set.reviewLink) {
      var qrHolder = h('div', { class: 'qr-spot' }), qr = OA.qr(set.reviewLink, 'QR code for the shop’s Google review page');
      if (qr) qrHolder.appendChild(qr);
      var askText = OA.compose('review', { name: '{first}' });
      var ta = ui.area(askText, { rows: 3, readonly: true, 'aria-label': 'Example review request text' });
      ask.appendChild(h('div', { class: 'counter-head' }, h('strong', { text: site.shop.name || site.shop.short || 'The shop' }), h('span', { text: 'Loved your ink? Review us on Google' })));
      ask.appendChild(qrHolder);
      ask.appendChild(h('p', { class: 'counter-url', text: set.reviewLink }));
      ask.appendChild(h('div', { class: 'no-print' }, h('p', { class: 'note', text: 'The text version, ready to send. The {first} blank fills in with the client’s name when you send it from a finished appointment.' }), ta,
        h('div', { class: 'row' }, ui.btn('Copy text', function () { ta.select(); if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(function () { ui.toast('Copied'); }, function () { document.execCommand('copy'); ui.toast('Copied'); }); else { document.execCommand('copy'); ui.toast('Copied'); } }, 'small'),
          ui.btn('Print counter card', function () { document.body.classList.add('pc-print'); var done = function () { document.body.classList.remove('pc-print'); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); setTimeout(done, 1500); window.print(); }, 'small quiet'))));
    } else {
      ask.appendChild(h('p', { class: 'note', text: 'Add the review link above and this card becomes a counter card: a QR code clients can scan on their way out, plus the text version to send after a session.' }));
    }
    page.appendChild(ask);

    /* Quotes: hand-picked, word for word, and now actually published to the site's proof section. */
    var root = h('section', { class: 'card narrow' }, h('h2', { text: 'Review quotes' })), saved = h('div', { class: 'saved', 'aria-live': 'polite' });
    root.appendChild(h('p', { class: 'note', text: 'These show on the website under the rating, up to 50. Only add reviews real people wrote, word for word, with their permission or from a public review. First name or initial only.' }));
    function save() { S.commit(); draftNote(saved, SAVED); OA.updateChrome(); }
    site.quotes.forEach(function (qt, i) {
      var t = ui.area(qt.text, { rows: 2, maxlength: 1600, 'aria-label': 'Review text' }), who = ui.input(qt.who, { maxlength: 40, 'aria-label': 'Who wrote it', placeholder: 'First name and initial' });
      function upd() { if (!t.value.trim()) { draftNote(saved, 'A review quote cannot be empty. Not saved.', true); return; } qt.text = t.value.trim(); qt.who = who.value.trim(); save(); }
      t.addEventListener('change', upd); who.addEventListener('change', upd);
      root.appendChild(h('div', { class: 'qrow' }, t, who, ui.btn('Remove', function () { site.quotes.splice(i, 1); save(); OA.rerender(); }, 'small quiet')));
    });
    if (!site.quotes.length) root.appendChild(ui.empty('No review quotes yet', 'Add a few from the shop’s Google or Facebook reviews. They appear on the website once published.'));
    if (site.quotes.length < 50) root.appendChild(ui.btn('Add a review quote', function () { site.quotes.push({ id: OA.uid('q'), text: 'New review', who: '' }); save(); OA.rerender(); }, 'small'));
    root.appendChild(saved);
    page.appendChild(root);

    page.appendChild(h('p', { class: 'note', text: 'The star rating and the review count on the website come from Google itself. Once the Google connection is set up at launch they refresh on their own, so there is nothing to type in here.' }));
    return page;
  }

  /* ---------- publish ---------- */
  function publish() {
    var root = h('div', {}), ch = OA.pendingChanges(), bl = OA.publishBlockers(), blLive = OA.liveBlockers(), blOther = bl.filter(function (b) { return blLive.indexOf(b) < 0; }), owner = OA.role.kind === 'owner';
    var pub = S.state.published;
    root.appendChild(h('p', { class: 'sub', text: 'Last published ' + OA.fmtStamp(pub.at) + ' by ' + pub.by + '.' }));
    if (OA.livePull) {
      var drift = h('section', { class: 'card' },
        h('h2', { text: 'The live website is newer than this portal' }),
        h('p', { text: 'The website was published again on ' + OA.fmtStamp(OA.livePull.at) + ', from another browser, and this portal still holds the older artists and photos. Publishing from here would put the old copy back over them.' }));
      if (owner) {
        drift.appendChild(h('div', { class: 'row' }, ui.btn('Pull the live copy in', function () {
          var keptOn = OA.pullKeptOnCount ? OA.pullKeptOnCount(OA.livePull.content, OA.livePull.site, (S.state.published || {}).site) : 0;
          ui.confirm('Replace this draft with the live copy?', 'Your unpublished changes here are replaced by what is on the website now.' + (keptOn ? ' ' + keptOn + (keptOn === 1 ? ' photo' : ' photos') + ' you switched on but haven\'t published will stay in the draft.' : '') + ' Requests, appointments and clients are not touched.', 'Pull it in', false).then(function (ok) {
            if (!ok) return;
            OA.applyLivePull().then(function (done) {
              if (done === true) { ui.toast('Pulled the live copy in. This portal now matches the website.'); OA.rerender(); }
              else if (done === 'backup') ui.fail('This browser couldn\'t save a backup, so nothing was pulled in. Free up space or try another browser.');
              else ui.fail('The live website could not be reached, so nothing was pulled in. Check the connection, then try again.');
            });
          });
        }, 'primary')));
      } else {
        drift.appendChild(h('p', { class: 'note', text: 'Only the shop owner can pull the live copy in.' }));
      }
      root.appendChild(drift);
    }
    if (OA.liveCheckFailed) root.appendChild(h('p', { class: 'note', text: 'The live website could not be checked at sign-in, so this portal may be behind it. Publishing checks again and will not go ahead blind.' }));
    if (!ch.length) root.appendChild(ui.empty('Nothing waiting to publish', 'The live site matches the draft. Changes you make on the other Site tabs and on Artists appear here first.'));
    else {
      var by = {}, order = [];
      ch.forEach(function (c) { if (!by[c.area]) { by[c.area] = []; order.push(c.area); } by[c.area].push(c); });
      var card = h('section', { class: 'card' }, h('h2', { text: OA.plural(ch.length, 'change') + ' waiting' }));
      order.forEach(function (area) {
        var ul = h('ul', { class: 'diff' }); by[area].forEach(function (c) { ul.appendChild(h('li', { text: c.text })); });
        card.appendChild(h('div', { class: 'diff-group' }, h('div', { class: 'dg-title' }, h('h3', { text: area }), owner ? ui.btn('Discard these', function () {
          ui.confirm('Discard ' + area.toLowerCase() + ' changes?', 'The draft goes back to what is live. This cannot be undone.', 'Discard', true).then(function (ok) { if (ok) { act.discard(by[area][0].key); ui.toast(area + ' changes discarded'); OA.rerender(); } });
        }, 'small quiet') : null), ul));
      });
      if (blLive.length) card.appendChild(h('div', { class: 'blockers', role: 'alert' }, h('strong', { text: 'Fix these before publishing:' }), h('ul', {}, blLive.map(function (b) { return h('li', { text: b }); }))));
      if (blOther.length) card.appendChild(h('p', { class: 'note', text: 'Worth fixing, but not blocking this publish: ' + blOther.join(' ') }));
      var row = h('div', { class: 'row' });
      if (owner) {
        var btn = ui.btn('Publish ' + OA.plural(ch.length, 'change'), function () {
          btn.disabled = true;
          var me = window.OA_LOCK && OA_LOCK.user && OA_LOCK.user();
          act.publish(me && me.username ? me.username : 'Admin').then(function (r) {
            if (!r.ok) { btn.disabled = false; ui.fail(r.reason); return; }
            OA.gcImages && OA.gcImages();
            ui.toast('Published ' + OA.plural(r.count, 'change') + '. Your website now shows your changes.'); OA.rerender();
          });
        }, 'primary', blLive.length ? { disabled: 'disabled' } : {});
        row.appendChild(btn); row.appendChild(ui.btn('Discard everything', function () { ui.confirm('Discard all draft changes?', 'The draft goes back to what is live. This cannot be undone.', 'Discard all', true).then(function (ok) { if (ok) { act.discard(); ui.toast('Draft reset to the live version'); OA.rerender(); } }); }, 'quiet danger-quiet'));
      } else row.appendChild(h('p', { class: 'note', text: 'Only the shop owner can publish.' }));
      row.appendChild(OA.previewLink('btn'));
      card.appendChild(row);
      card.appendChild(h('p', { class: 'note', text: 'Publishing updates the website for everyone: the banner, announcements, hours, prices, services, phone, policies and artist details. Preview site changes opens the website with your draft changes in a new tab. Visitors never see a preview.' }));
      root.appendChild(card);
    }
    var hist = S.state.history;
    if (hist.length) {
      var ol = h('ol', { class: 'log wide' });
      hist.slice(0, 10).forEach(function (e) { ol.appendChild(h('li', {}, h('time', { text: OA.fmtStamp(e.at) }), h('span', {}, h('strong', { text: e.by + ' published ' + OA.plural(e.summary.length, 'change') + '. ' }), e.summary.slice(0, 4).join('; ') + (e.summary.length > 4 ? '; and ' + (e.summary.length - 4) + ' more' : '')))); });
      root.appendChild(ui.section('Publish history', ol));
    }
    return root;
  }

  OA.views.site = {
    title: function (p) { var t = TABS.filter(function (x) { return x[0] === (p[0] || 'hours'); })[0]; return 'Site: ' + (t ? t[1] : 'Hours and contact'); },
    render: function (parts) {
      var tab = parts[0] || 'hours', known = TABS.some(function (t) { return t[0] === tab; });
      var root = h('div', { class: 'page' }), n = OA.pendingChanges().length;
      root.appendChild(ui.pageHead('Site', 'What the public website says. Edit freely: nothing goes live until you publish.', [OA.previewLink('btn small')]));
      var sub = h('nav', { class: 'subtabs', 'aria-label': 'Site sections' });
      TABS.forEach(function (t) { sub.appendChild(ui.link(t[1] + (t[0] === 'publish' && n ? ' (' + n + ')' : ''), '#/site/' + t[0], 'subtab' + (tab === t[0] ? ' on' : ''))); });
      root.appendChild(sub);
      if (!known) { root.appendChild(ui.empty('That section does not exist', null, ui.link('Hours and contact', '#/site/hours', 'btn primary'))); return root; }
      var s = S.state.site, view = { hours: hours, banner: banner, announcements: announcements, photos: photos, prices: prices, services: services, policies: policies, reviews: reviews }[tab];
      root.appendChild(tab === 'publish' ? publish() : view(s));
      return root;
    }
  };
})();
