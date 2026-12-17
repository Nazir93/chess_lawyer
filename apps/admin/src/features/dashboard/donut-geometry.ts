export type DonutInput = {
  key: string;
  value: number;
};

export type DonutArc = {
  key: string;
  share: number;
  dash: number;
  rest: number;
  offset: number;
};

/** SVG ring arcs via stroke-dasharray; zero segments skipped; gap between arcs. */
export function buildDonutArcs(
  items: readonly DonutInput[],
  circumference: number,
  gap: number,
): DonutArc[] {
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0 || circumference <= 0) {
    return [];
  }
  const useGap = visible.length > 1 ? gap : 0;
  let cumulative = 0;
  return visible.map((item) => {
    const share = item.value / total;
    const span = share * circumference;
    const dash = Math.max(span - useGap, 0.001);
    const arc: DonutArc = {
      key: item.key,
      share,
      dash,
      rest: circumference - dash,
      offset: -(cumulative + useGap / 2),
    };
    cumulative += span;
    return arc;
  });
}

export function formatSharePercent(share: number): string {
  if (!Number.isFinite(share) || share <= 0) {
    return "0%";
  }
  if (share < 0.01) {
    return "<1%";
  }
  return `${Math.round(share * 100)}%`;
}
