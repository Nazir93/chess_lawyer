/** P02: primary CTA — BIP install, else open browser (iOS / Telegram), else copy. */
export function installPrimaryAction(opts: {
  hasDeferredPrompt: boolean;
  inTelegramBrowser: boolean;
  preferOpenBrowser: boolean;
}): "install" | "open_browser" | "copy_url" {
  if (opts.hasDeferredPrompt) return "install";
  if (opts.inTelegramBrowser || opts.preferOpenBrowser) return "open_browser";
  return "copy_url";
}

/** Show «Открыть в браузере» when BIP is absent and user may still be in-app. */
export function showOpenInBrowser(opts: {
  hasDeferredPrompt: boolean;
  inTelegramBrowser: boolean;
  preferOpenBrowser: boolean;
}): boolean {
  if (opts.hasDeferredPrompt) return false;
  return opts.inTelegramBrowser || opts.preferOpenBrowser;
}
