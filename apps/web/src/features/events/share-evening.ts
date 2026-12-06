import type {
  EventDetail,
  MeResponse,
  TournamentStandingsResponse,
} from "@lcc/contracts";

export type ShareEveningPayload = {
  brand: string;
  evening: string;
  title: string;
  name: string;
  place: number;
  field: number;
  placeLabel: string;
  points: number;
  pointsLabel: string;
  pointsUnit: string;
  venue: string;
  date: string;
  siteLabel: string;
  ratingDelta?: string | null;
  ratingSub?: string | null;
};

export function shouldShowShareEvening(
  detail: Pick<EventDetail, "status"> | null,
  standings: Pick<TournamentStandingsResponse, "standings"> | null,
  me: Pick<MeResponse, "membershipNumber"> | null,
): boolean {
  if (!detail || detail.status !== "completed" || !standings || !me) return false;
  return findOwnStanding(standings.standings, me.membershipNumber) != null;
}

export function findOwnStanding<
  T extends { membershipNumber?: string; place: number; points: number },
>(standings: T[], membershipNumber: string | null | undefined): T | null {
  if (!membershipNumber) return null;
  return standings.find((row) => row.membershipNumber === membershipNumber) ?? null;
}

export function appendRatingDelta(text: string, ratingDelta?: string | null): string {
  if (!ratingDelta) return text;
  return `${text}\n${ratingDelta}`;
}

function cssToken(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = "…";
  let end = text.length;
  while (end > 0) {
    const next = `${text.slice(0, end)}${ellipsis}`;
    if (ctx.measureText(next).width <= maxWidth) return next;
    end -= 1;
  }
  return ellipsis;
}

export async function renderShareEveningPng(
  payload: ShareEveningPayload,
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const bg = cssToken("--lcc-surface", "canvas");
  const fg = cssToken("--lcc-fg", "canvastext");
  const muted = cssToken("--lcc-muted", "gray");
  const accent = cssToken("--lcc-accent", "goldenrod");
  const maxText = canvas.width - 96;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accent;
  ctx.font = "600 22px sans-serif";
  ctx.fillText(ellipsize(ctx, payload.brand.toUpperCase(), 320), 48, 64);
  ctx.textAlign = "right";
  ctx.fillText(
    ellipsize(ctx, payload.evening.toUpperCase(), 280),
    canvas.width - 48,
    64,
  );
  ctx.textAlign = "left";

  ctx.fillStyle = muted;
  ctx.font = "400 22px sans-serif";
  ctx.fillText(ellipsize(ctx, payload.title, maxText), 48, 120);

  ctx.fillStyle = fg;
  ctx.font = "600 36px serif";
  ctx.fillText(ellipsize(ctx, payload.name, maxText), 48, 180);

  ctx.fillStyle = accent;
  ctx.font = "700 120px serif";
  ctx.fillText(String(payload.place), 48, 340);
  ctx.fillStyle = fg;
  ctx.font = "400 32px sans-serif";
  ctx.fillText(ellipsize(ctx, payload.placeLabel, 420), 200, 320);

  ctx.strokeStyle = muted;
  ctx.strokeRect(48, 380, 280, 120);
  ctx.strokeRect(360, 380, 280, 120);
  ctx.fillStyle = fg;
  ctx.font = "700 48px sans-serif";
  ctx.fillText(payload.pointsLabel, 72, 450);
  ctx.font = "400 22px sans-serif";
  ctx.fillStyle = muted;
  ctx.fillText(payload.pointsUnit, 72, 480);
  if (payload.ratingDelta) {
    ctx.fillStyle = fg;
    ctx.font = "700 48px sans-serif";
    ctx.fillText(payload.ratingDelta, 384, 450);
    if (payload.ratingSub) {
      ctx.font = "400 22px sans-serif";
      ctx.fillStyle = muted;
      ctx.fillText(payload.ratingSub, 384, 480);
    }
  }

  ctx.fillStyle = muted;
  ctx.font = "400 24px sans-serif";
  ctx.fillText(ellipsize(ctx, payload.venue, maxText), 48, 580);
  ctx.fillText(ellipsize(ctx, payload.date, maxText), 48, 620);
  ctx.fillStyle = fg;
  ctx.font = "600 24px sans-serif";
  ctx.fillText(ellipsize(ctx, payload.siteLabel, maxText), 48, 680);

  return await new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export type ShareEveningResult = "shared" | "copied" | "cancelled" | "failed";

function isAbortError(err: unknown): boolean {
  return (
    !!err &&
    typeof err === "object" &&
    "name" in err &&
    (err as { name: string }).name === "AbortError"
  );
}

export async function shareEveningResult(
  text: string,
  file?: Blob | null,
): Promise<ShareEveningResult> {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  try {
    if (file && nav?.canShare) {
      const shareFile = new File([file], "lcc-evening.png", { type: "image/png" });
      if (nav.canShare({ files: [shareFile] })) {
        await nav.share({ text, files: [shareFile] });
        return "shared";
      }
    }
    if (nav?.share) {
      await nav.share({ text });
      return "shared";
    }
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text);
      return "copied";
    }
    return "failed";
  } catch (err) {
    if (isAbortError(err)) return "cancelled";
    try {
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(text);
        return "copied";
      }
    } catch {
      /* clipboard unavailable after share failure */
    }
    return "failed";
  }
}
