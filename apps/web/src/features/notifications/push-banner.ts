/** S16: install banner vs enable-push vs hidden. */
export type InboxPushBannerKind = "install" | "enable" | "hidden";

export function inboxPushBannerKind(opts: {
  webPushPref: boolean;
  pushSupported: boolean;
  standalone: boolean;
  pushSubscribed: boolean;
  /** iOS Safari exposes Push only after Home Screen install. */
  iosLike?: boolean;
}): InboxPushBannerKind {
  if (!opts.webPushPref || opts.pushSubscribed) {
    return "hidden";
  }
  if (opts.standalone) {
    return opts.pushSupported ? "enable" : "hidden";
  }
  // Browser tab: show install when Push works now, or on iOS where Push appears only after install.
  if (opts.pushSupported || opts.iosLike) {
    return "install";
  }
  return "hidden";
}
