export type VisibilityFlags = {
  telegram: boolean;
  about: boolean;
  profession: boolean;
  showInCatalog: boolean;
};

export const DEFAULT_VISIBILITY: VisibilityFlags = {
  telegram: false,
  about: false,
  profession: false,
  showInCatalog: true,
};

export function normalizeVisibilityFlags(raw: unknown): VisibilityFlags {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    telegram: o.telegram === true,
    about: o.about === true,
    profession: o.profession === true,
    showInCatalog: o.showInCatalog === false ? false : true,
  };
}

export function mergeVisibilityFlags(
  current: unknown,
  patch: Partial<VisibilityFlags> | undefined,
): VisibilityFlags {
  const base = normalizeVisibilityFlags(current);
  if (!patch) return base;
  return {
    telegram: patch.telegram === undefined ? base.telegram : Boolean(patch.telegram),
    about: patch.about === undefined ? base.about : Boolean(patch.about),
    profession:
      patch.profession === undefined ? base.profession : Boolean(patch.profession),
    showInCatalog:
      patch.showInCatalog === undefined
        ? base.showInCatalog
        : Boolean(patch.showInCatalog),
  };
}
