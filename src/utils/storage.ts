import {
  AppSettings,
  AuditEntry,
  CustomTerm,
  MappingEntry,
  MaskProfile,
  MaskRule,
} from '../types/masking';

const KEYS = {
  theme: 'maskforge_theme_v1',
  settings: 'maskforge_settings_v1',
  customRules: 'maskforge_custom_rules_v1',
  customProfiles: 'maskforge_custom_profiles_v1',
  profileRuleOverrides: 'maskforge_profile_rule_overrides_v1',
  customTerms: 'maskforge_custom_terms_v1',
  allowlist: 'maskforge_allowlist_v1',
  auditLogs: 'maskforge_audit_logs_v1',
  mappingCache: 'maskforge_mapping_cache_v1',
};

export const DEFAULT_SETTINGS: AppSettings = {
  strategy: 'reversible',
  categoryStrategies: {},
  placeholder: {
    style: 'bracket_cn',
    padDigits: 2,
    useEnglishLabel: false,
  },
  mappingScope: 'task',
  persistMappingLocally: false, // Privacy-safe default: keep plaintext mappings in memory only
  privacyAuditOnly: true,
  fuzzyRestore: true,
  revealOriginalsInVault: false,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently
  }
}

export const storage = {
  getTheme(): 'light' | 'dark' {
    const saved = readJson<'light' | 'dark' | null>(KEYS.theme, null);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'light';
  },
  setTheme(theme: 'light' | 'dark') {
    writeJson(KEYS.theme, theme);
  },

  getSettings(): AppSettings {
    return { ...DEFAULT_SETTINGS, ...readJson<Partial<AppSettings>>(KEYS.settings, {}) };
  },
  setSettings(settings: AppSettings) {
    writeJson(KEYS.settings, settings);
  },

  getCustomRules(): MaskRule[] {
    return readJson<MaskRule[]>(KEYS.customRules, []);
  },
  setCustomRules(rules: MaskRule[]) {
    writeJson(KEYS.customRules, rules);
  },

  getCustomProfiles(): MaskProfile[] {
    return readJson<MaskProfile[]>(KEYS.customProfiles, []);
  },
  setCustomProfiles(profiles: MaskProfile[]) {
    writeJson(KEYS.customProfiles, profiles);
  },

  getProfileRuleOverrides(): Record<string, string[]> {
    return readJson<Record<string, string[]>>(KEYS.profileRuleOverrides, {});
  },
  setProfileRuleOverrides(overrides: Record<string, string[]>) {
    writeJson(KEYS.profileRuleOverrides, overrides);
  },

  getCustomTerms(): CustomTerm[] {
    return readJson<CustomTerm[]>(KEYS.customTerms, []);
  },
  setCustomTerms(terms: CustomTerm[]) {
    writeJson(KEYS.customTerms, terms);
  },

  getAllowlist(fallback: string[]): string[] {
    return readJson<string[]>(KEYS.allowlist, fallback);
  },
  setAllowlist(list: string[]) {
    writeJson(KEYS.allowlist, list);
  },

  getAuditLogs(): AuditEntry[] {
    return readJson<AuditEntry[]>(KEYS.auditLogs, []);
  },
  setAuditLogs(logs: AuditEntry[]) {
    writeJson(KEYS.auditLogs, logs.slice(0, 300));
  },

  getMappingCache(): MappingEntry[] {
    return readJson<MappingEntry[]>(KEYS.mappingCache, []);
  },
  setMappingCache(entries: MappingEntry[]) {
    writeJson(KEYS.mappingCache, entries);
  },
  clearMappingCache() {
    try {
      window.localStorage.removeItem(KEYS.mappingCache);
    } catch {
      // ignore
    }
  },
};
