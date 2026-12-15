/**
 * The rival's license card (R212): when the rival pulls up next to the player at the start line, a laminated card
 * slides in with its face, name, nickname (latin and katakana), the model of its car and its top speed,
 * its status against the player and a line it says. Original design (a street-racing "license", not any game's
 * rival box); styles in src/styles/battle.css.
 * With the card, the rival says its pre-race line (R228): since R238/R239 a minimalist phone rings over the card,
 * centred on it, and the line lands as a text message floating in 3D above the license; some send two or three,
 * typed one after the other (R243).
 */
import { faceBox } from '../battle/faces';
import { createIntroSms, type PhoneSound, type TalkSpeaker } from './rivalTalk';

export interface RivalCardData {
  id: string;
  name: string;
  nick: string;
  nickJp: string;
  /** Brand and model, as the car select names it. */
  car: string;
  power: string;
  color?: string;
  circuit: string;
  quote: string;
  beaten: boolean;
  /** "PRESS ENTER" glyph for skipping the scene. */
  confirmKey: string;
}

export interface RivalCard {
  show(data: RivalCardData): void;
  /** Bring in the letterbox, with the skip hint once the scene can be skipped. */
  skippable(on: boolean, confirmKey: string): void;
  /** The rival's pre-race line (R228): the phone rings over the card, then the messages land (R238, R239, R243). */
  say(speaker: TalkSpeaker, lines: readonly string[]): void;
  /** Use the same ringing phone and floating messages over the moving cars. */
  rolling(speaker: TalkSpeaker, lines: readonly string[], car: string, sounds: RollingIntroSounds, passAt: number): void;
  /** Runs the ring and the message on the scene's clock. */
  update(dt: number): void;
  /** The line being said (debug and tests). */
  readonly line: string;
  hide(): void;
}

interface RollingIntroSounds { engine: string; pass: string }
const ENGINE_SOUNDS = ['ゴロロ', 'ブォオン', 'ギュルル', 'ヴォォン', 'グルル', 'ブロロ', 'ウォォン', 'ゴオオ', 'バルル', 'ドロロ', 'ブオッ'];
const PASS_SOUNDS = ['ズバッ', 'ビューン', 'ゴウッ', 'ビュッ', 'ザッ', 'グワッ', 'シュン', 'キュッ', 'ギュン', 'バシュッ', 'ヒュン', 'ダッ', 'ビュウン'];

export function rollingIntroSoundsAt(index: number): RollingIntroSounds {
  return { engine: ENGINE_SOUNDS[index % ENGINE_SOUNDS.length], pass: PASS_SOUNDS[index % PASS_SOUNDS.length] };
}

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!));

/** A stable licence number for a rival id. */
function licenseNumber(id: string): string {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return `RC-${String(hash % 10000).padStart(4, '0')}`;
}

export function createRivalCard(parent: HTMLElement, sound?: (cue: PhoneSound) => void): RivalCard {
  const root = document.createElement('div');
  root.className = 'rc-root hidden';
  root.innerHTML = '<div class="rc-skip"></div><div class="rc-intro-name"><b></b><span></span></div><div class="rc-intro-sound" aria-hidden="true"></div><div class="rc-slot"></div>';
  parent.append(root);
  const slot = root.querySelector<HTMLElement>('.rc-slot')!;
  const skip = root.querySelector<HTMLElement>('.rc-skip')!;
  const introName = root.querySelector<HTMLElement>('.rc-intro-name')!;
  const introSound = root.querySelector<HTMLElement>('.rc-intro-sound')!;
  const sms = createIntroSms(sound);
  let rollingTime = 0;
  let passTime = 0;
  let passWord = '';
  const showSound = (word: string, delay: number, style: string) => {
    const beat = document.createElement('span');
    beat.className = `rc-intro-beat ${style}`;
    for (const [position, char] of [...word].entries()) {
      const glyph = document.createElement('i');
      glyph.textContent = char;
      glyph.style.setProperty('--beat', `${delay + position * .14}s`);
      beat.append(glyph);
    }
    introSound.append(beat);
  };
  return {
    show(data) {
      root.classList.remove('hidden');
      root.style.setProperty('--rival', data.color ?? '#3ddc6a');
      slot.innerHTML = `
        <article class="rc-card">
          <header class="rc-head"><b>RIVAL LICENSE</b><span>公道ライセンス</span><em>${licenseNumber(data.id)}</em></header>
          <div class="rc-body">
            <div class="rc-face"></div>
            <dl class="rc-info">
              <dt>NAME · 氏名</dt><dd class="rc-name">${escape(data.name)}</dd>
              <dt>CALL SIGN · 通り名</dt><dd class="rc-nick">${escape(data.nick)}<small>${escape(data.nickJp)}</small></dd>
              <dt>MACHINE · 愛車</dt><dd class="rc-car">${escape(data.car)}<small>${escape(data.power)}</small></dd>
            </dl>
          </div>
          <footer class="rc-foot"><q>${escape(data.quote)}</q><span>${escape(data.circuit)} · ${data.beaten ? 'WIN ✓' : 'INVICTO'}</span></footer>
          <i class="rc-holo" aria-hidden="true"></i>
        </article>`;
      slot.querySelector('.rc-face')!.append(faceBox(data.id, data.nick, { size: 'lg', side: 'rival', label: false, expression: 'signature' }));
      // The message floats over the card, centred on it (R238).
      slot.append(sms.root);
      const card = slot.querySelector<HTMLElement>('.rc-card')!;
      card.classList.remove('in');
      void card.offsetWidth;
      card.classList.add('in');
    },
    skippable(on, confirmKey) {
      skip.textContent = on ? `${confirmKey} · PULAR` : '';
      root.classList.toggle('can-skip', on);
      // The letterbox comes in with the scene; the card itself waits for show().
      root.classList.remove('hidden');
    },
    say(speaker, lines) {
      if (!sms.root.isConnected) slot.append(sms.root);
      sms.say(speaker, lines);
    },
    rolling(speaker, lines, car, sounds, passAt) {
      root.classList.remove('hidden');
      root.classList.add('rc-rolling');
      root.style.setProperty('--rival', speaker.color);
      introName.querySelector('b')!.textContent = speaker.nick;
      introName.querySelector('span')!.textContent = car;
      const portrait = faceBox(speaker.id, speaker.nick, { label: false, expression: 'talk' });
      portrait.classList.add('rc-speaker');
      slot.replaceChildren(portrait, sms.root);
      if (lines.length) sms.say(speaker, lines);
      rollingTime = 0;
      passTime = passAt;
      passWord = sounds.pass;
      introSound.replaceChildren();
      showSound(sounds.engine, .32, 'rc-intro-engine');
    },
    update(dt) {
      sms.update(dt);
      if (root.classList.contains('rc-rolling')) {
        rollingTime += dt;
        if (rollingTime >= passTime) { showSound(passWord, 0, 'rc-intro-pass'); passTime = Infinity; }
      }
    },
    get line() { return sms.line; },
    hide() {
      root.classList.add('hidden');
      root.classList.remove('can-skip', 'rc-rolling');
      sms.clear();
      introSound.replaceChildren();
      slot.replaceChildren();
      skip.textContent = '';
    },
  };
}
