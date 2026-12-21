(function () {
  'use strict';

  /* ---------- Losovací logika (bez závislosti na stránce) ---------- */
  // <logika>
  function randomInt(max) {
    // Zahazování hodnot nad násobkem max, aby měla všechna čísla stejnou šanci.
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * ids: seznam účastníků, exceptions: [{from, to}].
   * Vrací {pairs: {dárce: obdarovaný}}, nebo když řešení neexistuje,
   * {blocked: {givers, receivers}}: skupinu dárců, na kterou nezbývá dost lidí.
   */
  function drawPairs(ids, exceptions) {
    const banned = new Set(exceptions.map(e => e.from + '>' + e.to));
    const allowed = (a, b) => a !== b && !banned.has(a + '>' + b);

    // 1) Náhodné míchání, dokud nevyhoví: všechna platná řešení jsou stejně pravděpodobná.
    for (let attempt = 0; attempt < 500; attempt++) {
      const mixed = shuffle(ids);
      if (ids.every((id, i) => allowed(id, mixed[i]))) {
        return { pairs: Object.fromEntries(ids.map((id, i) => [id, mixed[i]])) };
      }
    }

    // 2) Hodně výjimek: párování v grafu řešení najde vždy, pokud existuje.
    const giverOf = new Map();
    const assign = (giver, visited) => {
      for (const r of shuffle(ids)) {
        if (!allowed(giver, r) || visited.has(r)) continue;
        visited.add(r);
        if (!giverOf.has(r) || assign(giverOf.get(r), visited)) {
          giverOf.set(r, giver);
          return true;
        }
      }
      return false;
    };
    for (const giver of shuffle(ids)) {
      const visited = new Set();
      if (!assign(giver, visited)) {
        const receivers = [...visited];
        return { blocked: { givers: [giver, ...receivers.map(r => giverOf.get(r))], receivers } };
      }
    }
    const pairs = {};
    giverOf.forEach((giver, r) => { pairs[giver] = r; });
    return { pairs };
  }
  // </logika>

  /* ---------- Pomocné funkce ---------- */
  const $ = id => document.getElementById(id);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
  const joinNames = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' a ' + names[names.length - 1];

  function el(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  function svg(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }

  /* ---------- Stav a ukládání ---------- */
  const KEY = 'tajny-jezisek-2026';
  const MIN_PEOPLE = 3;
  const MAX_NAME = 80;
  let damaged = false; // uložená data nešla (celá) načíst
  let state = load();

  // Sjednotí zápis: neviditelné znaky pryč, háčky a čárky v jednotné podobě, jednoduché mezery.
  function cleanName(text) {
    const name = text.normalize('NFC')
      .replace(/[\u00ad\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '')
      .replace(/\s+/g, ' ').trim();
    return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : '';
  }
  function nameKey(name) { return name.toLocaleLowerCase('cs'); }

  function load() {
    const clean = { people: [], exceptions: [], draw: null };
    try {
      const text = localStorage.getItem(KEY);
      if (text === null) return clean;
      damaged = true; // platí, dokud se nepotvrdí opak
      const raw = JSON.parse(text);
      if (!raw || !Array.isArray(raw.people)) return clean;
      const ids = new Set(), taken = new Set();
      raw.people.forEach(p => {
        if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return;
        const name = cleanName(p.name);
        if (!name || ids.has(p.id) || taken.has(nameKey(name))) return;
        ids.add(p.id);
        taken.add(nameKey(name));
        clean.people.push({ id: p.id, name });
      });
      damaged = clean.people.length !== raw.people.length;
      if (Array.isArray(raw.exceptions)) {
        clean.exceptions = raw.exceptions.filter(e => e && e.from !== e.to && ids.has(e.from) && ids.has(e.to));
      }
      const pairs = raw.draw && raw.draw.pairs;
      if (pairs && ids.size >= MIN_PEOPLE && [...ids].every(id => ids.has(pairs[id]) && pairs[id] !== id) &&
          new Set([...ids].map(id => pairs[id])).size === ids.size) {
        clean.draw = { pairs, opened: Array.isArray(raw.draw.opened) ? raw.draw.opened.filter(id => ids.has(id)) : [] };
      }
    } catch (err) { /* poškozená nebo nedostupná data: začneme s prázdným seznamem */ }
    return clean;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      $('person-msg').textContent = 'Prohlížeč nedovolil uložení. Po zavření stránky se seznam ztratí.';
    }
  }

  const nameOf = id => state.people.find(p => p.id === id).name;

  /* ---------- Dialog ---------- */
  function ask(title, text, okLabel, onYes) {
    const dialog = $('dialog');
    $('dialog-title').textContent = title;
    $('dialog-text').textContent = text;
    $('dialog-ok').textContent = okLabel;
    dialog.returnValue = '';
    dialog.onclose = () => { if (dialog.returnValue === 'ano') onYes(); };
    dialog.showModal();
  }

  // Úprava seznamu po losování by výsledek rozbila, proto se nejdřív zeptáme.
  function change(action) {
    if (!state.draw) { action(); return; }
    ask('Losování už proběhlo',
      'Touhle změnou se zruší dosavadní výsledek a bude potřeba losovat znovu.',
      'Změnit a zrušit výsledek',
      () => { state.draw = null; current = null; action(); });
  }

  /* ---------- Odpočet ---------- */
  const TARGET = Date.parse('2026-12-24T18:00:00+01:00');
  function tick() {
    const left = Math.floor((TARGET - Date.now()) / 1000);
    const over = left <= 0;
    $('countdown').hidden = over;
    $('arrived').hidden = !over;
    if (over) return;
    const set = (key, n, forms) => {
      $('cd-' + key).textContent = key === 'd' ? n : String(n).padStart(2, '0');
      $('cd-' + key + 'l').textContent = plural(n, ...forms);
    };
    set('d', Math.floor(left / 86400), ['den', 'dny', 'dní']);
    set('h', Math.floor(left / 3600) % 24, ['hodina', 'hodiny', 'hodin']);
    set('m', Math.floor(left / 60) % 60, ['minuta', 'minuty', 'minut']);
    set('s', left % 60, ['sekunda', 'sekundy', 'sekund']);
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  }

  /* ---------- Vesnice: jedno okno za každého účastníka ---------- */
  const windows = [];
  function buildVillage() {
    const base = 412;
    const houses = $('houses');
    const trees = $('trees');
    const poly = (points, fill) => svg('polygon', { points, fill });

    [[40, 130], [100, 170], [175, 120], [335, 150], [460, 165], [560, 190], [890, 185], [1000, 160], [1120, 150], [1255, 165], [1320, 125], [1395, 155]].forEach(([x, h]) => {
      const w = h * .42;
      trees.append(poly(`${x},${base - h} ${x + w / 2},${base} ${x - w / 2},${base}`, '#1d2a57'));
      trees.append(poly(`${x},${base - h} ${x + w * .17},${base - h * .66} ${x + 3},${base - h * .72} ${x - w * .17},${base - h * .66}`, '#cfdbec'));
    });

    // Kostel uprostřed
    houses.append(
      poly(`700,150 725,232 675,232`, '#7f1a33'),
      svg('path', { d: 'M700 128v24M692 137h16', stroke: '#ffc557', 'stroke-width': 3 }),
      svg('rect', { x: 678, y: 230, width: 44, height: 182, fill: '#e3d9e6' }),
      svg('rect', { x: 708, y: 230, width: 14, height: 182, fill: '#c3b6cf' }),
      svg('circle', { cx: 700, cy: 258, r: 12, fill: '#2b3568' }),
      svg('path', { d: 'M700 250v8h6', stroke: '#ffdc92', 'stroke-width': 2.4, fill: 'none' }),
      svg('path', { d: 'M691 412v-26a9 9 0 0 1 18 0v26z', fill: '#4a2745' })
    );

    // x, šířka, výška, sloupce oken, řady oken, barva zdi
    [
      [225, 110, 112, 2, 2, '#59406f'], [350, 108, 74, 3, 1, '#a34a4f'], [470, 96, 108, 2, 2, '#33607a'],
      [574, 100, 118, 3, 2, '#b8704a'], [728, 116, 108, 3, 2, '#7d3350'], [856, 92, 152, 2, 3, '#3f5a86'],
      [962, 120, 76, 3, 1, '#b8704a'], [1096, 104, 112, 2, 2, '#4d4478']
    ].forEach(([x, w, h, cols, rows, fill]) => {
      const top = base - h;
      const roof = w * .5;
      houses.append(
        svg('rect', { x: x + w * .72, y: top - roof * .85, width: 12, height: 34, fill: '#2b2346' }),
        svg('rect', { x, y: top, width: w, height: h, fill }),
        svg('rect', { x: x + w * .86, y: top, width: w * .14, height: h, fill: '#101b3f', opacity: .22 }),
        poly(`${x + w / 2},${top - roof} ${x + w + 10},${top + 4} ${x - 10},${top + 4}`, '#f3f7fd'),
        poly(`${x + w / 2},${top - roof} ${x + w + 10},${top + 4} ${x + w * .62},${top + 4}`, '#cfdbec')
      );
      const step = w / cols;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = x + step * (c + .5) - 9;
          const wy = top + 16 + r * 42;
          const pane = svg('rect', { x: wx, y: wy, width: 18, height: 25, class: 'window' });
          const title = svg('title', {});
          pane.append(title);
          const cx = wx + 9, cy = wy + 12.5;
          const star = svg('path', { class: 'window-star', d: `M${cx} ${cy - 9}l2.4 6.4 6.6.1-5.2 4.2 1.9 6.6-5.7-3.8-5.7 3.8 1.9-6.6-5.2-4.2 6.6-.1z` });
          houses.append(pane, svg('path', { class: 'window-bars', d: `M${cx} ${wy}v25M${wx} ${wy + 10}h18` }), star);
          windows.push({ pane, title, star, distance: Math.abs(cx - 720) });
        }
      }
    });
    // Rozsvěcíme od středu, aby byla okna vidět i na úzkém displeji.
    windows.sort((a, b) => a.distance - b.distance);
  }

  /* ---------- Vykreslení ---------- */
  function removeButton(label, onClick) {
    const b = el('button', { type: 'button', className: 'remove', textContent: '×', onclick: onClick, title: label });
    b.setAttribute('aria-label', label);
    return b;
  }

  function renderVillage() {
    windows.forEach((w, i) => {
      const p = state.people[i];
      w.pane.classList.toggle('lit', !!p);
      w.title.textContent = p ? p.name : '';
      w.star.classList.toggle('on', !!(p && state.draw && state.draw.opened.includes(p.id)));
    });
    const n = state.people.length;
    $('village-caption').textContent = !n
      ? 'Vesnice zatím spí. S každým přidaným jménem se rozsvítí jedno okno.'
      : `${plural(n, 'Svítí 1 okno', `Svítí ${n} okna`, `Svítí ${n} oken`)}, za každého účastníka jedno.` +
        (state.draw ? ' Hvězda v okně znamená, že dárek už je otevřený.' : '');
  }

  function renderSetup() {
    const { people, exceptions } = state;
    $('people').replaceChildren(...people.map(p =>
      el('li', {}, el('span', { textContent: p.name }), removeButton(`Odebrat: ${p.name}`, () => removePerson(p.id)))));
    $('people-empty').hidden = people.length > 0;
    $('clear-all').hidden = people.length < 2;

    [['ex-from', 'Vyber jméno'], ['ex-to', 'Vyber jméno']].forEach(([id, prompt]) => {
      const select = $(id);
      const previous = select.value;
      select.replaceChildren(new Option(prompt, ''), ...people.map(p => new Option(p.name, p.id)));
      if (people.some(p => p.id === previous)) select.value = previous;
    });
    syncSelects();

    $('exceptions').replaceChildren(...exceptions.map(e => {
      const a = nameOf(e.from), b = nameOf(e.to);
      return el('li', {},
        el('span', {}, a, el('em', { textContent: ' nesmí vylosovat: ' }), b),
        removeButton(`Smazat výjimku ${a} a ${b}`, () => removeException(e)));
    }));
    $('ex-empty').hidden = exceptions.length > 0;
  }

  // V druhém výběru nejde zvolit tatáž osoba.
  function syncSelects() {
    const from = $('ex-from').value;
    [...$('ex-to').options].forEach(o => { o.disabled = !!o.value && o.value === from; });
    if (from && $('ex-to').value === from) $('ex-to').value = '';
  }

  function renderDrawInfo() {
    const n = state.people.length;
    const missing = MIN_PEOPLE - n;
    $('draw-info').textContent = missing > 0
      ? `Ještě ${plural(missing, 'chybí 1 člověk', `chybí ${missing} lidé`, '')}, pak můžeme losovat.`
      : `V osudí ${plural(n, '', `jsou ${n} jména`, `je ${n} jmen`)}. Výsledek se nikde nezobrazí celý, každý uvidí jen ten svůj.`;
    $('draw-msg').textContent = '';
  }

  // Odhalení: pick = výběr jména, gift = zabalený dárek, result = kartička.
  let current = null;
  let view = 'pick';

  function renderStage() {
    const drawn = !!state.draw;
    $('stage-draw').hidden = drawn;
    $('stage-reveal').hidden = !drawn;
    if (!drawn) { view = 'pick'; current = null; wipeCard(); renderDrawInfo(); return; }

    ['pick', 'gift', 'result'].forEach(v => { $('view-' + v).hidden = v !== view; });
    if (view !== 'result') wipeCard();
    $('stage-reveal').classList.toggle('centered', view !== 'pick');

    if (view === 'pick') {
      const { opened } = state.draw;
      const left = state.people.length - opened.length;
      $('reveal-title').textContent = 'Kdo je na řadě?';
      $('pick-info').textContent = left
        ? (opened.length ? 'Výsledek je skrytý. Předej zařízení dalšímu, ať si vybere svoje jméno.' : 'Vylosováno! Vyber svoje jméno. Ostatní ať se zatím dívají jinam.')
        : 'Hotovo, všechny dárky jsou otevřené. Teď už zbývá jen něco sehnat.';
      $('tags').replaceChildren(...state.people.map(p => {
        const done = opened.includes(p.id);
        return el('li', {}, el('button', {
          type: 'button', className: 'tag' + (done ? ' opened' : ''), onclick: () => { current = p.id; show('gift'); }
        }, p.name, el('small', { textContent: done ? 'už otevřeno' : 'ještě zabaleno' })));
      }));
    }
    if (view === 'gift') {
      const name = nameOf(current);
      $('reveal-title').textContent = `Na řadě: ${name}`;
      $('gift-info').textContent = state.draw.opened.includes(current)
        ? 'Pozor, tenhle dárek už jednou někdo otevřel. Pokračuj, jen pokud je to tvoje jméno.'
        : 'Vidí na displej jen ty? Pak můžeš dárek otevřít.';
      $('open-gift').textContent = `Jsem ${name}, otevřít`;
      $('open-gift').disabled = $('back').disabled = false;
      $('gift').classList.remove('opening');
    }
    if (view === 'result') {
      $('reveal-title').textContent = 'Tvoje tajné jméno';
      $('card-who').textContent = `${nameOf(current)}, dárek chystáš pro:`;
      $('card-name').textContent = nameOf(state.draw.pairs[current]);
    }
  }

  // Skrytý výsledek nesmí zůstat ani ve zdrojovém kódu stránky.
  function wipeCard() {
    ['card-who', 'card-name', 'copy-msg'].forEach(id => { $(id).textContent = ''; });
    $('card-text').value = '';
    $('card-text').hidden = true;
  }

  function show(next) {
    view = next;
    renderStage();
    $('h-reveal').focus({ preventScroll: true });
    $('losovani').scrollIntoView({ block: 'start' });
  }

  function renderAll() {
    renderSetup();
    renderVillage();
    renderStage();
  }
  function commit() {
    save();
    renderAll();
  }

  /* ---------- Účastníci ---------- */
  $('person-form').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('person-name');
    const names = input.value.split(/[,;\n]/).map(cleanName).filter(Boolean);
    const msg = $('person-msg');
    if (!names.length) { msg.textContent = 'Napiš aspoň jedno jméno.'; input.focus(); return; }

    const taken = new Set(state.people.map(p => nameKey(p.name)));
    const fresh = [], rejected = [], problems = new Set();
    for (const name of names) {
      const key = nameKey(name);
      let problem = '';
      if (name.length > MAX_NAME) problem = `Jméno může mít nejvýš ${MAX_NAME} znaků.`;
      else if (taken.has(key)) problem = `${name} už v seznamu je. Odliš jména třeba příjmením.`;
      else if (state.people.length + fresh.length >= windows.length) problem = `Vejde se nejvýš ${windows.length} účastníků.`;
      if (problem) { problems.add(problem); rejected.push(name); continue; }
      taken.add(key);
      fresh.push(name);
    }

    const finish = () => {
      msg.textContent = [...problems].join(' ');
      input.value = rejected.join(', ');
      input.focus();
    };
    if (!fresh.length) { finish(); return; }
    change(() => {
      fresh.forEach(name => {
        let id;
        do { id = 'u' + randomInt(0xffffffff).toString(36); } while (state.people.some(p => p.id === id));
        state.people.push({ id, name });
      });
      finish();
      commit();
    });
  });

  function removePerson(id) {
    change(() => {
      state.people = state.people.filter(p => p.id !== id);
      state.exceptions = state.exceptions.filter(e => e.from !== id && e.to !== id);
      $('person-msg').textContent = '';
      $('ex-msg').textContent = '';
      commit();
      $('person-name').focus({ preventScroll: true });
    });
  }

  $('clear-all').addEventListener('click', () => {
    ask('Smazat celý seznam?', 'Zmizí všichni účastníci, výjimky i případný výsledek losování.', 'Smazat všechno', () => {
      state = { people: [], exceptions: [], draw: null };
      $('person-msg').textContent = '';
      $('ex-msg').textContent = '';
      commit();
      $('person-name').focus({ preventScroll: true });
    });
  });

  /* ---------- Výjimky ---------- */
  $('ex-from').addEventListener('change', syncSelects);

  $('ex-form').addEventListener('submit', event => {
    event.preventDefault();
    const from = $('ex-from').value, to = $('ex-to').value;
    const msg = $('ex-msg');
    if (state.people.length < 2) { msg.textContent = 'Nejdřív přidej aspoň dva účastníky.'; return; }
    if (!from || !to) { msg.textContent = 'Vyber obě jména.'; return; }

    const wanted = [{ from, to }];
    if ($('ex-both').checked) wanted.push({ from: to, to: from });
    const fresh = wanted.filter(w => !state.exceptions.some(e => e.from === w.from && e.to === w.to));
    if (!fresh.length) { msg.textContent = 'Tahle výjimka už v seznamu je.'; return; }

    change(() => {
      state.exceptions.push(...fresh);
      $('ex-from').value = $('ex-to').value = '';
      commit();
      checkExceptions();
    });
  });

  function removeException(exception) {
    change(() => {
      state.exceptions = state.exceptions.filter(e => e !== exception);
      commit();
      checkExceptions();
      $('ex-from').focus({ preventScroll: true });
    });
  }

  function explainBlocked({ givers, receivers }) {
    const who = joinNames(givers.map(nameOf));
    if (!receivers.length) return `Takhle losovat nejde: ${who} nesmí vylosovat vůbec nikoho. Smaž některou výjimku.`;
    return `Takhle losovat nejde: na ${givers.length} dárce (${who}) ${plural(receivers.length, 'zbývá jediné povolené jméno', 'zbývají jen povolená jména', 'zbývají jen povolená jména')}: ${joinNames(receivers.map(nameOf))}. Smaž některou výjimku.`;
  }

  // Na neřešitelnou kombinaci upozorníme hned, ne až při losování.
  function checkExceptions() {
    const enough = state.people.length >= MIN_PEOPLE;
    const result = enough ? drawPairs(state.people.map(p => p.id), state.exceptions) : {};
    $('ex-msg').textContent = result.blocked ? explainBlocked(result.blocked) : '';
  }

  /* ---------- Losování ---------- */
  $('draw-btn').addEventListener('click', () => {
    if (state.people.length < MIN_PEOPLE) {
      $('draw-msg').textContent = 'K losování jsou potřeba aspoň tři účastníci.';
      return;
    }
    const result = drawPairs(state.people.map(p => p.id), state.exceptions);
    if (result.blocked) {
      $('draw-msg').textContent = explainBlocked(result.blocked);
      return;
    }
    const button = $('draw-btn');
    const setup = document.querySelector('.setup');
    button.disabled = true;
    setup.inert = true; // během animace se seznam nesmí změnit
    button.textContent = 'Míchám lístečky…';
    $('losovani').classList.add('drawing');
    setTimeout(() => {
      button.disabled = false;
      setup.inert = false;
      button.textContent = 'Vylosovat dvojice';
      $('losovani').classList.remove('drawing');
      state.draw = { pairs: result.pairs, opened: [] };
      view = 'pick';
      commit();
      show('pick');
    }, calm.matches ? 0 : 1100);
  });

  $('redraw').addEventListener('click', () => {
    ask('Losovat znovu?', 'Dosavadní výsledek přestane platit pro všechny, i pro ty, kdo už svoje jméno znají.', 'Zrušit výsledek', () => {
      state.draw = null;
      commit();
      $('draw-btn').focus();
    });
  });

  /* ---------- Odhalení ---------- */
  $('back').addEventListener('click', () => { current = null; show('pick'); });

  $('open-gift').addEventListener('click', () => {
    $('open-gift').disabled = $('back').disabled = true;
    $('gift').classList.add('opening');
    setTimeout(() => {
      // Mezitím mohl někdo výsledek zrušit nebo odejít ze stránky.
      if (!state.draw || !current || view !== 'gift') return;
      if (!state.draw.opened.includes(current)) state.draw.opened.push(current);
      save();
      renderVillage();
      show('result');
    }, calm.matches ? 0 : 750);
  });

  function hideResult() {
    current = null;
    show('pick');
  }
  $('hide').addEventListener('click', hideResult);
  // Návrat tlačítkem Zpět nesmí ukázat cizí výsledek.
  window.addEventListener('pagehide', () => { if (state.draw) { current = null; view = 'pick'; renderStage(); } });

  $('copy').addEventListener('click', async () => {
    const text = `Tajný Ježíšek 2026 🎁 Dárek chystám pro: ${nameOf(state.draw.pairs[current])}. Předání 24. 12. v 18:00. Psst, nikomu ani slovo!`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (err) {
      ok = copyFallback(text);
    }
    if (view !== 'result') return;
    if (ok) {
      $('copy-msg').textContent = 'Vzkaz je zkopírovaný. Vlož si ho třeba do poznámek.';
    } else {
      const area = $('card-text');
      area.value = text;
      area.hidden = false;
      area.select();
      $('copy-msg').textContent = 'Prohlížeč kopírování nepovolil. Označený text zkopíruj ručně.';
    }
  });

  function copyFallback(text) {
    const area = el('textarea', { value: text });
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    area.remove();
    $('copy').focus({ preventScroll: true });
    return ok;
  }

  /* ---------- Sněžení ---------- */
  function startSnow() {
    const canvas = $('snow');
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, flakes = [], frame = 0, last = 0, visible = true;

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      flakes = Array.from({ length: Math.min(110, Math.round(width / 11)) }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        r: 1 + Math.random() * 2.4, speed: 16 + Math.random() * 30, phase: Math.random() * 6.3
      }));
      draw(0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath();
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += dt;
        if (f.y > height) { f.y = -5; f.x = Math.random() * width; }
        const x = f.x + Math.sin(f.phase) * 9;
        ctx.moveTo(x + f.r, f.y);
        ctx.arc(x, f.y, f.r, 0, 6.3);
      }
      ctx.fill();
    }
    function loop(now) {
      draw(Math.min((now - last) / 1000, .05));
      last = now;
      frame = requestAnimationFrame(loop);
    }
    function update() {
      cancelAnimationFrame(frame);
      if (visible && !calm.matches) { last = performance.now(); frame = requestAnimationFrame(loop); }
    }
    resize();
    window.addEventListener('resize', resize);
    calm.addEventListener('change', update);
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; update(); }).observe(canvas);
  }

  /* ---------- Start ---------- */
  buildVillage();
  tick();
  renderAll();
  checkExceptions();
  if (damaged) $('person-msg').textContent = 'Uložený seznam byl poškozený. Zkontroluj účastníky a výjimky, případně je zadej znovu.';
  startSnow();
})();
