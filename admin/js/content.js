/* The public content format: what the portal publishes and the website reads.
   One shape for both the demo (kept in this browser) and the real site (served by the API later).
   It carries the banner, announcements, artists, policies, shop phone, hours, prices and services. */
(function () {
  'use strict';
  var OA = window.OA;

  OA.PUBLIC_KEY = 'oa2:published:v1';
  OA.PREVIEW_KEY = 'oa2:preview:v1';
  /* The demo website, relative to the portal. The real build points this at the shop's live address. */
  OA.LIVE_URL = '../index.html';
  OA.LIMITS = { policy: 800, artistName: 80, artistRole: 40, artistBio: 1500, bannerText: 140, annTitle: 80, annBody: 400, annLink: 300, annMax: 20, homeMax: 12 };
  OA.ANN_KINDS = [['notice', 'News'], ['closure', 'Closure'], ['special', 'Special']];

  var ISO = /^\d{4}-\d{2}-\d{2}$/;

  /* Saved data from before announcements existed gets an empty list, so nothing downstream has to ask. */
  /* The seed has each artist's links; an artist with only a handle gets that as an Instagram link. */
  OA.seedSocials = function (a) {
    var src = a.socials;
    if (!Array.isArray(src)) { var seed = (window.OA_SEED_SITE && window.OA_SEED_SITE.artists || []).filter(function (x) { return x.slug === a.slug; })[0]; src = seed && seed.socials; }
    if (!Array.isArray(src)) src = a.ig ? [{ p: 'Instagram', h: a.ig }] : [];
    return src.map(function (x, i) { return { id: x.id || 'so_' + a.slug + '_' + i, p: x.p, h: x.h }; });
  };

  /* Artist renames: the standing mechanism.
     When an artist is renamed, the public site and her photo files move to
     the new name on the server, but a roster saved before the rename still
     carries the old name and the old photo paths, and everything in the
     portal (appointments, requests, time off, artist sign-ins) is filed
     under her old roster key. Left alone, the next publish from such a
     browser would put the old name back, point her photos at files that
     moved, and publish her record under the old key, which the site's
     built-in roster no longer matches. One row per rename in the table
     below, and every browser's saved state converges the next time it
     loads: first the name and the moved photo paths are repaired, then
     the roster key itself and every record filed under it are re-keyed.

     Rows are keyed by roster key on purpose, never by page address: the
     address follows the artist's first name (OA.pageVar), so Lex's
     address is "alexis" while his key stays "lex", and Liv's is "olivia"
     while hers stays "liv". Deriving a re-key from names would break
     both. A row fires only while the old key is still in use and the new
     key is free; after that it is a no-op, so old rows are harmless.
     Publish history (st.history) and request logs are NOT rewritten:
     they keep the words they were written with, because they are the
     record of what happened then, not lookups. */
  var ARTIST_RENAMES = [
    { from: 'diana', to: 'dawlface', wasName: 'Diana', nowName: 'Dawlface' }
  ];

  function renameRef(s, row) {
    if (typeof s !== 'string') return s;
    var oldRef = 'portfolio/' + row.from + '/images/' + row.from + '-', newRef = 'portfolio/' + row.to + '/images/' + row.to + '-';
    var out = s.split(oldRef).join(newRef);
    /* Any other file under the artist's old folder (a portrait kept at the
       folder root, say) follows the folder even when its filename does not
       carry the standard prefix. */
    var oldDir = 'portfolio/' + row.from + '/', newDir = 'portfolio/' + row.to + '/';
    if (out.indexOf(oldDir) !== -1) out = out.split(oldDir).join(newDir);
    return out;
  }

  /* The name and photo repair for one rename row, on one site object.
     Only a record still in its pre-rename shape is touched. A record
     whose name was changed by hand keeps that name; its photo paths are
     still repaired, because the files moved either way. */
  function repairRenamedArtist(site, row) {
    if (!site || !Array.isArray(site.artists)) return;
    site.artists.forEach(function (a) {
      if (!a || a.slug !== row.from) return;
      /* The name and nick move only while they still read exactly as the
         old name; a hand-set name is kept. The photo paths are repaired
         either way, because the files moved either way. */
      if (a.name === row.wasName) a.name = row.nowName;
      if (a.nick === row.wasName) a.nick = row.nowName;
      a.portrait = renameRef(a.portrait, row);
      var work = ((site.portfolio || {})[a.slug] || []).slice();
      if (Array.isArray(a.work)) work = work.concat(a.work);
      work.forEach(function (w) {
        if (!w) return;
        w.src = renameRef(w.src, row);
        if (w.pair) { w.pair.a = renameRef(w.pair.a, row); w.pair.b = renameRef(w.pair.b, row); }
        /* Published copies carry the before/after pair as ba, not pair. */
        if (w.ba) { w.ba.a = renameRef(w.ba.a, row); w.ba.b = renameRef(w.ba.b, row); }
      });
    });
  }

  /* Move one site object's roster key: the artist record, her portfolio
     list, and the entry ids that were minted from the old key. If a
     portfolio list already sits under the new key (it should not, when
     no artist uses that key), the moved photos are merged in by src
     rather than overwriting anything. */
  function rekeySite(site, row) {
    if (!site || !Array.isArray(site.artists)) return;
    site.artists.forEach(function (a) {
      if (!a || a.slug !== row.from) return;
      a.slug = row.to;
      (a.socials || []).forEach(function (x) {
        if (x && typeof x.id === 'string' && x.id.indexOf('so_' + row.from + '_') === 0) x.id = 'so_' + row.to + '_' + x.id.slice(row.from.length + 4);
      });
    });
    var pf = site.portfolio || {};
    if (!Array.isArray(pf[row.from])) return;
    var moved = pf[row.from];
    delete pf[row.from];
    moved.forEach(function (w) {
      if (w && typeof w.id === 'string' && w.id.indexOf(row.from + '-') === 0) w.id = row.to + w.id.slice(row.from.length);
    });
    if (Array.isArray(pf[row.to])) {
      var seen = {};
      pf[row.to].forEach(function (w) { if (w) seen[w.src] = 1; });
      moved.forEach(function (w) { if (w && !seen[w.src]) pf[row.to].push(w); });
    } else pf[row.to] = moved;
  }

  /* One rename row against a whole saved state: repair, re-key both
     site copies (the draft and the published snapshot, which is a clone
     of the site, so its record and portfolio key follow), then re-file
     every record that names the artist by the old key. Counts never
     change; only the artist field on each record moves. */
  function rekeyArtist(st, row) {
    var site = st.site;
    if (!site || !Array.isArray(site.artists)) return;
    if (!site.artists.some(function (a) { return a && a.slug === row.from; })) return;
    if (site.artists.some(function (a) { return a && a.slug === row.to; })) return;
    var sites = [site, st.published && st.published.site];
    sites.forEach(function (s) { repairRenamedArtist(s, row); });
    sites.forEach(function (s) { rekeySite(s, row); });
    ['appts', 'requests', 'timeoff'].forEach(function (k) {
      if (!Array.isArray(st[k])) return;
      st[k].forEach(function (r) { if (r && r.artist === row.from) r.artist = row.to; });
    });
    /* Artist sign-ins are bound to the roster key, so the binding follows;
       a sign-in still labelled with the old name verbatim is relabelled,
       under the same guard as the artist record itself. A label someone
       set by hand is left alone. */
    if (Array.isArray(st.people)) st.people.forEach(function (p) {
      if (!p || p.artist !== row.from) return;
      p.artist = row.to;
      if (p.name === row.wasName) p.name = row.nowName;
    });
    /* Review quotes are prose, but a quote that names the artist by her
       old name reads wrong the day she renames (Brian, 2026-11-27), so a
       standalone old name in a quote's text follows the rename, in the
       draft, the published site copy, and the published payload. The
       attribution is never swept: it is a source line, and a person's
       name sitting in one (a reviewer, or someone the review mentions)
       must never be rewritten (Claude review, 2026-11-27). Quotes
       naming anyone else are untouched. */
    var sweepQuotes = function (quotes) {
      if (!Array.isArray(quotes)) return;
      var rx = new RegExp('\\b' + row.wasName + '\\b', 'g');
      quotes.forEach(function (q) {
        if (!q) return;
        if (typeof q.text === 'string') q.text = q.text.replace(rx, row.nowName);
      });
    };
    sites.forEach(function (s) { if (s) sweepQuotes(s.quotes); });
    if (st.published) sweepQuotes(st.published.quotes);
  }

  OA.migrate = function (st) {
    if (!st || !st.site) return st;
    [st.site, st.published && st.published.site].forEach(function (site) {
      if (site && Array.isArray(site.artists)) site.artists.forEach(function (a) { if (!Array.isArray(a.socials)) a.socials = OA.seedSocials(a); });
    });
    ARTIST_RENAMES.forEach(function (row) { rekeyArtist(st, row); });
    /* The Front desk role is retired (Brian, 2026-11-27): a person
       saved under it becomes an artist, so the word cannot linger in
       a stored list and trap the role picker (it displayed as Artist
       while the stored word stayed frontdesk, unchangeable). */
    if (Array.isArray(st.people)) st.people.forEach(function (pp) { if (pp.role === 'frontdesk') pp.role = 'artist'; });
    if (!Array.isArray(st.site.announcements)) st.site.announcements = [];
    if (st.published && st.published.site && !Array.isArray(st.published.site.announcements)) st.published.site.announcements = [];
    if (!Array.isArray(st.site.homePhotos)) st.site.homePhotos = [];
    if (st.published && st.published.site && !Array.isArray(st.published.site.homePhotos)) st.published.site.homePhotos = [];
    if (st.site.homeGroups !== null && !Array.isArray(st.site.homeGroups)) st.site.homeGroups = null;
    if (st.published && st.published.site && st.published.site.homeGroups !== null && !Array.isArray(st.published.site.homeGroups)) st.published.site.homeGroups = null;
    return st;
  };

  OA.httpsLink = function (s) {
    if (!s) return true;
    if (s.length > OA.LIMITS.annLink || /\s/.test(s)) return false;
    try { var u = new URL(s); return u.protocol === 'https:' && !!u.hostname; } catch (e) { return false; }
  };

  /* The first thing wrong with one announcement, in words the owner can act on. Empty string means fine. */
  OA.annProblem = function (a) {
    var L = OA.LIMITS;
    if (!String(a.title || '').trim()) return 'Add a title.';
    if (a.title.length > L.annTitle) return 'The title is over ' + L.annTitle + ' characters.';
    if (String(a.body || '').length > L.annBody) return 'The message is over ' + L.annBody + ' characters.';
    if (!OA.ANN_KINDS.some(function (k) { return k[0] === a.kind; })) return 'Pick what kind of announcement this is.';
    if (a.start && !ISO.test(a.start)) return 'The start date is not a date.';
    if (a.end && !ISO.test(a.end)) return 'The end date is not a date.';
    if (a.start && a.end && a.end < a.start) return 'It ends before it starts.';
    if (!OA.httpsLink(a.link || '')) return 'The link has to start with https:// and have no spaces.';
    return '';
  };

  /* Where an announcement stands on a given day: live, soon, or over. */
  OA.annStatus = function (a, today) {
    if (a.start && a.start > today) return 'soon';
    if (a.end && a.end < today) return 'over';
    return 'live';
  };

  /* The page variable an artist's profile lives at. It follows the artist's name, so a rename
     in the roster moves the page; the roster key (slug) stays put underneath and ties the
     record to its built-in photos. */
  OA.pageVar = function (a, taken) {
    var base = OA.slug(OA.first(a.name)) || 'artist', v = base, k = 2;
    while ((taken && taken[v]) || v === 'piercing' || v === 'roster' || v === 'dynamic') v = base + '-' + (k++);
    return v;
  };

  /* What the website needs to know about each artist, photo references included. Every
     reference must be a file on the site or a server URL: a browser-local pointer
     (idb:...) names a photo kept in one browser's own store, which no visitor can
     load, and the publish step refuses any payload still carrying one
     (OA.localPhotoRefusal below). */
  OA.artistsContent = function (site) {
    var taken = {};
    return (site.artists || []).map(function (a) {
      var socials = [];
      (a.socials || []).forEach(function (x) { var n = OA.socialNorm(x.p, x.h); if (n.ok) socials.push({ p: x.p, label: n.label, url: n.url }); });
      var v = OA.pageVar(a, taken); taken[v] = 1;
      /* A removed artist's page does not open, so their photos never
         travel: a browser-local pointer left on a removed record would
         otherwise refuse every publish, including unrelated changes. */
      var work = [];
      if (!a.removedAt) ((site.portfolio || {})[a.slug] || []).forEach(function (w) {
        if (!w || w.onSite === false || !w.src) return;
        var item = { src: w.src, cap: w.cap || '', date: w.date || '' };
        if (w.pair) item.ba = { a: w.pair.a || '', b: w.pair.b || '', acap: w.pair.acap || '', bcap: w.pair.bcap || '', title: w.cap || '', story: '' };
        work.push(item);
      });
      return { slug: v, key: a.slug, name: a.name, nick: OA.nick(a), role: a.role || '', bio: a.bio || '', visible: !!a.visible && !a.removedAt, socials: socials, photo: a.removedAt ? '' : (a.portrait || ''), work: work };
    });
  };

  /* 24h "17:00" to the site's "5:00 PM", and a display phone number to its +1 form. */
  function fmtTime(t) { var p = String(t).split(':'), h = +p[0], m = p[1] || '00', ap = h >= 12 ? 'PM' : 'AM'; h = h % 12; if (!h) h = 12; return h + ':' + m + ' ' + ap; }
  function e164(display) { var d = String(display || '').replace(/\D/g, ''); if (d.length === 10) return '+1' + d; if (d.length === 11 && d[0] === '1') return '+' + d; return ''; }

  OA.publicContent = function (site, at) {
    var b = site.banner || {};
    /* A pick publishes only while its photo is really on the site:
       still in the portfolio, switched on, and the artist shown and
       not removed. Anything else (the photo hidden or deleted, the
       artist hidden or removed) stays in the draft but leaves the
       book, and publishes again on its own if it comes back. */
    var liveSrcs = {};
    (site.artists || []).forEach(function (a) {
      if (!a || a.removedAt || !a.visible) return;
      ((site.portfolio || {})[a.slug] || []).forEach(function (w) { if (w && w.src && w.onSite !== false) liveSrcs[w.src] = 1; });
    });
    var out = {
      v: 1,
      at: at,
      artists: OA.artistsContent(site),
      policies: { deposit: String((site.policies || {}).deposit || '').trim(), age: String((site.policies || {}).age || '').trim(), aftercare: String((site.policies || {}).aftercare || '').trim() },
      banner: { on: !!b.on, text: String(b.text || ''), start: b.start || '', end: b.end || '' },
      announcements: (site.announcements || []).map(function (a) {
        return { id: a.id, kind: a.kind, title: a.title, body: a.body || '', link: a.link || '', start: a.start || '', end: a.end || '', pinned: !!a.pinned };
      }),
      homePhotos: (site.homePhotos || []).map(function (p) {
        return { src: String(p.src || ''), cap: String(p.cap || '') };
      }).filter(function (p) { return p.src && liveSrcs[p.src]; }),
      /* Which artists feed the book while nobody has picked photos: the
         slugs that are switched on. Null in the draft means all of them,
         and the field is then omitted below, like an empty picks list. */
      homeGroups: Array.isArray(site.homeGroups) ? site.homeGroups.map(function (s) { return String(s || ''); }).filter(function (s) { return s; }) : null,
      shop: { phone: String((site.shop || {}).phone || ''), phoneE164: e164((site.shop || {}).phone) },
      hours: (site.hours || []).map(function (x) {
        return [x.day, (x.open && x.close) ? fmtTime(x.open) + ' \u2013 ' + fmtTime(x.close) : null];
      }),
      prices: (site.prices || []).map(function (g) {
        return { group: g.group, sample: !!g.sample, items: (g.items || []).map(function (p) { return [String(p[0] || ''), String(p[1] || '')]; }) };
      }),
      services: (site.services || []).map(function (s) {
        return { id: s.id, family: s.family, name: s.name, blurb: s.blurb || '' };
      }),
      quotes: (site.quotes || []).slice(0, 50).map(function (q) {
        return { text: String(q.text || '').trim().slice(0, 1600), who: String(q.who || '').trim().slice(0, 40) };
      }).filter(function (q) { return q.text; }),
      reviewLink: String(((OA.store.state || {}).settings || {}).reviewLink || '')
    };
    if (!out.homePhotos.length) delete out.homePhotos;
    if (!Array.isArray(out.homeGroups)) delete out.homeGroups;
    return out;
  };

  /* Demo: the live copy is a key in this browser, which the public demo page reads. It is written, read back and compared,
     so "published" is never reported for a write that did not land. */
  OA.writeLive = function (content) {
    var json = JSON.stringify(content);
    try {
      localStorage.setItem(OA.PUBLIC_KEY, json);
      if (localStorage.getItem(OA.PUBLIC_KEY) !== json) return 'The live copy did not save. Nothing was published.';
    } catch (e) { return 'This browser would not keep the live copy, so nothing was published.'; }
    return '';
  };
  OA.clearLive = function () { try { localStorage.removeItem(OA.PUBLIC_KEY); localStorage.removeItem(OA.PREVIEW_KEY); } catch (e) { /* nothing to clear */ } };

  /* Browser-local photo pointers (idb:...) name a photo kept in one browser's
     own store: the file never reaches the server, so every other visitor's
     browser finds nothing and the photo shows as a blank. The names of the
     artists whose published record carries such a pointer, main photo or
     shown work, so a refusal can say whose photo needs re-picking. */
  OA.localPhotoArtists = function (content) {
    function local(ref) { return typeof ref === 'string' && ref.indexOf('idb:') === 0; }
    var out = [];
    ((content && content.artists) || []).forEach(function (a) {
      if (!a) return;
      var main = local(a.photo), workBad = false;
      (a.work || []).forEach(function (w) {
        if (!w) return;
        if (local(w.src)) workBad = true;
        if (w.ba && (local(w.ba.a) || local(w.ba.b))) workBad = true;
      });
      if (main || workBad) out.push({ name: a.name || a.nick || a.slug || 'An artist', main: main, work: workBad });
    });
    return out;
  };

  /* A copy of the payload with the free-text fields blanked: prose (a
     bio, a caption, a review quote) may legitimately quote anything,
     including the letters of a pointer, and must never trip the publish
     guard. Only fields that carry references are left standing. */
  function proseFreeCopy(content) {
    var c;
    try { c = JSON.parse(JSON.stringify(content || {})); } catch (e) { return {}; }
    (c.artists || []).forEach(function (a) {
      if (!a) return;
      a.name = ''; a.nick = ''; a.role = ''; a.bio = '';
      (a.socials || []).forEach(function (x) { if (x) { x.label = ''; x.url = ''; } });
      (a.work || []).forEach(function (w) {
        if (!w) return;
        w.cap = '';
        if (w.ba) { w.ba.acap = ''; w.ba.bcap = ''; w.ba.title = ''; w.ba.story = ''; }
      });
    });
    if (c.banner) c.banner.text = '';
    (c.announcements || []).forEach(function (a) { if (a) { a.title = ''; a.body = ''; } });
    if (c.policies) { c.policies.deposit = ''; c.policies.age = ''; c.policies.aftercare = ''; }
    (c.quotes || []).forEach(function (q) { if (q) { q.text = ''; q.who = ''; } });
    (c.services || []).forEach(function (s) { if (s) { s.name = ''; s.blurb = ''; } });
    (c.prices || []).forEach(function (g) { if (!g) return; g.group = ''; g.items = (g.items || []).map(function () { return ['', '']; }); });
    if (c.shop) c.shop.phone = '';
    return c;
  }

  /* The refusal for a payload still carrying a browser-local photo, or ''
     when the payload is clean and may be published. The refusal names
     each kind of photo that is bad (main photo, work photos, or both),
     because each is fixed a different way. A pointer anywhere outside
     the artist records is refused too, without a name; the catch-all
     scans the payload with prose blanked, so words someone typed can
     never block a publish, while a real reference still does. */
  OA.localPhotoRefusal = function (content) {
    var bad = OA.localPhotoArtists(content);
    if (bad.length) {
      var names = bad.map(function (x) { return x.name; }).join(' and ');
      var hasMain = bad.some(function (x) { return x.main; }), hasWork = bad.some(function (x) { return x.work; });
      var what, fix;
      if (hasMain && hasWork) {
        what = 'main photos and work photos are';
        fix = 'Pick the main photo again, and add the work photos again with the Add photos box, so they upload to the site library, then publish again.';
      } else if (hasMain) {
        what = 'main photo' + (bad.length > 1 ? 's are' : ' is');
        fix = 'Pick the photo again so it uploads to the site library, then publish again.';
      } else {
        what = 'photo' + (bad.length > 1 ? 's are' : ' is');
        fix = 'Add the photo again with the Add photos box, so it uploads to the site library, then publish again.';
      }
      return 'Not published: ' + names + '’s ' + what + ' only saved in this browser, so visitors would see a blank. ' + fix;
    }
    if (JSON.stringify(proseFreeCopy(content)).indexOf('idb:') !== -1) {
      return 'Not published: a photo in this update is only saved in this browser, so visitors would see a blank. Add that photo again with the Add photos box, so it goes to the site library, then publish again.';
    }
    return '';
  };

  /* The server copy: publishing also sends the content to the shop's server, so the
     public website can fetch it on any device, not just this browser. Resolves ''
     when the server stored it, or a sentence saying what went wrong. The local copy
     above stays as the fallback this browser reads. The portal's own session token
     rides along (Authorization: Bearer ...) and opens the server door on its own;
     the Access cookie still works where it exists. */
  OA.pushLive = function (content) {
    var refusal = OA.localPhotoRefusal(content);
    if (refusal) return Promise.resolve(refusal);
    var base = '';
    var m = document.querySelector('meta[name="gcal-api"]'), v = m ? (m.getAttribute('content') || '').trim() : '';
    if (v) base = v.replace(/\/+$/, '');
    else if (typeof location !== 'undefined' && location.hostname && location.hostname.indexOf('portal.') === 0) base = location.origin;
    if (!base) return Promise.resolve('No server address is set, so this update only lives in this browser.');
    var headers = { 'Content-Type': 'application/json' };
    var tok = (window.OA_LOCK && OA_LOCK.token) ? OA_LOCK.token() : '';
    if (tok) headers.Authorization = 'Bearer ' + tok;
    return fetch(base + '/content', { method: 'PUT', credentials: 'include', headers: headers, body: JSON.stringify(content) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (r.ok && j && j.ok) return '';
        if (r.status === 403 || (j && j.error === 'access_required')) return 'The server refused the update. Sign in to the portal first (the server door in Settings), then publish again.';
        if (r.ok) return 'The sign-in page answered instead of the server, so this update was not saved. Sign in to the portal first, then publish again.';
        return 'The server answered with an error (' + r.status + '), so visitors do not have this update yet.';
      });
    }, function () { return 'The server could not be reached, so visitors do not have this update yet. If this browser has not signed in to the portal yet, do that first, then publish again.'; });
  };

  /* ---------- pulling the live copy back in ----------
     Publishing is one-way, so a portal whose browser missed a publish
     (the artist was added on a phone, say, and this is the shop desktop)
     keeps showing the old roster and the old photos, and publishing from
     it would put the old copy back over the live site. The live payload
     is the truth: it carries every artist and every photo reference the
     server holds (the photos themselves live in the site library, R2).
     siteFromContent is publicContent read backwards: published fields
     are laid over the records already here, so anything only a portal
     knows (an artist's books, a photo's section, fields this build does
     not know about) survives the pull.

     Freshness is never judged by clocks. A portal's last-known payload
     is its own published snapshot run back through publicContent; the
     server has moved only when the live payload differs from that.
     The same check runs again inside publish, so a portal that fell
     behind after sign-in still cannot roll the site back. */

  /* A published social link read back into an editable handle. A full
     link is always accepted where a handle is, so anything that is not
     a plain profile address is kept whole rather than guessed at. */
  function hFromPublished(x) {
    if (!x || !x.url) return String((x && x.label) || '').replace(/^@/, '');
    var sp = OA.socialSpec ? OA.socialSpec(x.p) : null;
    if (sp && sp.keepPath) return x.url;
    if (x.p === 'Website') return x.url;
    var segs = x.url.split('/').filter(Boolean);
    return segs.length ? segs[segs.length - 1].replace(/^@/, '') : x.url;
  }

  /* The socials for one pulled artist. Where this browser already has
     a link whose published form is exactly the live one, the stored
     entry (id and handle as typed) is kept untouched; only links that
     are new or changed are read back from the published URL. */
  function socialsFromPublished(pa, old) {
    var oldList = (old && old.socials) || [];
    return (pa.socials || []).map(function (x, i) {
      var kept = null;
      oldList.forEach(function (o) {
        if (kept || !o || o.p !== x.p) return;
        var n = OA.socialNorm ? OA.socialNorm(o.p, o.h) : null;
        if (n && n.ok && n.url === x.url) kept = o;
      });
      if (kept) return kept;
      return { id: 'so_' + pa.key + '_' + i, p: x.p, h: hFromPublished(x) };
    });
  }

  /* "12:00 PM – 5:00 PM" back to the draft's 24-hour pair. Mirrors the
     seed reader in store.js; a day the payload leaves blank stays shut.
     A non-blank string this cannot read keeps the current day's hours
     (matched by day name) rather than inventing a closure the next
     publish would push to the site. */
  function parseHours(pair, curHours) {
    var day = pair ? pair[0] : '';
    function keep() {
      var old = (curHours || []).filter(function (x) { return x && x.day === day; })[0];
      return old ? { day: day, open: old.open, close: old.close } : { day: day, open: null, close: null };
    }
    if (!pair || !pair[1]) return { day: day, open: null, close: null };
    var m = String(pair[1]).match(/(\d+):(\d+)\s*(AM|PM)\s*\S+\s*(\d+):(\d+)\s*(AM|PM)/i);
    if (!m) return keep();
    function t(h, mi, ap) { h = +h % 12; if (/pm/i.test(ap)) h += 12; return OA.pad(h) + ':' + mi; }
    return { day: day, open: t(m[1], m[2], m[3]), close: t(m[4], m[5], m[6]) };
  }

  OA.siteFromContent = function (content, cur, pubSite) {
    cur = cur || {};
    var curByKey = {};
    (cur.artists || []).forEach(function (a) { if (a) curByKey[a.slug] = a; });
    var portfolio = {};
    var artists = (content.artists || []).map(function (pa) {
      var old = curByKey[pa.key] || {};
      var socials = socialsFromPublished(pa, old);
      var oldBySrc = {}, usedIds = {}, nextN = 1;
      ((cur.portfolio || {})[pa.key] || []).forEach(function (w) {
        if (!w) return;
        oldBySrc[w.src] = w;
        if (w.id) {
          usedIds[w.id] = 1;
          var m = /-(\d+)$/.exec(w.id);
          if (m) nextN = Math.max(nextN, +m[1] + 1);
        }
      });
      var seen = {};
      var work = (pa.work || []).map(function (w, i) {
        seen[w.src] = 1;
        /* A photo this browser already has keeps its record (id,
           section, date source, anything else on it); the published
           fields are laid over it. An id is minted only for a photo
           new here, above every id the artist already uses, and never
           one this pull already handed out: two photos sharing an id
           corrupt every by-id comparison downstream. */
        var oldW = oldBySrc[w.src] || {};
        var id = (oldW.id && !usedIds['used:' + oldW.id]) ? oldW.id : '';
        if (oldW.id) usedIds['used:' + oldW.id] = 1;
        if (!id) { do { id = pa.key + '-' + (nextN++); } while (usedIds[id] || usedIds['used:' + id]); }
        usedIds[id] = 1; usedIds['used:' + id] = 1;
        var item = Object.assign({}, oldW, { id: id, src: w.src, cap: w.cap || '', onSite: true, ord: (i + 1) * 10, date: w.date || '' });
        if (w.ba) item.pair = { a: w.ba.a || '', b: w.ba.b || '', acap: w.ba.acap || '', bcap: w.ba.bcap || '' };
        else delete item.pair;
        return item;
      });
      /* Photos the live payload does not carry and the last published
         copy does not carry either stay in the draft, on the site or
         off it: a photo switched off was never published, and a photo
         switched on but not yet published is in the same boat, and
         dropping either would lose it from the draft. A photo the
         published copy DOES carry but the payload lacks has come off
         the live site since; the pull follows the live site and lets
         it go. */
      var pubBySrc = {};
      (((pubSite || {}).portfolio || {})[pa.key] || []).forEach(function (w) { if (w && w.src) pubBySrc[w.src] = 1; });
      ((cur.portfolio || {})[pa.key] || []).forEach(function (w) {
        if (w && w.src && !seen[w.src] && !pubBySrc[w.src]) work.push(w);
      });
      /* An artist the payload shows with no work and no photo (a removed
         artist publishes exactly that shape, and so does a hidden one
         whose photos were cleared) keeps this browser's portfolio whole:
         rebuilding it from the payload would throw photos away that the
         owner may want back the day the artist returns. */
      if (!pa.visible && !(pa.work || []).length && !pa.photo && Array.isArray((cur.portfolio || {})[pa.key])) {
        portfolio[pa.key] = (cur.portfolio || {})[pa.key];
      } else {
        portfolio[pa.key] = work;
      }
      return Object.assign({}, old, {
        slug: pa.key, name: pa.name || '', role: pa.role || 'Tattoo',
        ig: OA.igOf(socials), socials: socials, bio: pa.bio || '',
        portrait: pa.photo || '',
        books: old.books || 'open', until: old.until || '', untilSample: !!old.untilSample,
        /* A hidden artist and a removed one publish the same shape
           (not visible, no photos). A record this browser already
           knows was removed stays removed; any other pulled artist in
           that shape is treated as hidden, off the site either way,
           and the owner can bring them back from here. */
        visible: !!pa.visible,
        removedAt: (!pa.visible && old.removedAt) ? old.removedAt : null
      });
    });
    var shop = {};
    Object.keys(cur.shop || {}).forEach(function (k) { shop[k] = cur.shop[k]; });
    if (content.shop && content.shop.phone) shop.phone = content.shop.phone;
    /* The payload's picks, plus any of this draft's picks that belong
       to a removed artist: publishing leaves those out of the book,
       so the payload never carries them, but they stay in the draft
       so they come back if the artist returns, and a pull must not
       lose them either. */
    var pulledPicks = null;
    if (Array.isArray(content.homePhotos)) {
      pulledPicks = content.homePhotos.map(function (p) {
        return { src: String((p && p.src) || ''), cap: String((p && p.cap) || '') };
      }).filter(function (p) { return p.src; });
    } else if (((pubSite || {}).homePhotos || []).length) {
      /* The serializer drops the field when the list is empty, so a
         missing field also means the picks were cleared on the live
         site, but only when this browser's last published copy had
         picks to clear. Otherwise the payload predates picked home
         photos and the field was never there to clear. */
      pulledPicks = [];
    }
    if (pulledPicks) {
      /* Keep this draft's dead picks (removed or hidden artist, photo
         switched off or deleted): publish leaves them out, so the
         payload never has them. A pick that is live in this draft, or
         that this browser last published live, is gone from the payload
         because someone took it off, so it is not kept. */
      var pickSeen = {}, liveHere = {}, pubLive = {};
      pulledPicks.forEach(function (p) { pickSeen[p.src] = 1; });
      (OA.publicContent(cur, Date.now()).homePhotos || []).forEach(function (p) { if (p && p.src) liveHere[p.src] = 1; });
      if (pubSite) (OA.publicContent(pubSite, Date.now()).homePhotos || []).forEach(function (p) { if (p && p.src) pubLive[p.src] = 1; });
      (cur.homePhotos || []).forEach(function (p) {
        if (p && p.src && !pickSeen[p.src] && !liveHere[p.src] && !pubLive[p.src]) { pickSeen[p.src] = 1; pulledPicks.push({ src: p.src, cap: p.cap || '' }); }
      });
    }
    return {
      shop: shop,
      hours: (content.hours && content.hours.length) ? content.hours.map(function (pair) { return parseHours(pair, cur.hours); }) : (cur.hours || []),
      banner: content.banner ? { on: !!content.banner.on, text: content.banner.text || '', start: content.banner.start || '', end: content.banner.end || '' } : (cur.banner || { on: false, text: '', start: '', end: '' }),
      announcements: (content.announcements || []).map(function (a) {
        return { id: a.id, kind: a.kind, title: a.title, body: a.body || '', link: a.link || '', start: a.start || '', end: a.end || '', pinned: !!a.pinned };
      }),
      /* pulledPicks is null only when the payload has no field and
         the published copy had no picks either (a payload from before
         picked home photos existed); then this browser's picks stay. */
      homePhotos: pulledPicks || (cur.homePhotos || []),
      /* A payload from before book groups existed has no field; null
         means every artist feeds the book, which is what the site did
         before groups, so an old payload changes nothing here. */
      homeGroups: Array.isArray(content.homeGroups) ? content.homeGroups.map(function (s) { return String(s || ''); }).filter(function (s) { return s; }) : null,
      policies: content.policies ? { deposit: content.policies.deposit || '', age: content.policies.age || '', aftercare: content.policies.aftercare || '' } : (cur.policies || { deposit: '', age: '', aftercare: '' }),
      services: (content.services || []).map(function (s) { return { id: s.id, family: s.family, name: s.name, blurb: s.blurb || '' }; }),
      prices: (content.prices || []).map(function (g) { return { group: g.group, sample: !!g.sample, items: (g.items || []).map(function (x) { return [String(x[0] || ''), String(x[1] || '')]; }) }; }),
      quotes: (content.quotes || []).map(function (q) { return { text: q.text || '', who: q.who || '' }; }),
      artists: artists,
      portfolio: portfolio
    };
  };

  /* How many switched-on photos a pull keeps only because this browser
     holds them unpublished, counted on the pulled site the same way
     siteFromContent kept them. The drift card names the count in its
     confirm, so the owner hears those photos survive the pull. */
  OA.pullKeptOnCount = function (content, pulledSite, pubSite) {
    var n = 0;
    (content.artists || []).forEach(function (pa) {
      var inPayload = {}, inPub = {};
      (pa.work || []).forEach(function (w) { if (w && w.src) inPayload[w.src] = 1; });
      (((pubSite || {}).portfolio || {})[pa.key] || []).forEach(function (w) { if (w && w.src) inPub[w.src] = 1; });
      (((pulledSite || {}).portfolio || {})[pa.key] || []).forEach(function (w) {
        if (w && w.src && w.onSite && !inPayload[w.src] && !inPub[w.src]) n++;
      });
    });
    return n;
  };

  /* The newest photos on the site, newest first, as home page picks:
     dated photos by their date, undated ones after them in the order
     they sit in each portfolio, artists in roster order. onlySlug
     limits the grab to one artist. A photo already picked once is
     never picked twice. */
  OA.recentPicks = function (site, n, onlySlug) {
    var rows = [];
    (site.artists || []).forEach(function (a, ai) {
      if (a.removedAt) return;
      if (onlySlug && a.slug !== onlySlug) return;
      (site.portfolio[a.slug] || []).forEach(function (p, pi) {
        if (!p.onSite || !p.src) return;
        var t = (p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) ? Date.parse(p.date) : NaN;
        rows.push({ src: p.src, cap: p.cap || '', t: isNaN(t) ? -1 : t, ai: ai, ord: p.ord || (pi + 1) * 10 });
      });
    });
    rows.sort(function (x, y) { return (y.t - x.t) || (x.ai - y.ai) || (x.ord - y.ord); });
    var seen = {}, out = [];
    rows.forEach(function (r) {
      if (seen[r.src] || out.length >= n) return;
      seen[r.src] = 1;
      out.push({ src: r.src, cap: r.cap });
    });
    return out;
  };

  /* Two payloads are the same when everything but the stamp matches.
     Keys are sorted before stringifying, so the answer never depends
     on the order the server happened to store them in. */
  function canonical(v) {
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canonical(v[k]); }).join(',') + '}';
    }
    return JSON.stringify(v);
  }
  OA.sameContent = function (a, b) {
    if (!a || !b) return false;
    var x = Object.assign({}, a), y = Object.assign({}, b);
    delete x.at; delete y.at;
    return canonical(x) === canonical(y);
  };

  /* What this browser last saw of the live site, as a payload: its
     published snapshot run back through the serializer, with the review
     link the snapshot itself recorded (the serializer reads the live
     settings, which may already carry an unpublished edit). */
  function lastKnownPayload(st) {
    if (!st || !st.published || !st.published.site) return null;
    var c = OA.publicContent(st.published.site, st.published.at || 0);
    c.reviewLink = st.published.reviewLink || '';
    return c;
  }

  /* The live payload, read from the same server publishing writes to.
     The read is public (it is what the website itself fetches), so it
     goes without credentials: a credentialed cross-origin read can be
     refused by CORS where a plain one is not. Null when there is no
     server address or the answer is not a payload. */
  OA.pullLive = function () {
    var base = '';
    if (OA.api && OA.api.base) base = OA.api.base();
    if (!base) {
      var m = document.querySelector('meta[name="gcal-api"]'), v = m ? (m.getAttribute('content') || '').trim() : '';
      if (v) base = v.replace(/\/+$/, '');
      else if (typeof location !== 'undefined' && location.hostname && location.hostname.indexOf('portal.') === 0) base = location.origin;
    }
    if (!base) return Promise.resolve(null);
    return fetch(base + '/content', { credentials: 'omit', cache: 'no-store' }).then(function (r) {
      return r.ok ? r.json() : null;
    }, function () { return null; }).then(function (j) {
      return (j && Array.isArray(j.artists)) ? j : null;
    });
  };

  /* The copy a pull replaces is kept as a dated backup, the last
     three, so a bad pull is recoverable from the browser itself. Each
     write is read back before it counts; a backup that did not land
     fails the pull, because pulling without one is not recoverable. */
  function savePrePullBackup(site) {
    var at = Date.now(), key = 'oa2:pre-pull-backup:' + at;
    var json = JSON.stringify({ at: at, site: site });
    try {
      localStorage.setItem(key, json);
      if (localStorage.getItem(key) !== json) return false;
    } catch (e) { return false; }
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('oa2:pre-pull-backup:') === 0) keys.push(k); }
      keys.sort();
      while (keys.length > 3) localStorage.removeItem(keys.shift());
    } catch (e) { /* pruning is housekeeping only; the backup itself landed */ }
    return true;
  }

  /* The published snapshot a pull leaves behind: the pulled site,
     minus the photos the pull kept that the live site does not hold.
     A photo switched on but never published stays in the draft, and
     the snapshot must not claim it, or the Publish tab stops listing
     it, the publish guard compares the live payload against one that
     never existed and refuses every publish, and the next pull drops
     the photo from the draft. Removed artists are the one exception:
     the pull keeps their portfolio whole, and the snapshot keeps it
     too, on the same reasoning. */
  function publishedSnapshot(content, pulled) {
    var snap = OA.clone(pulled);
    var inPayload = {};
    (content.artists || []).forEach(function (pa) {
      if (!pa || !pa.key) return;
      var set = {};
      (pa.work || []).forEach(function (w) { if (w && w.src) set[w.src] = 1; });
      inPayload[pa.key] = set;
    });
    /* A removed artist is the one exemption: the live site carries
       none of their photos by design, and the pull keeps their
       portfolio whole, so the snapshot keeps it too. A hidden artist
       is NOT exempt: their work still publishes, so a photo switched
       on for them is unpublished until it ships, like anyone's. */
    var removed = {};
    (pulled.artists || []).forEach(function (a) { if (a && a.removedAt) removed[a.slug] = 1; });
    Object.keys(snap.portfolio || {}).forEach(function (slug) {
      if (removed[slug]) return;
      var set = inPayload[slug] || {};
      snap.portfolio[slug] = (snap.portfolio[slug] || []).filter(function (w) {
        return !(w && w.onSite === true && !set[w.src]);
      });
    });
    return snap;
  }

  function applyPull(content, pulled) {
    var S = OA.store, st = S.state;
    OA.pullBackupFailed = false;
    if (!savePrePullBackup(st.site)) { OA.pullBackupFailed = true; return false; }
    st.site = pulled;
    st.published = { at: content.at, by: 'the live site', site: publishedSnapshot(content, pulled), reviewLink: content.reviewLink || '' };
    if (typeof content.reviewLink === 'string') st.settings.reviewLink = content.reviewLink;
    OA.writeLive(content);
    OA.livePull = null;
    OA.liveCheckFailed = false;
    S.save(); S.emit();
    return true;
  }

  /* Catch this portal up with the live site. Runs at sign-in. When the
     server has moved since this browser last saw it and the draft here
     has no unpublished changes, the live copy is pulled in on the spot
     ('pulled'), unless it drops an artist or the whole roster, which
     always waits for the owner ('drift'). When the draft does have
     changes, nothing is overwritten: the pull is stashed on OA.livePull
     and the Publish tab offers it. When the server still holds what
     this browser last published or pulled, the answer is 'current'
     whatever the draft holds. */
  OA.livePull = null;
  OA.liveCheckFailed = false;
  OA.syncLive = function () {
    var S = OA.store;
    if (!S || !S.state) return Promise.resolve('none');
    return OA.pullLive().then(function (content) {
      if (!content) { OA.liveCheckFailed = true; return 'none'; }
      OA.liveCheckFailed = false;
      var st = S.state;
      var pulled = OA.siteFromContent(content, st.site, (st.published || {}).site);
      if (!OA.diffSite(pulled, st.site).length) return 'current';
      var known = lastKnownPayload(st);
      if (known && OA.sameContent(known, content)) return 'current';
      var dropsArtist = (((st.published || {}).site || {}).artists || []).some(function (a) {
        return a && !content.artists.some(function (pa) { return pa && pa.key === a.slug; });
      });
      if (!OA.pendingChanges().length && content.artists.length && !dropsArtist) {
        if (applyPull(content, pulled)) return 'pulled';
        /* The pre-pull backup could not be written, so the pull waits
           for the owner like any other drift instead of going ahead
           with no way back. */
        OA.livePull = { at: content.at, content: content, site: pulled };
        return 'drift';
      }
      OA.livePull = { at: content.at, content: content, site: pulled };
      return 'drift';
    }).catch(function () { OA.liveCheckFailed = true; return 'error'; });
  };

  /* The pull the owner asked for on the Publish tab: fetched and
     rebuilt at click time, never the snapshot stashed at sign-in, so
     nothing published or uploaded since is lost to a stale copy. */
  OA.applyLivePull = function () {
    var S = OA.store;
    if (!S || !S.state) return Promise.resolve(false);
    return OA.pullLive().then(function (content) {
      if (!content) return false;
      if (applyPull(content, OA.siteFromContent(content, S.state.site, ((S.state.published || {}).site)))) return true;
      /* A pull that failed only because the backup could not be
         written says so, apart from a pull that never got the site. */
      return OA.pullBackupFailed ? 'backup' : false;
    }).catch(function () { return false; });
  };

  /* The publish-time guard: the reason publishing must not proceed, or
     '' when the live site still matches what this browser last saw.
     An unreachable server is a refusal too: publishing blind is how a
     stale portal rolls the site back. When the server has moved, the
     pull is stashed so the Publish tab can offer it. */
  OA.publishGuard = function () {
    var S = OA.store;
    if (!S || !S.state) return Promise.resolve('');
    return OA.pullLive().then(function (content) {
      if (!content) return 'The live website could not be checked, so nothing was published. Check the connection, then publish again.';
      var st = S.state, known = lastKnownPayload(st);
      if (known && OA.sameContent(known, content)) return '';
      OA.livePull = { at: content.at, content: content, site: OA.siteFromContent(content, st.site, (st.published || {}).site) };
      return 'The live website changed since this portal last saw it, probably a publish from another browser. Pull the live copy in (see the note on the Publish tab), then publish again.';
    }).catch(function () {
      return 'The live website could not be checked, so nothing was published. Check the connection, then publish again.';
    });
  };

  /* A preview is the draft, saved apart from the live copy, so looking never changes what visitors see. */
  OA.writePreview = function (content) {
    var json = JSON.stringify(content);
    try {
      localStorage.setItem(OA.PREVIEW_KEY, json);
      if (localStorage.getItem(OA.PREVIEW_KEY) !== json) return 'The preview did not save, so it was not opened.';
    } catch (e) { return 'This browser would not keep the preview, so it was not opened.'; }
    return '';
  };

  /* Links to the website. Real links, so they open in a new tab like any link and stay keyboard friendly. */
  OA.liveLink = function (cls) {
    return OA.h('a', { class: cls || 'btn small quiet', href: OA.LIVE_URL, target: '_blank', rel: 'noopener noreferrer', text: 'View live site', title: 'Opens the public website in a new tab' });
  };
  OA.previewLink = function (cls) {
    var a = OA.h('a', { class: cls || 'btn small', href: OA.LIVE_URL + '?preview=1', target: '_blank', rel: 'noopener noreferrer', text: 'Preview site changes', title: 'Opens the website in a new tab with your unpublished changes. Visitors do not see this.' });
    a.addEventListener('click', function (e) {
      var bad = OA.writePreview(OA.publicContent(OA.store.state.site, Date.now()));
      if (bad) { e.preventDefault(); OA.ui.fail(bad); }
    });
    return a;
  };
})();
