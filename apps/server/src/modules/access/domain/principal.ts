export type PrincipalBase =
  "anonymous" | "blocked" | "restricted_visitor" | "visitor" | "candidate" | "member";

export type RoleName = "organizer" | "admin" | "superadmin";

export type RoleGrant = {
  role: RoleName;
  scopeType: "global" | "event";
  scopeId: string | null;
};

export type MembershipFacts = {
  status: "active" | "suspended" | "terminated";
  number: string | null;
  honorary: boolean;
};

export type ApplicationFacts = {
  status: "draft" | "submitted" | "needs_info" | "approved" | "rejected" | "withdrawn";
  decidedAt: Date | null;
};

export type UserFacts = {
  userId: string;
  status: "active" | "blocked";
  erasedAt: Date | null;
  membership: MembershipFacts | null;
  application: ApplicationFacts | null;
  displayName: string | null;
  roles: RoleGrant[];
};

export type EffectivePrincipal = {
  userId: string | null;
  base: PrincipalBase;
  membershipStatus: MembershipFacts["status"] | null;
  membershipNumber: string | null;
  honorary: boolean | null;
  displayName: string | null;
  applicationStatus: ApplicationFacts["status"] | null;
  roles: RoleGrant[];
};

export type ResolveOptions = {
  now?: Date;
  /** Q02 cooldown days from settings (Assumed seed 90). */
  reapplyCooldownDays: number;
};

const IN_FLIGHT: ReadonlySet<ApplicationFacts["status"]> = new Set([
  "draft",
  "submitted",
  "needs_info",
]);

function withIdentity(
  partial: Omit<EffectivePrincipal, "honorary" | "displayName" | "applicationStatus">,
  user: UserFacts,
): EffectivePrincipal {
  return {
    ...partial,
    honorary: user.membership?.honorary ?? null,
    displayName: user.displayName,
    applicationStatus: user.application?.status ?? null,
  };
}

/**
 * Resolve effective principal per spec 0004 precedence.
 * Club roles (organizer) attach only for active members.
 * Global admin/superadmin always attach (spec 0007 admin login without membership).
 */
export function resolvePrincipal(
  user: UserFacts | null,
  options: ResolveOptions,
): EffectivePrincipal {
  if (!user) {
    return emptyPrincipal("anonymous");
  }

  let base: EffectivePrincipal;

  if (user.erasedAt !== null || user.status === "blocked") {
    base = withIdentity(
      {
        userId: user.userId,
        base: "blocked",
        membershipStatus: user.membership?.status ?? null,
        membershipNumber: user.membership?.number ?? null,
        roles: [],
      },
      user,
    );
  } else if (
    user.membership?.status === "terminated" ||
    user.membership?.status === "suspended"
  ) {
    base = withIdentity(
      {
        userId: user.userId,
        base: "restricted_visitor",
        membershipStatus: user.membership.status,
        membershipNumber: user.membership.number,
        roles: [],
      },
      user,
    );
  } else if (user.membership?.status === "active") {
    base = withIdentity(
      {
        userId: user.userId,
        base: "member",
        membershipStatus: "active",
        membershipNumber: user.membership.number,
        roles: user.roles,
      },
      user,
    );
  } else if (user.application && IN_FLIGHT.has(user.application.status)) {
    base = withIdentity(
      {
        userId: user.userId,
        base: "candidate",
        membershipStatus: null,
        membershipNumber: null,
        roles: [],
      },
      user,
    );
  } else if (user.application?.status === "approved") {
    // Spec 0009/0010: approved without membership stays candidate (should not happen after grant).
    base = withIdentity(
      {
        userId: user.userId,
        base: "candidate",
        membershipStatus: null,
        membershipNumber: null,
        roles: [],
      },
      user,
    );
  } else if (
    user.application?.status === "rejected" &&
    user.application.decidedAt &&
    options.reapplyCooldownDays > 0
  ) {
    const now = options.now ?? new Date();
    const elapsedMs = now.getTime() - user.application.decidedAt.getTime();
    const cooldownMs = options.reapplyCooldownDays * 24 * 60 * 60 * 1000;
    if (elapsedMs < cooldownMs) {
      base = withIdentity(
        {
          userId: user.userId,
          base: "restricted_visitor",
          membershipStatus: null,
          membershipNumber: null,
          roles: [],
        },
        user,
      );
    } else {
      base = withIdentity(
        {
          userId: user.userId,
          base: "visitor",
          membershipStatus: null,
          membershipNumber: null,
          roles: [],
        },
        user,
      );
    }
  } else {
    base = withIdentity(
      {
        userId: user.userId,
        base: "visitor",
        membershipStatus: null,
        membershipNumber: null,
        roles: [],
      },
      user,
    );
  }

  if (base.base === "blocked") return base;
  return withStaffRoles(base, user.roles);
}

/** Global admin/superadmin survive without active membership. Organizer stays member-only. */
function withStaffRoles(
  principal: EffectivePrincipal,
  roles: RoleGrant[],
): EffectivePrincipal {
  const staff = roles.filter(
    (r) => r.scopeType === "global" && (r.role === "admin" || r.role === "superadmin"),
  );
  if (staff.length === 0) return principal;
  const merged = [...principal.roles];
  for (const s of staff) {
    if (!merged.some((m) => m.role === s.role && m.scopeType === s.scopeType)) {
      merged.push(s);
    }
  }
  return { ...principal, roles: merged };
}

function emptyPrincipal(base: PrincipalBase): EffectivePrincipal {
  return {
    userId: null,
    base,
    membershipStatus: null,
    membershipNumber: null,
    honorary: null,
    displayName: null,
    applicationStatus: null,
    roles: [],
  };
}
