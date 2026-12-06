import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASS_RANGE, LEAD_RANGE, SHOWCASE, batchSeed, generateTune, planTune, swingBeat, type GeneratedTune, type TuneEvent } from '../development/audio-studio/noir-jazz/compose';
import { MOODS, MOOD_IDS, type MoodId } from '../development/audio-studio/noir-jazz/moods';
import { HEAD_A, HEAD_B, QUALITIES, chordPcs, rootPc, voiceChord, type Chord } from '../development/audio-studio/noir-jazz/harmony';
import { KNOWN_TITLES, normalizeTitle, titleIsFree, tuneTitle } from '../development/audio-studio/noir-jazz/titles';
import { CEILING, TARGET_LUFS, loudness, renderTuneSync } from '../development/audio-studio/noir-jazz/synth';
import { mulberry32 } from '../development/audio-studio/eurobeat/eurobeat';

// R290: the neo-noir jazz generator (development/audio-studio/noir-jazz), separate from the eurobeat one; nothing goes into the game.

const SEEDS = Array.from({ length: 40 }, (_, index) => batchSeed(290, index + 100));
const tunes = new Map<string, GeneratedTune>();
const tune = (seed: number, mood?: MoodId) => {
  const key = `${seed}-${mood ?? ''}`;
  if (!tunes.has(key)) tunes.set(key, generateTune({ seed, ...(mood ? { mood } : {}) }));
  return tunes.get(key)!;
};
/** One tune of each mood, the full form. */
const byMood = (mood: MoodId) => tune(SEEDS.find(seed => planTune({ seed, mood }).form === 'full')!, mood);
const mod12 = (value: number) => ((value % 12) + 12) % 12;
const barSection = (t: GeneratedTune, bar: number) => t.sections.find(section => bar >= section.startBar && bar < section.startBar + section.bars)!;
/** Chord sounding at an (unswung) beat. */
function chordAt(t: GeneratedTune, beat: number): Chord {
  const bar = Math.min(t.bars - 1, Math.max(0, Math.floor(beat / 4)));
  const section = barSection(t, bar);
  const chords = section.chords[bar - section.startBar];
  return chords[Math.min(chords.length - 1, Math.floor((beat - bar * 4) / (4 / chords.length)))];
}
const beatOf = (t: GeneratedTune, event: TuneEvent, behind = 0) => (event.start - behind) / t.beatSeconds;

test('a batch: calm tempos by mood (50–92 BPM), minor keys, original titles with katakana, reproducible', () => {
  const used = new Set<string>();
  const plans = SEEDS.map(seed => planTune({ seed }, used));
  for (const plan of plans) {
    const [low, high] = MOODS[plan.mood].bpm;
    assert.ok(plan.bpm >= low && plan.bpm <= high && plan.bpm >= 50 && plan.bpm <= 92, `${plan.title}: ${plan.bpm} BPM (${plan.mood})`);
    assert.match(plan.key, / menor$/);
    assert.ok(titleIsFree(plan.title), plan.title);
    assert.match(plan.jp, /^[゠-ヿ]+(・[゠-ヿ]+)*$/, `${plan.title}: ${plan.jp}`);
    assert.match(plan.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(plan.swing >= MOODS[plan.mood].swing[0] - 1e-9 && plan.swing <= MOODS[plan.mood].swing[1] + 1e-9);
  }
  assert.equal(new Set(plans.map(plan => normalizeTitle(plan.title))).size, plans.length, 'no title twice in a batch');
  assert.equal(new Set(plans.map(plan => plan.mood)).size, MOOD_IDS.length, 'every mood turns up in 40 tunes');
  assert.ok(new Set(plans.map(plan => plan.key)).size >= 6, 'many keys');
  assert.ok(new Set(plans.map(plan => plan.lead)).size === 4, 'every lead instrument turns up');
  assert.deepEqual(generateTune({ seed: SEEDS[3] }).events, tune(SEEDS[3]).events, 'the same seed gives the same tune');
  assert.deepEqual(SHOWCASE.map(request => request.mood), MOOD_IDS, 'the showcase has one tune of each mood');
});

test('forcing what a seed would pick, or pinning its title, changes nothing else; a forced mood changes the tune', () => {
  const plan = planTune({ seed: SEEDS[5] });
  const base = tune(SEEDS[5]).events;
  assert.deepEqual(generateTune({ seed: SEEDS[5], mood: plan.mood }).events, base);
  assert.deepEqual(generateTune({ seed: SEEDS[5], title: 'SOME OTHER NAME' }).events, base);
  assert.equal(planTune({ seed: SEEDS[5], title: 'SOME OTHER NAME' }).title, 'SOME OTHER NAME');
  const other = MOOD_IDS.find(id => id !== plan.mood)!;
  const forced = planTune({ seed: SEEDS[5], mood: other });
  assert.equal(forced.mood, other);
  assert.ok(forced.bpm >= MOODS[other].bpm[0] && forced.bpm <= MOODS[other].bpm[1]);
  assert.equal(planTune({ seed: SEEDS[5], form: 'short' }).form, 'short');
});

test('titles: known jazz standards, noir themes and the game\'s songs are refused; 400 draws are all free', () => {
  for (const known of ['Round Midnight', 'BLUE IN GREEN', 'Harlem Nocturne', 'After the Rain', 'Tears in Rain', 'Peter Gunn', 'Chinatown', 'Midnight Dragon']) {
    assert.equal(titleIsFree(known), false, known);
  }
  assert.equal(titleIsFree('A LONG GOODBYE STORY'), false, 'containing a known multi-word title');
  assert.equal(titleIsFree('HARLEM ALLEY'), false, 'real places');
  assert.equal(titleIsFree('VIOLET ASHTRAY'), true);
  const used = new Set<string>();
  const rng = mulberry32(7);
  for (let k = 0; k < 400; k++) {
    const { title, jp } = tuneTitle(rng, used);
    assert.ok(titleIsFree(title) && jp.length > 0, title);
    assert.ok(!KNOWN_TITLES.map(normalizeTitle).includes(normalizeTitle(title)), title);
  }
});

test('the form: intro 4, AABA head, a 16-bar solo, head out and a tag (64 bars); short is the head only (36); the loop goes back to the first head', () => {
  for (const mood of MOOD_IDS) {
    const t = byMood(mood);
    assert.equal(t.bars, 64);
    assert.deepEqual(t.sections.map(section => `${section.name}${section.bars}`), ['intro4', 'head8', 'head8', 'bridge8', 'head8', 'solo8', 'solo8', 'out8', 'tag4']);
    assert.equal(t.loopBar, 4);
    assert.ok(Math.abs(t.loopStart - 4 * t.barSeconds) < 1e-9);
    assert.ok(Math.abs(t.duration - 64 * t.barSeconds) < 1e-9);
    // Every A has the same first seven bars; the tag and the third head end on the dominant, back to the top.
    const heads = t.sections.filter(section => section.name === 'head' || section.name === 'out' || section.name === 'solo');
    for (const head of heads) assert.deepEqual(head.chords.slice(0, 7), heads[0].chords.slice(0, 7));
    const last = t.sections[t.sections.length - 1].chords.at(-1)!.at(-1)!;
    assert.equal(last.root, 7);
    assert.ok(QUALITIES[last.quality].dominant, last.quality);
    // Slow: a bar lasts 2.6 to 4.8 seconds.
    assert.ok(t.barSeconds >= 2.6 && t.barSeconds <= 4.8, `${t.barSeconds}`);
  }
  const short = generateTune({ seed: SEEDS[2], form: 'short' });
  assert.equal(short.bars, 36);
  assert.deepEqual(short.sections.map(section => section.name), ['intro', 'head', 'head', 'bridge', 'head']);
  assert.equal(short.sections.at(-1)!.chords.at(-1)!.at(-1)!.root, 7);
});

test('harmony: extended minor-key chords; rootless voicings of chord tones that move smoothly', () => {
  for (const progression of [...Object.values(HEAD_A), ...Object.values(HEAD_B)]) {
    let previous: number[] | null = null;
    let moved = 0, changes = 0;
    for (const bar of progression) {
      for (const chord of bar) {
        const info = QUALITIES[chord.quality];
        assert.ok(info.tones.length >= 4 && info.tones.some(tone => tone > 11 || [9, 11].includes(tone)) || chord.quality === 'dim7', `${chord.quality}: a colour tone`);
        const voicing = voiceChord(chord, 2, previous, { low: 50, high: 76, size: 4, center: 62 });
        assert.equal(voicing.length, 4);
        assert.ok(voicing[0] >= 50 && voicing[3] <= 76, `${voicing}`);
        for (const note of voicing) assert.ok(chordPcs(chord, 2).includes(mod12(note)), `${note} in ${chord.quality}`);
        if (previous) { moved += voicing.reduce((sum, note, i) => sum + Math.abs(note - previous![i]), 0); changes++; }
        previous = voicing;
      }
    }
    assert.ok(moved / changes <= 9, `voices move ${moved / changes} semitones a change`);
  }
  // In the tunes, every comping note is a tone of the chord sounding.
  for (const mood of MOOD_IDS) {
    const t = byMood(mood);
    const tonic = mod12(t.plan.tonic);
    for (const event of t.events.filter(e => e.part === 'comp' || e.part === 'pad' || e.part === 'strings')) {
      const chord = chordAt(t, beatOf(t, event, -0.03));
      assert.ok(chordPcs(chord, tonic).includes(mod12(event.note)), `${mood} ${event.part} ${event.note} at beat ${beatOf(t, event).toFixed(2)}`);
    }
  }
});

test('the melody: strong-beat and long notes on chord tones, in the instrument\'s range; the head melody is the same every time A comes', () => {
  for (const mood of MOOD_IDS) {
    const t = byMood(mood);
    const plan = t.plan;
    const tonic = mod12(plan.tonic);
    const laid = MOODS[mood].laidBack;
    const lead = t.events.filter(event => event.part === 'lead');
    assert.ok(lead.length >= 40, `${mood}: ${lead.length} lead notes`);
    let landings = 0;
    for (const event of lead) {
      assert.ok(event.note >= LEAD_RANGE[plan.lead].low && event.note <= LEAD_RANGE[plan.lead].high, `${mood} lead ${event.note}`);
      assert.ok(event.vel > 0 && event.vel <= 1);
      const beat = beatOf(t, event, laid);
      const onStrong = Math.abs(beat - Math.round(beat)) < 0.06 && Math.round(beat) % 2 === 0;
      if (!onStrong && event.dur / t.beatSeconds < 1.45) continue;
      landings++;
      assert.ok(chordPcs(chordAt(t, Math.round(beat * 4) / 4), tonic).includes(mod12(event.note)), `${mood}: ${event.note} at beat ${beat.toFixed(2)}`);
    }
    assert.ok(landings >= 15);
    const soloist = plan.soloist === 'lead' ? plan.lead : plan.soloist === 'vibes' ? 'vibes' : 'keys';
    for (const event of t.events.filter(e => e.part === 'solo')) assert.ok(event.note >= LEAD_RANGE[soloist].low && event.note <= LEAD_RANGE[soloist].high);
    // The theme: the first six bars of every head (and the head out) carry the same notes.
    const heads = t.sections.filter(section => section.name === 'head' || section.name === 'out');
    const theme = (startBar: number) => lead.filter(event => {
      const bar = beatOf(t, event, laid) / 4 - startBar;
      return bar >= -0.02 && bar < 5.98;
    }).map(event => event.note);
    const first = theme(heads[0].startBar);
    assert.ok(first.length >= 4, `${mood}: theme ${first}`);
    for (const head of heads.slice(1)) assert.deepEqual(theme(head.startBar), first, `${mood}: head at bar ${head.startBar}`);
    // Melodic: several pitches, few repeats.
    assert.ok(new Set(lead.map(event => event.note)).size >= 6);
  }
});

test('swing: off-beat eighths of the ride, the shaker and the melody fall at the mood\'s swing; neon stays straight', () => {
  const velvet = byMood('velvet');
  const offsets = velvet.events.filter(e => e.part === 'ride').map(e => beatOf(velvet, e) % 1).filter(f => f > 0.3 && f < 0.9);
  assert.ok(offsets.length > 50);
  const mean = offsets.reduce((sum, f) => sum + f, 0) / offsets.length;
  assert.ok(Math.abs(mean - velvet.plan.swing) < 0.02 && velvet.plan.swing >= 0.6, `ride off-beats at ${mean.toFixed(3)} (swing ${velvet.plan.swing})`);
  const neon = byMood('neon');
  const straight = neon.events.filter(e => e.part === 'shaker').map(e => beatOf(neon, e) % 1).filter(f => f > 0.3 && f < 0.7);
  const straightMean = straight.reduce((sum, f) => sum + f, 0) / straight.length;
  assert.ok(Math.abs(straightMean - 0.5) < 0.02, `neon off-beats at ${straightMean}`);
  assert.equal(swingBeat(2.5, 0.64), 2.64);
  assert.equal(swingBeat(3, 0.64), 3);
  assert.ok(Math.abs(swingBeat(1 + 1 / 3, 0.64) - (1 + 1 / 3)) < 1e-12, 'triplets are not swung');
});

test('the bass: in range, the root on every downbeat; the walking line moves in quarters and leads into the next root', () => {
  for (const mood of MOOD_IDS) {
    const t = byMood(mood);
    const tonic = mod12(t.plan.tonic);
    const bass = t.events.filter(e => e.part === 'bass');
    for (const event of bass) assert.ok(event.note >= BASS_RANGE.low && event.note <= BASS_RANGE.high, `${mood} bass ${event.note}`);
    for (let bar = 0; bar < t.bars; bar++) {
      const downbeat = bass.find(e => Math.abs(beatOf(t, e) - bar * 4) < 0.08 && e.vel > 0.4);
      assert.ok(downbeat, `${mood}: a bass note on bar ${bar}`);
      assert.equal(mod12(downbeat!.note), rootPc(chordAt(t, bar * 4), tonic), `${mood}: root on bar ${bar}`);
    }
  }
  const t = byMood('velvet');
  assert.equal(t.plan.bassStyle.head, 'walk');
  const bass = t.events.filter(e => e.part === 'bass' && e.vel > 0.4);
  let approaches = 0, bars = 0;
  for (let bar = t.loopBar; bar < t.bars - 1; bar++) {
    const notes = bass.filter(e => Math.floor(beatOf(t, e, -0.03) / 4) === bar);
    assert.equal(notes.length, 4, `four quarter notes in bar ${bar}`);
    const next = bass.find(e => Math.floor(beatOf(t, e, -0.03) / 4) === bar + 1)!;
    const step = Math.abs(next.note - notes[3].note);
    bars++;
    if (step <= 2 || step === 5 || step === 7) approaches++;
  }
  assert.ok(approaches / bars >= 0.9, `${approaches}/${bars} bars lead into the next root`);
});

test('the drums: swirling brushes, a swinging ride or a soft machine by mood; never a kick on every beat', () => {
  for (const mood of MOOD_IDS) {
    const t = byMood(mood);
    const count = (part: string) => t.events.filter(e => e.part === part).length;
    const kicks = new Set(t.events.filter(e => e.part === 'kick').map(e => Math.round(beatOf(t, e))));
    assert.ok(kicks.size / (t.bars * 4) < 0.5, `${mood}: kicks on ${kicks.size} of ${t.bars * 4} beats`);
    if (mood === 'smoke' || mood === 'rain') assert.ok(count('swish') >= t.bars && count('brush') >= t.bars, `${mood}: brushes`);
    if (mood === 'velvet') assert.ok(count('ride') >= 6 * (t.bars - 8) && count('snap') > 0 && count('hat') > 0);
    if (mood === 'neon') {
      assert.ok(count('shaker') > 0);
      for (const snare of t.events.filter(e => e.part === 'snare')) assert.ok(Math.abs(beatOf(t, snare) % 4 - 2) < 0.06, 'the machine snare on 3 (half time)');
    }
  }
});

test('the city: rain, vinyl and traffic beds within the mood\'s ranges; a far siren, thunder or a car only inside the loop', () => {
  for (const seed of SEEDS) {
    const t = tune(seed);
    const range = MOODS[t.plan.mood].ambience;
    for (const bed of ['rain', 'vinyl', 'city'] as const) assert.ok(t.plan.ambience[bed] >= range[bed][0] - 0.005 && t.plan.ambience[bed] <= range[bed][1] + 0.005);
    for (const event of t.events.filter(e => e.part === 'siren' || e.part === 'thunder' || e.part === 'car')) {
      assert.ok(event.start >= t.loopStart && event.start + event.dur <= t.duration + 1e-6, `${event.part} at ${event.start}`);
    }
  }
  assert.ok(SEEDS.some(seed => tune(seed).events.some(e => e.part === 'siren')), 'a siren turns up in a batch');
});

test('the render: calm loudness (−16 LUFS), peaks under the ceiling, a seamless loop', () => {
  const t = generateTune({ seed: SEEDS[1], form: 'short', mood: 'rain' });
  const sampleRate = 8000;
  const { left, right } = renderTuneSync(t, sampleRate);
  assert.equal(left.length, Math.ceil(t.duration * sampleRate));
  let peak = 0;
  for (let k = 0; k < left.length; k++) {
    assert.ok(Number.isFinite(left[k]) && Number.isFinite(right[k]));
    peak = Math.max(peak, Math.abs(left[k]), Math.abs(right[k]));
  }
  assert.ok(peak <= CEILING + 0.01, `peak ${peak}`);
  const lufs = loudness(left, right, sampleRate);
  assert.ok(Math.abs(lufs - TARGET_LUFS) < 0.6 && TARGET_LUFS <= -15, `${lufs} LUFS`);
  // The loop: no drop in level at the end (nothing fades out) and no click across the seam.
  const loopStart = Math.round(t.loopStart * sampleRate);
  const rms = (channel: Float32Array, from: number, count: number) => Math.sqrt(channel.slice(from, from + count).reduce((sum, x) => sum + x * x, 0) / count);
  const window = 2 * sampleRate;
  const ratio = 20 * Math.log10(rms(left, left.length - window, window) / rms(left, loopStart, left.length - loopStart));
  assert.ok(ratio > -10, `the last two seconds ${ratio.toFixed(1)} dB under the loop's level`);
  let biggest = 0;
  for (let k = left.length - sampleRate / 4; k < left.length - 1; k++) biggest = Math.max(biggest, Math.abs(left[k + 1] - left[k]));
  assert.ok(Math.abs(left[loopStart] - left[left.length - 1]) <= biggest * 1.5 + 1e-3, 'the seam is no bigger a step than the music makes');
  // A part alone renders (balance checks), and a cut-off render stops where asked.
  const lead = renderTuneSync(t, sampleRate, { master: false, parts: ['lead'], seconds: 30 });
  assert.equal(lead.left.length, 30 * sampleRate);
  assert.ok(lead.left.some(x => Math.abs(x) > 1e-4));
});

test('the command line: a dry catalogue with titles, moods, keys and chords, into its own folder', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const out = mkdtempSync(join(tmpdir(), 'noir-'));
  try {
    execFileSync(process.execPath, ['--import', 'tsx', join(root, 'development/audio-studio/noir-jazz/render-noir.mjs'), '--generate=6', '--seed=11', '--dry', `--out=${out}`], { cwd: root, stdio: 'pipe' });
    const catalog = JSON.parse(readFileSync(join(out, 'catalog.json'), 'utf8'));
    assert.equal(catalog.tunes.length, 6);
    assert.equal(catalog.batchSeed, 11);
    assert.equal(new Set(catalog.tunes.map((entry: { title: string }) => entry.title)).size, 6);
    for (const entry of catalog.tunes) {
      assert.ok(MOOD_IDS.includes(entry.mood));
      assert.match(entry.chords.a, /\|/);
      assert.equal(entry.files, null);
    }
    assert.ok(existsSync(join(out, 'catalog.md')));
    const moods = execFileSync(process.execPath, ['--import', 'tsx', join(root, 'development/audio-studio/noir-jazz/render-noir.mjs'), '--list-moods'], { cwd: root, encoding: 'utf8' });
    for (const mood of MOOD_IDS) assert.match(moods, new RegExp(`^${mood}`, 'm'));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
