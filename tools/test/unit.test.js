// Unit tests for Still store, smart matcher, URL parser, streak math, and catalog schema.
// Usage: node tools/test/unit.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
let fails = 0;
const ok = (cond, msg) => {
  console.log((cond ? 'ok:   ' : 'FAIL: ') + msg);
  if (!cond) fails++;
};

// Minimal browser-like sandbox for js/store.js and js/player.js helpers
function loadStore() {
  const mem = {};
  const sandbox = {
    window: {},
    localStorage: {
      getItem: k => (k in mem ? mem[k] : null),
      setItem: (k, v) => { mem[k] = String(v); },
      removeItem: k => { delete mem[k]; },
    },
    navigator: {},
    Date, Math, JSON, Number, String, Array, Object, Set, Map, URL, RegExp, parseInt, parseFloat, isNaN, isFinite,
    setTimeout, clearTimeout,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/store.js'), 'utf8'), sandbox);
  return sandbox.StillStore;
}

const Store = loadStore();

// 1. Duration formatting
ok(Store.fmtDur(0) === '0:00', 'fmtDur(0)');
ok(Store.fmtDur(305) === '5:05', 'fmtDur(305)');
ok(Store.fmtDur(3665) === '1:01:05', 'fmtDur(3665)');

// 2. Timestamp parser
ok(Store.parseTimestamp('90') === 90, 'parseTimestamp seconds');
ok(Store.parseTimestamp('5:30') === 330, 'parseTimestamp mm:ss');
ok(Store.parseTimestamp('1:02:03') === 3723, 'parseTimestamp hh:mm:ss');
ok(Store.parseTimestamp('2m15s') === 135, 'parseTimestamp 2m15s');
ok(Store.parseTimestamp('1h5m') === 3900, 'parseTimestamp 1h5m');
ok(Store.parseTimestamp('') === null, 'parseTimestamp empty');

// 3. Media URL parser
const yt1 = Store.parseMediaUrl('https://www.youtube.com/watch?v=tw7XBKhZJh4&t=1m30s');
ok(yt1.ok && yt1.sourceType === 'youtube' && yt1.videoId === 'tw7XBKhZJh4' && yt1.startSec === 90, 'parse YouTube watch URL + t');
const yt2 = Store.parseMediaUrl('https://youtu.be/tw7XBKhZJh4?t=45');
ok(yt2.ok && yt2.videoId === 'tw7XBKhZJh4' && yt2.startSec === 45, 'parse youtu.be short URL');
const au1 = Store.parseMediaUrl('https://archive.org/download/test/clip.mp3');
ok(au1.ok && au1.sourceType === 'audio' && au1.lockScreenReady === true, 'parse HTTPS audio URL');
const httpBad = Store.parseMediaUrl('http://example.com/a.mp3');
ok(!httpBad.ok, 'reject insecure HTTP audio URL');
const htmlBad = Store.parseMediaUrl('https://www.organism.earth/library');
ok(!htmlBad.ok, 'reject non-audio webpage URL');

// 4. Streak, 7-day cap & session logging
const now = new Date('2026-11-30T10:00:00');
Store.state.sessions = [
  { id: 's1', title: 'A', speaker: 'Sam Harris', durationSec: 300, completedAt: new Date('2026-11-30T08:00:00').getTime(), mode: 'clip', note: '' },
  { id: 's2', title: 'B', speaker: 'Alan Watts', durationSec: 600, completedAt: new Date('2026-11-29T21:00:00').getTime(), mode: 'clip', note: '' },
  { id: 's3', title: 'C', speaker: 'Sam Harris', durationSec: 300, completedAt: new Date('2026-11-28T09:00:00').getTime(), mode: 'clip', note: '' },
  // 7 days earlier (Nov 23 afternoon) should NOT count as an 8th day in the 7-day window
  { id: 's0', title: 'Old', speaker: 'Alan Watts', durationSec: 300, completedAt: new Date('2026-11-23T22:00:00').getTime(), mode: 'clip', note: '' },
];
const stats = Store.computeStats(now);
ok(stats.currentStreak === 3 && stats.bestStreak === 3, `3-day streak computed (${stats.currentStreak}/${stats.bestStreak})`);
ok(stats.weekDaysActive === 3 && stats.weekDaysActive <= 7, `weekDaysActive excludes 8th calendar day (${stats.weekDaysActive})`);
ok(stats.graceStreak === 3 && stats.todayPct === 100, `graceStreak=3 todayPct=100 (${stats.graceStreak}/${stats.todayPct})`);
ok(stats.totalMinutes === 25 && stats.totalSits === 4, `total minutes=25 sits=4 (${stats.totalMinutes}/${stats.totalSits})`);
ok(stats.heatmap.length === 84, '12-week heatmap has 84 days');
const spark = Store.dailySpark(now);
ok(spark && spark.text && spark.by, `dailySpark returns quote (${spark.by})`);

// 5. Backup export/import roundtrip + XSS URL sanitization
const exported = Store.exportBackup();
Store.state.sessions = [];
Store.importBackup(exported);
ok(Store.state.sessions.length === 4, 'backup export/import roundtrip preserves sessions');
Store.importBackup(JSON.stringify({
  app: 'still',
  data: {
    sessions: [],
    settings: { dailyGoalMin: -5 },
    customClips: [
      { id: 'xss', title: 'Bad', speaker: 'X', sourceType: 'youtube', sourceUrl: 'javascript:alert(1)' },
      { id: 'good', title: 'Good', speaker: 'Y', sourceType: 'youtube', sourceUrl: 'https://www.youtube.com/watch?v=tw7XBKhZJh4' },
    ],
  },
}));
ok(Store.state.customClips.length === 1 && Store.state.customClips[0].id === 'good', 'importBackup strips javascript: URLs');
ok(Store.state.settings.dailyGoalMin >= 1, `importBackup clamps invalid dailyGoalMin (${Store.state.settings.dailyGoalMin})`);
ok(Store.state.settings.languages === 'en' && Store.state.customClips[0].language === 'en', 'older backup and personal clips default to English');

// 6. Catalog schema & bucket coverage checks
const catalogPath = path.join(ROOT, 'data/catalog.json');
if (fs.existsSync(catalogPath)) {
  const cat = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  ok(Array.isArray(cat.clips) && cat.clips.length >= 40, `catalog has >=40 clips (${cat.clips.length})`);
  const speakers = new Set(cat.clips.map(c => c.speakerId));
  ok(speakers.has('sam-harris'), 'catalog includes Sam Harris');
  ok(speakers.has('alan-watts'), 'catalog includes Alan Watts');
  ok(speakers.size >= 12, `catalog spans >=12 speakers (${speakers.size})`);

  const audioCount = cat.clips.filter(c => c.lockScreenReady).length;
  const ytCount = cat.clips.filter(c => c.sourceType === 'youtube').length;
  const validLanguage = c => Store.LANGUAGES.some(l => l.id === c.language);
  ok(cat.clips.every(validLanguage) && cat.speakers.every(validLanguage), 'every clip and speaker has a supported language');
  ok(audioCount >= 15, `catalog has >=15 lock-screen audio clips (${audioCount})`);
  ok(ytCount >= 15, `catalog has >=15 YouTube clips (${ytCount})`);

  for (const b of Store.DURATION_BUCKETS) {
    const matches = Store.matchClipsForDuration(cat.clips, b.id, { limit: 20 });
    ok(matches.length >= 4, `duration bucket ${b.label} has >=4 matches (${matches.length})`);
    ok(matches.every(c => c.language === 'en'), `English-only default in ${b.label}`);
  }

  // Speaker diversity in top 5 of 5m bucket
  const top5 = Store.matchClipsForDuration(cat.clips, '5', { limit: 5, diversifySpeakers: true });
  const uniqSp = new Set(top5.map(c => c.speakerId)).size;
  ok(uniqSp >= Math.min(4, top5.length), `5m top picks diversify speakers (${uniqSp}/${top5.length})`);
  Store.updateSettings({ languages: 'es' });
  for (const b of Store.DURATION_BUCKETS) {
    const matches = Store.matchClipsForDuration(cat.clips, b.id);
    const inRange = cat.clips.filter(c => c.language === 'es' && c.durationSec >= b.min && c.durationSec <= b.max).length;
    const fits = inRange >= 3
      ? matches.every(c => c.durationSec >= b.min && c.durationSec <= b.max)
      : matches.length >= 3; // thin bucket borrows nearby lengths
    ok(matches.length && fits && matches.every(c => c.language === 'es') && matches.some(c => c.lockScreenReady),
      `Spanish clips and direct audio fit ${b.label} (${matches.length} matches, ${inRange} in range)`);
  }
  const english = cat.clips.find(c => c.language === 'en');
  ok(!Store.matchClipsForDuration([english], '5').length, 'empty Spanish pool stays empty');
  Store.updateSettings({ languages: 'both' });
  const both = Store.matchClipsForDuration(cat.clips, '5', { limit: cat.clips.length });
  ok(new Set(both.map(c => c.language)).size === 2, 'Both includes both spoken languages');
  Store.importBackup(Store.exportBackup());
  ok(Store.state.settings.languages === 'both', 'language setting survives backup');
} else {
  ok(false, 'compiled catalog is required');
}

// The media element can report the full length only after a personal clip has loaded.
{
  const element = new EventTarget();
  Object.assign(element, { duration: 1000, currentTime: 0, paused: true, style: {},
    load() {}, pause() {}, setAttribute() {}, removeAttribute() {} });
  const actions = new Map();
  let position;
  const sandbox = {
    document: { createElement: () => element, body: { appendChild() {} }, getElementById: () => null },
    navigator: { mediaSession: {
      setPositionState: p => { position = p; }, setActionHandler: (name, fn) => actions.set(name, fn),
    } },
    location: { href: 'https://still.local/' }, URL, MediaMetadata: class {},
    StillStore: Store, performance, setTimeout, clearTimeout, setInterval, clearInterval,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/player.js'), 'utf8'), sandbox);
  const player = sandbox.StillPlayer;
  const clip = Store.addCustomClip({ title: 'Personal sit', speaker: 'Guide', sourceType: 'audio',
    sourceUrl: 'https://example.org/sit.mp3', audioUrl: 'https://example.org/sit.mp3', startSec: 100, durationSec: 0 });
  player.load(clip, { autoPlay: false });
  element.dispatchEvent(new Event('loadedmetadata'));
  ok(clip.durationSec === 900 && player.state.durationSec === 900, 'start-only personal audio stores its excerpt length');
  ok(position.duration === 900 && position.position === 0, 'lock screen reports time relative to the excerpt');
  actions.get('seekto')({ seekTime: 200 });
  ok(element.currentTime === 300, 'lock-screen seek stays inside the same excerpt');
  ok(player.windowBounds({ startSec: 0, endSec: 995, sourceDurationSec: 1000 }).dur === 995, 'explicit end near EOF is honored');
  player.close();
  ok(!actions.get('play') && !position, 'closing clears lock-screen position and handlers');
}

if (fails) {
  console.error(`\n${fails} unit test(s) FAILED.`);
  process.exit(1);
}
console.log('\nAll unit tests passed.');
