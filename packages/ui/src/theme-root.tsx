import { useEffect, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type Density = "default" | "compact";

export function applyThemeRoot(theme: ThemeMode, density: Density = "default") {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (density === "compact") root.dataset.density = "compact";
  else delete root.dataset.density;
}

export function useThemeRoot(theme: ThemeMode, density: Density = "default") {
  useEffect(() => {
    applyThemeRoot(theme, density);
  }, [theme, density]);
}

export function ThemeRoot({
  theme,
  density = "default",
  children,
}: {
  theme: ThemeMode;
  density?: Density;
  children?: ReactNode;
}) {
  useThemeRoot(theme, density);
  return <>{children}</>;
}
