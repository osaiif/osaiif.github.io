(function () {
  var GUARDIAN_KEY = '8ebcb3a0-fa93-4174-b9b6-1966b300fe4f';
  var DAYS_BACK = 7;
  var MIN_ITEMS = 4;
  var OFF_SECTION = /^(politics|us-news|uk-news|uk|world|australia-news|society|law|business|money|technology|science|environment|sport|football|music|stage|artanddesign|books|fashion|travel|food|lifeandstyle|education|global-development|news|commentisfree|cities|inequality|healthcare|health)\//i;
  var REVIEW_TAG = /^tone\/reviews$/i;
  var RADIO_TEXT = /\b(?:radio(?! times)|podcasts?|bbc sounds|djs?|audiobooks?|desert island discs|woman'?s hour|the archers|today programme|test match special|5 live|talksport|lbc|spotify)\b/i;
  var RADIO_TAG = /(radio|podcast|sounds|audio)/i;
  var SECTION_TAG = /^tv-and-radio\/tv-and-radio$/i;
  var TV_ORG_TAG = /^tv-and-radio\/(bbc|bbc-[a-z0-9-]+|itv|itv-[a-z0-9-]+|itv[0-9]+|channel-[a-z0-9-]+|channel[0-9]+|sky|sky-[a-z0-9-]+|gb-news|talktv|ofcom|television-industry|tv-industry|media-regulation|tv-news|news-broadcasting|television-ratings|tv-ratings|tv-licensing|broadcasting|tv-presenters|tv-personalities)$/i;
  var ALWAYS_OFF_TAG = /^(politics\/|society\/rape$|society\/violence-against-women-and-girls$|world\/metoo-movement$|uk\/monarchy$|uk\/duchess-of-cambridge$|lifeandstyle\/(celebrity|relationships|divorce|sex)$)/i;
  var SPORT_TAG = /^(sport|football)\//i;
  var SOFT_OFF_TAG = /^(travel|fashion|music|stage|artanddesign|culture\/music|culture\/stage)\//i;
  var OFF_NEWS_TEXT = /\b(trump|biden|putin|starmer|farage|vance|netanyahu|zelensky\w*|iran\w*|israel\w*|gaza|hamas|ukrain\w*|russia\w*|elections?|parliament\w*|prime minister|politic\w*|armed forces|raf|troops|terror\w*|airstrikes?|missiles?|nato|government|white house|pentagon|licence fee|license fee|bbc chair|director[- ]general|royal family|king charles|queen camilla|princess of wales|prince (?:william|harry|andrew|george|louis)|duke of|duchess of|kensington palace|buckingham palace|windsor castle|sussex(?:es)?|royals?|monarch\w*|premier league|champions league|world cup|olympic\w*|formula one|f1|cricket|rugby|tennis|wimbledon|grand slam|atp|wta|golf|nfl|nba|nascar|ufc|boxing|marathon|athletics|match of the day|football|footballers?|plane crash|air crash|helicopter crash|airlines?|flights?|earthquake|hurricane|wildfires?|floods?|death toll|shooting|stabbing|covid|nhs|economy|inflation|tariffs?|stock market|walliams|russell brand|allegations?|accus\w*|groom\w*|abuse|rape|assault|harass\w*|cover-up|obituary|died|dies|passed away|passes away|funeral|memorial|mourn\w*|tributes?|in memoriam|death of|his death|her death|their death|the death|['’]s death)\b/i;
  var LIVE_TITLE = /(?:[–—-]|\|)\s*live\s*$|^live\s*:|\bliveblog\b|\blive blog\b|\bas it happened\b/i;
  var SCANDAL_TEXT = /\b(rape[ds]?|raping|gang-raped|assaults?|assaulted|harass\w*|groom\w*|abus\w*|allegations?|alleged|molest\w*|misconduct)\b/i;
  function isPerson(t) {
    return t.keywordType === 'person';
  }
  function isFilmTag(t) {
    var id = t.id || '';
    return id === 'film/film' || (/^film\//i.test(id) && !isPerson(t));
  }
  function isTvTag(t) {
    var id = t.id || '';
    if (id === 'culture/television' || id === 'culture/australian-television') return true;
    if (!/^tv-and-radio\//i.test(id) || SECTION_TAG.test(id) || TV_ORG_TAG.test(id) || isPerson(t)) return false;
    return !RADIO_TAG.test(id.replace(/^tv-and-radio\//i, ''));
  }
  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  function startDate() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - DAYS_BACK);
    return d;
  }
  function guardianUrl() {
    var d = startDate();
    var from = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return 'https://content.guardianapis.com/search?section=film%7Ctv-and-radio&tag=type%2Farticle&order-by=newest&page-size=100&from-date=' + from + '&show-tags=keyword%2Ctone&show-fields=trailText,thumbnail&api-key=' + GUARDIAN_KEY;
  }
  function isRelated(item) {
    var tags = item.tags || [];
    var text = (item.webTitle || '') + ' ' + plainText(item.fields && item.fields.trailText);
    if (item.sectionId !== 'film' && item.sectionId !== 'tv-and-radio') return false;
    if (item.type && item.type !== 'article') return false;
    if (LIVE_TITLE.test(item.webTitle || '')) return false;
    var radio = tags.some(function (t) {
      var id = t.id || '';
      if (SECTION_TAG.test(id)) return false;
      return RADIO_TAG.test(id.replace(/^tv-and-radio\//i, '')) || /\b(radio|podcasts?)\b/i.test(t.webTitle || '');
    });
    if (radio || RADIO_TEXT.test(text)) return false;
    if (tags.some(function (t) { return ALWAYS_OFF_TAG.test(t.id || ''); })) return false;
    var film = tags.some(isFilmTag);
    var tv = tags.some(isTvTag);
    if (!film && !tv) return false;
    if (SCANDAL_TEXT.test(text)) return false;
    if (film) return !OFF_NEWS_TEXT.test(text);
    if (tags.some(function (t) { return SPORT_TAG.test(t.id || ''); })) return false;
    if (tags.some(function (t) { return SOFT_OFF_TAG.test(t.id || ''); }) && !tags.some(function (t) { return t.id === 'culture/television'; })) return false;
    return !OFF_NEWS_TEXT.test(text);
  }
  function offTags(item) {
    return (item.tags || []).filter(function (t) { return OFF_SECTION.test(t.id || ''); });
  }
  function isReview(item) {
    return (item.tags || []).some(function (t) { return REVIEW_TAG.test(t.id || ''); });
  }
  function isFocused(item) {
    return offTags(item).length === 0 || isReview(item);
  }
  function isRecent(item) {
    var d = new Date(item.webPublicationDate);
    return !isNaN(d.getTime()) && d >= startDate();
  }
  function isHttps(value) {
    return /^https:\/\//.test(value || '');
  }
  function formatDate(value, timeZone) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: timeZone });
  }
  function plainText(html) {
    return new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();
  }
  function textEl(tag, className, text) {
    var el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }
  function imageEl(className, src) {
    var img = document.createElement('img');
    img.className = className;
    img.src = src;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }
  function metaText(item) {
    return [item.sectionName, formatDate(item.webPublicationDate)].filter(Boolean).join(' · ');
  }
  function load() {
    return fetch(guardianUrl())
      .then(function (res) {
        if (!res.ok) throw new Error('Guardian request failed (' + res.status + ')');
        return res.json();
      })
      .then(function (data) {
        var all = (data.response && data.response.results) || [];
        var base = all.filter(function (item) {
          return item && item.webTitle && isHttps(item.webUrl) && item.fields && isHttps(item.fields.thumbnail) && isRecent(item) && isRelated(item);
        });
        var focused = base.filter(isFocused);
        if (/[?&]newsdebug\b/.test(window.location.search)) {
          console.table(all.map(function (i) {
            return {
              title: i.webTitle,
              type: i.type,
              passedBase: base.indexOf(i) !== -1,
              shown: focused.indexOf(i) !== -1,
              offTags: offTags(i).map(function (t) { return t.id; }).join(' '),
              allTags: (i.tags || []).map(function (t) { return t.id; }).join(' ')
            };
          }));
        }
        if (focused.length >= MIN_ITEMS) return focused;
        return focused.concat(base.filter(function (i) { return focused.indexOf(i) === -1; }).slice(0, MIN_ITEMS - focused.length));
      });
  }
  function buildItem(item, href, external) {
    var a = document.createElement('a');
    a.className = 'news-item';
    a.href = href;
    if (external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.appendChild(imageEl('news-thumb', item.fields.thumbnail));
    var body = document.createElement('div');
    body.className = 'news-body';
    body.appendChild(textEl('p', 'news-title', item.webTitle));
    var summary = plainText(item.fields.trailText);
    if (summary) body.appendChild(textEl('p', 'news-summary', summary));
    var meta = metaText(item);
    if (meta) body.appendChild(textEl('p', 'news-meta', meta));
    a.appendChild(body);
    return a;
  }
  function buildCard(item, href) {
    var a = document.createElement('a');
    a.className = 'news-card';
    a.href = href;
    a.appendChild(imageEl('news-card-img', item.fields.thumbnail));
    a.appendChild(textEl('p', 'news-card-title', item.webTitle));
    var summary = plainText(item.fields.trailText);
    if (summary) a.appendChild(textEl('p', 'news-card-summary', summary));
    var meta = metaText(item);
    if (meta) a.appendChild(textEl('p', 'news-card-meta', meta));
    return a;
  }
  function addNav(track) {
    var wrap = track.parentNode;
    var prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'carousel-nav -prev';
    prevBtn.setAttribute('aria-label', 'Scroll left');
    prevBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
    prevBtn.addEventListener('click', function () {
      track.scrollBy({ left: -track.clientWidth * 0.8, behavior: 'smooth' });
    });
    var nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'carousel-nav -next';
    nextBtn.setAttribute('aria-label', 'Scroll right');
    nextBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>';
    nextBtn.addEventListener('click', function () {
      track.scrollBy({ left: track.clientWidth * 0.8, behavior: 'smooth' });
    });
    wrap.appendChild(prevBtn);
    wrap.appendChild(nextBtn);
    function updateNav() {
      var max = track.scrollWidth - track.clientWidth;
      prevBtn.style.visibility = track.scrollLeft <= 4 ? 'hidden' : '';
      nextBtn.style.visibility = track.scrollLeft >= max - 4 ? 'hidden' : '';
    }
    track.addEventListener('scroll', updateNav, { passive: true });
    window.addEventListener('resize', updateNav);
    updateNav();
  }
  function validId(id) {
    return /^(film|tv-and-radio)\/[a-z0-9\-\/]+$/i.test(id || '');
  }
  function slugOf(id) {
    var parts = String(id || '').split('/');
    return parts[parts.length - 1] || '';
  }
  function validSlug(slug) {
    return /^[a-z0-9][a-z0-9\-]*$/.test(slug || '');
  }
  function remember(id) {
    var slug = slugOf(id);
    if (!validId(id) || !validSlug(slug)) return;
    try { localStorage.setItem('tvbox:news:' + slug, id); } catch (e) {}
  }
  function articleUrl(item) {
    var slug = slugOf(item.id);
    if (!validId(item.id) || !validSlug(slug)) return '/news/article/?id=' + encodeURIComponent(item.id);
    remember(item.id);
    return '/news/article/' + slug;
  }
  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }
  function findId(slug) {
    slug = String(slug || '').toLowerCase();
    if (!validSlug(slug)) return Promise.resolve(null);
    var saved = null;
    try { saved = localStorage.getItem('tvbox:news:' + slug); } catch (e) {}
    if (validId(saved) && slugOf(saved) === slug) return Promise.resolve(saved);
    var words = slug.split('-').filter(function (w) { return w.length > 1; });
    var base = 'https://content.guardianapis.com/search?section=film%7Ctv-and-radio&api-key=' + GUARDIAN_KEY;
    var attempts = [];
    if (words.length) attempts.push(base + '&order-by=relevance&page-size=50&q=' + encodeURIComponent(words.join(' AND ')));
    attempts.push(base + '&order-by=newest&page-size=200&page=1');
    attempts.push(base + '&order-by=newest&page-size=200&page=2');
    attempts.push(base + '&order-by=newest&page-size=200&page=3');
    function pick(data) {
      var results = (data && data.response && data.response.results) || [];
      for (var i = 0; i < results.length; i++) {
        var r = results[i];
        if (r && validId(r.id) && slugOf(r.id) === slug) return r.id;
      }
      return null;
    }
    function attempt(i) {
      if (i >= attempts.length) return Promise.resolve(null);
      return wait(i ? 1100 : 0)
        .then(function () { return fetch(attempts[i]); })
        .then(function (res) { return res.ok ? res.json() : null; })
        .catch(function () { return null; })
        .then(function (data) {
          var found = pick(data);
          if (found) {
            remember(found);
            return found;
          }
          return attempt(i + 1);
        });
    }
    return attempt(0);
  }
  function loadArticle(id) {
    var url = 'https://content.guardianapis.com/' + id + '?show-fields=trailText,byline,body,main&api-key=' + GUARDIAN_KEY;
    return fetch(url).then(function (res) {
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('Guardian request failed (' + res.status + ')');
      return res.json();
    }).then(function (data) {
      var item = data && data.response && data.response.content;
      if (!item || !item.webTitle || !isHttps(item.webUrl) || !item.fields || !item.fields.body) return null;
      if (item.sectionId !== 'film' && item.sectionId !== 'tv-and-radio') return null;
      return item;
    });
  }
  function htmlEl(tag, className, html) {
    var el = document.createElement(tag);
    el.className = className;
    el.innerHTML = html;
    return el;
  }
  function trimRoundup(el) {
    var heads = el.querySelectorAll('h2');
    if (heads.length < 2 || heads[1].parentNode !== el) return;
    var node = heads[1];
    while (node) {
      var next = node.nextSibling;
      el.removeChild(node);
      node = next;
    }
  }
  function buildArticle(item) {
    var f = item.fields;
    var wrap = document.createDocumentFragment();
    wrap.appendChild(textEl('p', 'article-section', item.sectionName || ''));
    wrap.appendChild(textEl('h1', 'article-title', item.webTitle));
    var standfirst = plainText(f.trailText);
    if (standfirst) wrap.appendChild(textEl('p', 'article-standfirst', standfirst));
    var meta = [f.byline ? 'By ' + plainText(f.byline) : '', formatDate(item.webPublicationDate)].filter(Boolean).join(' · ');
    if (meta) wrap.appendChild(textEl('p', 'article-meta', meta));
    if (f.main) wrap.appendChild(htmlEl('div', 'article-main', f.main));
    var bodyEl = htmlEl('div', 'article-body', f.body);
    if (/^(tv|film) tonight/i.test(item.webTitle)) trimRoundup(bodyEl);
    wrap.appendChild(bodyEl);
    wrap.appendChild(textEl('p', 'article-notice', 'Provided by The Guardian through the Guardian Open Platform'));
    var original = document.createElement('a');
    original.className = 'article-original -center';
    original.href = item.webUrl;
    original.target = '_blank';
    original.rel = 'noopener noreferrer';
    original.textContent = 'Read the original article on theguardian.com';
    wrap.appendChild(original);
    return wrap;
  }
  window.tvboxNews = { validId: validId, validSlug: validSlug, slugOf: slugOf, remember: remember, findId: findId, articleUrl: articleUrl, loadArticle: loadArticle, buildArticle: buildArticle, load: load, buildItem: buildItem, buildCard: buildCard, addNav: addNav, textEl: textEl };
})();