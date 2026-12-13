import { lazy, Suspense } from "react";
import { AuroraBackdrop, ThemeRoot } from "@lcc/ui";
import { AuthBootstrap } from "./features/auth/Bootstrap.js";
import { UpdateBanner } from "./platform/pwa/update-banner.js";
import { usePlatformTheme } from "./platform/theme.js";

const GalleryPage = import.meta.env.DEV
  ? lazy(() => import("./dev/GalleryPage.js").then((m) => ({ default: m.GalleryPage })))
  : null;

export function App() {
  const { theme, setTheme } = usePlatformTheme();
  const isGallery =
    import.meta.env.DEV && window.location.pathname.startsWith("/__gallery");

  if (isGallery && GalleryPage) {
    return (
      <Suspense fallback={null}>
        <GalleryPage />
      </Suspense>
    );
  }

  return (
    <ThemeRoot theme={theme}>
      <AuroraBackdrop />
      <UpdateBanner />
      <AuthBootstrap theme={theme} setTheme={setTheme} />
    </ThemeRoot>
  );
}
