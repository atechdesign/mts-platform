export const USER_SETTINGS_TABS = ["users", "permissions"] as const;
export type UserSettingsTab = (typeof USER_SETTINGS_TABS)[number];

export const USER_SETTINGS_USER_GROUPS = [
  "admin",
  "government",
  "company",
] as const;
export type UserSettingsUserGroup =
  (typeof USER_SETTINGS_USER_GROUPS)[number];

export const USER_SETTINGS_ROLE_SCOPES = ["internal", "portal"] as const;
export type UserSettingsRoleScope =
  (typeof USER_SETTINGS_ROLE_SCOPES)[number];

function normalizeFromList<T extends string>(
  value: string | null | undefined,
  options: readonly T[],
  fallback: T,
): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

export function normalizeUserSettingsTab(
  value: string | null | undefined,
): UserSettingsTab {
  return normalizeFromList(value, USER_SETTINGS_TABS, "users");
}

export function normalizeUserSettingsUserGroup(
  value: string | null | undefined,
): UserSettingsUserGroup {
  return normalizeFromList(value, USER_SETTINGS_USER_GROUPS, "admin");
}

export function normalizeUserSettingsRoleScope(
  value: string | null | undefined,
): UserSettingsRoleScope {
  return normalizeFromList(value, USER_SETTINGS_ROLE_SCOPES, "internal");
}

export function setUserSettingsQuery(
  current: URLSearchParams,
  update: {
    tab?: UserSettingsTab;
    group?: UserSettingsUserGroup;
    scope?: UserSettingsRoleScope;
  },
): URLSearchParams {
  const next = new URLSearchParams(current);
  const tab = update.tab ?? normalizeUserSettingsTab(next.get("tab"));
  next.set("tab", tab);

  if (tab === "users") {
    next.set(
      "group",
      normalizeUserSettingsUserGroup(update.group ?? next.get("group")),
    );
    next.delete("scope");
  } else {
    next.set(
      "scope",
      normalizeUserSettingsRoleScope(update.scope ?? next.get("scope")),
    );
    next.delete("group");
  }

  return next;
}

export function buildUserSettingsHref(
  update: {
    tab?: UserSettingsTab;
    group?: UserSettingsUserGroup;
    scope?: UserSettingsRoleScope;
  } = {},
): string {
  return `/user-settings?${setUserSettingsQuery(
    new URLSearchParams(),
    update,
  ).toString()}`;
}
