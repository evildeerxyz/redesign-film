// Local, fictional data shared by all three screens.
const old = document.body.classList.contains('old');
const selected = document.body.classList.contains('selected');
const runs = [
  ['Riverside loop', 'Sun, Jun 14', '12.4', '1:02:00', '5:00', 'M5 21 15 4 30 6 36 19 27 32 13 26 6 21'],
  [
    'Hill repeats',
    'Fri, Jun 12',
    '8.0',
    '0:44:00',
    '5:30',
    'M6 29 30 7 35 12 19 28 12 23 20 5 28 8 22 16 7 31',
  ],
  [
    'Morning run',
    'Wed, Jun 10',
    '12.0',
    '0:58:00',
    '4:50',
    'M7 27 10 10 18 5 27 13 37 16 35 28 27 29 20 17 16 29 7 27',
  ],
];
const icon = (d) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const mark = `<svg viewBox="0 0 44 34" width="41" height="34" fill="currentColor"><path d="M0 31 14 3h8L8 31zm12 0L26 3h8L20 31zm12 0 11-22 5 8-7 14z"/></svg>`;
const nav = [
  ['Training', 'M3 12h5l3-9 4 18 3-9h4'],
  ['Routes', 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15'],
  ['Calendar', 'M3 6h18v15H3zM7 3v5m10-5v5M3 11h18'],
];
const route =
  'M164 176 120 138 159 94 206 111 254 46 301 75 326 56 379 77 418 46 446 54 492 29 533 38 566 73 547 111 494 103 463 139 384 131 351 173 291 159 237 194 164 176';

function map() {
  let seed = 43;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A deterministic street plan, printed on the dark surface of the summary.
  const blocks = Array.from({ length: 44 }, (_, i) =>
    Array.from({ length: 15 }, (_, j) => {
      const x = i * 24 - 100,
        y = j * 26 - 98;
      return `<rect x="${x}" y="${y}" width="${18 + next() * 3}" height="${21 + next() * 3}" rx="1" fill="none" stroke="${next() > 0.8 ? '#50534f' : '#353835'}"/>`;
    }).join(''),
  ).join('');
  return `<svg class="map" width="680" height="230" viewBox="0 0 680 230" fill="none">
    <defs>
      <linearGradient id="fade"><stop stop-color="#191b19"/><stop offset=".36" stop-color="#191b19" stop-opacity="0"/></linearGradient>
      <pattern id="city" width="700" height="400" patternUnits="userSpaceOnUse">${blocks}</pattern>
    </defs>
    <g transform="rotate(-22 300 120)"><rect x="-160" y="-160" width="1100" height="600" fill="url(#city)"/>
    <path d="M-100 92H800M312 -60V460M-200 169H900M553 -100V400" stroke="#595c57" stroke-width="2"/></g>
    <path d="M77 -30Q124 91 288 89T459 40Q528 -20 605 110T735 200" stroke="#494e4a" stroke-width="33"/>
    <path d="M77 -30Q124 91 288 89T459 40Q528 -20 605 110T735 200" stroke="#0d0f0e" stroke-width="29"/>
    <path d="M120 23 215 183M365 41 390 129M502 68 634 52" stroke="#484a45" stroke-width="4"/>
    <path d="${route}" fill="#ff592b" fill-opacity=".11" stroke="#141414" stroke-width="9" stroke-linejoin="round"/>
    <path d="${route}" stroke="#ff602f" stroke-width="5" stroke-linejoin="round"/>
    <rect width="680" height="230" fill="url(#fade)"/>
    <circle cx="164" cy="176" r="17" fill="#ff5d2c" fill-opacity=".35"/>
    <circle cx="164" cy="176" r="8" fill="#ff5726" stroke="white" stroke-width="4"/>
  </svg>`;
}

document.body.innerHTML = `
  <div data-surface="${old ? 'sidebar' : 'bar'}" class="rail"></div>
  <div data-morph="brand" class="brand">${mark}Pace</div>
  <nav>${nav.map(([label], i) => `<div data-morph="nav${i + 1}">${label}</div>`).join('')}</nav>
  <div class="avatar" data-morph="profile">AB</div>
  <main>
    <header>
      <h1 data-morph="title">Training log</h1>
      <div class="period" data-morph="period">${icon(nav[2][1])} Jun 8 – 14, 2026 ${icon('m7 10 5 5 5-5')}</div>
      <div class="action" data-morph="action">${icon('M12 5v14M5 12h14')} Log run</div>
    </header>
    <section data-morph="summary">
      ${old ? '' : map()}
      <div class="dist">${old ? icon('M3 19 9 6l5 10 3-6 5 9H3z') : ''}
        <span>${selected ? 'Riverside loop' : old ? 'Total distance' : 'Distance this week'}</span>
        <strong data-part="distance">${selected ? '12.4' : '32.4'} <small>km</small></strong>
      </div>
      <div class="time">${old ? icon('M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2') : ''}<span>Moving time</span><b data-part="time">${selected ? '1h 02m' : '2h 44m'}</b></div>
      <div class="pace">${old ? icon('M2 17a10 10 0 1 1 20 0M10 16l7-7M13 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0') : ''}<span>Avg. pace</span><b data-part="pace">${selected ? '5:00' : '5:04'} /km</b></div>
    </section>
    <div data-morph="history" class="history"><h2>Recent runs</h2><span>Distance</span><span>Time</span><span>Pace</span></div>
    ${runs
      .map(
        ([name, date, dist, time, pace, d], i) => `
      <article data-morph="run${i + 1}" class="${selected && i === 0 ? 'active' : ''}">
        <div class="run">
          <div class="symbol" data-part="icon">${old ? icon(nav[0][1]) : `<svg viewBox="0 0 42 36" width="42" height="36"><path d="${d}" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>`}</div>
          <div data-part="name">${name}<span>${date}</span></div>
        </div>
        <b data-part="distance">${dist} km</b><b data-part="time">${time}</b><b data-part="pace">${pace} /km</b>
        ${icon('m9 6 6 6-6 6')}
      </article>`,
      )
      .join('')}
  </main>`;
