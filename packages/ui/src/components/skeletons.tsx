export function Skeleton({
  width = "100%",
  height = 16,
}: {
  width?: string | number;
  height?: string | number;
}) {
  return (
    <span className="lcc-skeleton" style={{ width, height, display: "inline-block" }} />
  );
}

export function SkeletonEventCard() {
  return (
    <div className="lcc-event-card" aria-hidden>
      <Skeleton height={180} />
      <div className="lcc-event-card__body">
        <Skeleton height={24} width="70%" />
        <Skeleton height={16} width="55%" />
        <Skeleton height={16} width="90%" />
        <Skeleton height={44} width="40%" />
      </div>
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="lcc-row" aria-hidden>
      <Skeleton width={32} height={32} />
      <Skeleton height={16} />
      <Skeleton width={48} height={16} />
    </div>
  );
}

export function SkeletonMetrics() {
  return (
    <div className="lcc-metrics" aria-hidden>
      <Skeleton height={72} />
      <Skeleton height={72} />
      <Skeleton height={72} />
      <Skeleton height={72} />
    </div>
  );
}

export function SkeletonTableRow() {
  return <SkeletonRow />;
}
