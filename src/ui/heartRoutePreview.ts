import type { HeartArea, HeartFigure } from '../heartRoads';

const ILLUSTRATIONS: Record<HeartFigure, string> = {
  lighthouse: '<path fill="#437980" d="M0 45h64v19H0z"/><path fill="#fee0a8" opacity=".8" d="M31 26 0 19v15l31-4z"/><path fill="#faf0d7" d="M27 47l3-20h7l4 20z"/><path fill="#f99b80" d="M29 31h9l1 5H28zm2-9h6l4 5H27z"/><path fill="#10303e" d="m0 54 32-10 13 3 19 12v5H0z"/>',
  cliffs: '<path fill="#316476" d="M0 46h64v18H0z"/><path fill="#506b9e" d="m64 27-20 2-4 9-13 1-3 18h40z"/><path fill="#293c65" d="m64 34-15 4-5 8-20 11 40 3z"/><path stroke="#84b2c6" opacity=".7" d="M2 53h13m-7 5h14m20 1h14"/>',
  salt: '<path fill="#8ea4aa" d="M0 42h64v22H0z"/><path fill="#c7dbda" d="M0 45h64v3H0zm0 9 38-4 26 4v4z"/><path fill="#6e93a1" d="M0 51h64v2H0zm0 10 26-3 38 2v4H0z"/><path fill="#dfe6db" d="m16 42 5-4 10 4zm28 9 5-4 9 4z"/>',
  towers: '<path fill="#263052" d="M0 49h64v15H0zM15 33h10v19H15zm14-13h12v34H29zm16 14h9v22h-9z"/><path stroke="#ffd78b" stroke-width="2" stroke-dasharray="2 3" d="M19 36v13m14-25v27m4-27v27m12-14v14"/>',
  pine: '<path fill="#3a726d" d="m0 47 16-17 14 15 19-16 15 12v23H0z"/><path fill="#163e44" d="m11 30-9 21h18zm17 10-9 19h18zm24-12L41 55h22z"/><path fill="#347780" d="m15 64 10-5 12-1 10 4 17 2z"/>',
  peaks: '<path fill="#6376a2" d="M0 51l20-24 12 14 12-24 20 32v15H0z"/><path fill="#b0c5e3" d="m15 32 5-5 5 6-5-2zm23-4 6-11 8 13-8-5z"/><path fill="#30476b" d="m0 55 22-7 16 5 26-9v20H0z"/>',
  domes: '<path fill="#334866" d="m0 54 22-8 18 4 24-9v23H0z"/><path fill="#99adc9" d="M6 49a12 12 0 0 1 24 0zm22-4a15 15 0 0 1 30 0z"/><path fill="#d5e8f5" d="m43 30 2 15h-4z"/><path fill="#667c9f" d="M5 49h26v6H5zm22-4h32v8H27z"/><path stroke="#ffd78b" d="M34 48h5m8 0h5"/>',
  bridge: '<path fill="#326577" d="M0 54h64v10H0z"/><path fill="none" stroke="#9abccf" d="M0 45q12-2 17-17 13 24 29 0 5 11 18 15M17 28v30m29-30v30"/><path stroke="#eabf87" stroke-width="2" d="M0 46h64"/><path stroke="#526888" stroke-width="3" d="M17 30v23m29-23v23"/>',
  casino: '<path fill="#34647d" d="M0 53h64v11H0z"/><path fill="#5d3b65" d="M10 52V31h44v21z"/><path fill="#8b5170" d="M17 31V21h30v10z"/><path stroke="#f7b26d" stroke-width="2" d="M10 32h44M12 44h40M17 22h30"/><path fill="#ffc778" d="m32 15 5 8-5 8-5-8z"/><path fill="#1e4660" d="M0 54h64v3H0z"/><path stroke="#64d4d2" d="M4 60h13m6-1h21m6 3h10"/>',
};

function illustration(figure: HeartFigure): string {
  return `<svg aria-hidden="true" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <path fill="#172640" d="M0 0h64v64H0z"/><path fill="#263756" d="M0 25h64v39H0z"/>
    <path fill="#c3daeb" d="M8 13h1v1H8zM18 21h1v1h-1zM30 10h1v1h-1zM41 22h1v1h-1zM57 7h1v1h-1z"/>
    <circle cx="48" cy="13" r="5" fill="#f6dfb2"/>${ILLUSTRATIONS[figure]}</svg>`;
}

export interface HeartRoutePreview {
  easy?: HeartArea;
  hard?: HeartArea;
  next?: HeartArea;
  side?: 'left' | 'right';
}

export function createHeartRoutePreview(parent: HTMLElement) {
  const root = document.createElement('aside');
  root.className = 'rh-heart-preview';
  root.setAttribute('aria-live', 'polite');
  parent.append(root);
  let previous: HeartRoutePreview | undefined;
  return (view?: HeartRoutePreview) => {
    if (view?.next === previous?.next && view?.easy === previous?.easy && view?.hard === previous?.hard) return;
    previous = view;
    const areas = view?.next ? [[view.next, undefined]] as const
      : view?.easy && view.hard ? [[view.easy, 'left'], [view.hard, 'right']] as const : [];
    root.toggleAttribute('data-next-area', !!view?.next);
    root.dataset.side = view?.side ?? '';
    root.innerHTML = areas.map(([area, direction]) => {
      const signal = direction ? `<i class="rh-heart-turn" data-direction="${direction}" aria-hidden="true"></i>` : '';
      return `<div class="rh-heart-card">${illustration(area.figure)}
        <small>${direction === 'left' ? signal : ''}NEXT STAGE${direction === 'right' ? signal : ''}</small><strong>${area.name}</strong>
      </div>`;
    }).join('');
  };
}
