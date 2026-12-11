import type { TaxiView } from '../taxiRush';
import { taxiRatingText, taxiStars } from './taxiStars';

const CONTACTS = [
  { name: 'Skye', look: 'gold' },
  { name: 'Maya', look: 'teal' },
  { name: 'Chloe', look: 'platinum' },
  { name: 'Nina', look: 'plum' },
];
const FALLBACK_CONTACT = { name: 'Lia', portrait: 'assets/ui/heart-lia.webp' };

export interface HeartForkView {
  easy: string;
  hard: string;
  distance: number;
}

export function createHeartPhone(parent: HTMLElement) {
  const root = document.createElement('aside');
  root.className = 'rp heart-phone';
  root.hidden = true;
  root.innerHTML = `
    <div class="hp-handset">
      <img alt="" width="264" height="264" decoding="async">
      <div class="hp-contact"><strong><b></b></strong><small>Passenger</small></div>
    </div>
    <div class="rp-bubble hp-bubble">
      <div class="hp-message" aria-live="polite"><strong></strong><p></p></div>
      <small class="hp-detail"></small>
      <small class="hp-trip"></small>
      <div class="taxi-stars hp-stars" role="progressbar" aria-label="Stars" aria-valuemin="0" aria-valuemax="5" aria-valuenow="0">
        <span aria-hidden="true">${taxiStars(0)}</span>
      </div>
    </div>
    <div class="hp-rating" aria-live="polite" hidden>
      <small></small><strong></strong><span class="taxi-stars" aria-hidden="true"></span>
    </div>`;
  parent.append(root);
  const portrait = root.querySelector('img')!;
  const contact = root.querySelector<HTMLElement>('.hp-contact b')!;
  const title = root.querySelector<HTMLElement>('.hp-message strong')!;
  const instruction = root.querySelector<HTMLElement>('.hp-message p')!;
  const detail = root.querySelector<HTMLElement>('.hp-detail')!;
  const tripNote = root.querySelector<HTMLElement>('.hp-trip')!;
  const meter = root.querySelector<HTMLElement>('.hp-stars')!;
  const stars = [...meter.querySelectorAll<HTMLElement>('i')];
  const rating = root.querySelector<HTMLElement>('.hp-rating')!;
  const ratingLabel = rating.querySelector('small')!;
  const ratingValue = rating.querySelector('strong')!;
  const ratingStars = rating.querySelector('span')!;
  let shownRating: TaxiView['stageRating'] = null;
  let shownProgress = -1;
  let look = -1;
  const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
  function setContact(name: string, src: string) {
    portrait.src = src;
    text(contact, name);
    root.setAttribute('aria-label', `Passenger ${name}`);
  }

  return {
    async prepare() {
      shownRating = null;
      rating.hidden = true;
      const roll = Math.floor(Math.random() * (CONTACTS.length - (look < 0 ? 0 : 1)));
      look = look < 0 || roll < look ? roll : roll + 1;
      const selected = CONTACTS[look];
      setContact(selected.name, `assets/ui/heart-lia-${selected.look}.webp`);
      try { await portrait.decode(); }
      catch {
        setContact(FALLBACK_CONTACT.name, FALLBACK_CONTACT.portrait);
        await portrait.decode().catch(() => {});
      }
    },
    update(view?: TaxiView, fork?: HeartForkView) {
      root.hidden = !view;
      parent.toggleAttribute('data-heart-phone', !!view);
      if (!view) return;
      if (!portrait.getAttribute('src')) setContact(FALLBACK_CONTACT.name, FALLBACK_CONTACT.portrait);
      const trip = view.trip;
      const sms = !view.call && !fork && view.phase === 'waiting';
      tripNote.hidden = !!view.call;
      text(tripNote, trip.failed ? `Tip lost · ${trip.label}`
        : `Tip +${trip.bonus.toLocaleString('en-US')} · ${trip.label}${trip.target ? ' ' + trip.banked.toLocaleString('en-US') + ' / ' + trip.target.toLocaleString('en-US') : ''}`);
      tripNote.classList.toggle('lost', trip.failed);
      const route = !view.call && fork && view.phase !== 'active' && view.phase !== 'ready';
      root.classList.toggle('penalty', view.penalty);
      root.classList.toggle('complete', !route && view.phase === 'result');
      text(title, view.call ? 'Incoming pickup call' : sms ? 'Message from your passenger' : route ? 'Which route are we taking?' : view.phase === 'waiting' ? 'Keep the meter running.' : view.title);
      text(instruction, view.call ?? (sms ? trip.instruction : route ? `← ${fork.easy}\n→ ${fork.hard}` : view.instruction));
      text(detail, view.call ? '' : route ? `EASY LEFT · HARD RIGHT\nIN ${Math.ceil(fork.distance)} M`
        : view.tier === 'NORMAL' ? view.detail : `${view.tier} · ${view.detail}`);
      meter.hidden = !!route || view.phase === 'waiting';
      if (shownRating !== view.stageRating) {
        shownRating = view.stageRating;
        rating.hidden = !shownRating;
        if (shownRating) {
          text(ratingLabel, `STAGE ${shownRating.stage} · PASSENGER RATING`);
          text(ratingValue, `${taxiRatingText(shownRating.stars)} / 5.0`);
          ratingStars.innerHTML = taxiStars(shownRating.stars);
        }
      }
      const progress = route ? 0 : Math.round(view.progress * 500) / 100;
      if (shownProgress === progress) return;
      shownProgress = progress;
      meter.setAttribute('aria-valuenow', String(progress));
      stars.forEach((star, index) => {
        const fill = Math.max(0, Math.min(100, (progress - index) * 100));
        star.style.setProperty('--fill', `${fill}%`);
        star.classList.toggle('beating', fill > 0);
      });
    },
  };
}
