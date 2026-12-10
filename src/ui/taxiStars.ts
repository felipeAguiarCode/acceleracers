const STAR_COUNT = 5;

export const taxiRatingText = (stars: number | null) => stars === null ? '—' : (Math.round(stars * 10) / 10).toFixed(1);

export function taxiStars(stars: number): string {
  return Array.from({ length: STAR_COUNT }, (_, index) => {
    const fill = Math.max(0, Math.min(100, (stars - index) * 100));
    return `<i style="--fill:${fill}%;--beat:${index * 90}ms"><b>★</b>★</i>`;
  }).join('');
}
