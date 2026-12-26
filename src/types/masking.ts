export type EntityCategory =
  | 'person'
  | 'contact'
  | 'credential'
  | 'organization'
  | 'location'
  | 'network'
  | 'secret'
  | 'financial'
  | 'date'
  | 'medical'
  | 'custom';

/** Global default strategy (excludes 'inherit' and 'keep') */
export type MaskStrategy =
  | 'reversible'
  | 'synthetic'
  | 'partial'
  | 'generalize'
  | 'hmac'
  | 'redact';

/** Per-category override strategy */
export type CategoryStrategy = 'inherit' | MaskStrategy | 'keep';

export type PlaceholderStyle = 'bracket_cn' | 'double_curly' | 'xml_tag' | 'plain_cn';

/**
 * Mapping scope prevents unintended cross-task correlation leakage:
 * - single: fresh numbering for every masking run
 * - task: consistent tokens within the current isolated task ID
 */
export type MappingScope = 'single' | 'task';

export type AppView = 'workbench' | 'vault' | 'rules' | 'audit';

export interface MaskRule {
  id: string;
  name: string;
  description: string;
  category: EntityCategory;
  /** Chinese placeholder base word, e.g. 人员, 手机, 身份证 */
  labelCn: string;
  /** English/ASCII placeholder base word, e.g. PERSON, PHONE, ID_CARD */
  labelEn: string;
  /** JavaScript regular expression pattern string (without surrounding slashes) */
  pattern: string;
  /** Regex flags, e.g. "g", "gi", "gm" */
  flags: string;
  /** Which capturing group holds the sensitive value to replace (0 = full match, 1 = first group) */
  captureGroup: number;
  /** Higher priority wins when two matches overlap */
  priority: number;
  enabled: boolean;
  isCustom?: boolean;
  /** Example snippet for quick testing */
  sample?: string;
}

export interface MaskProfile {
  id: string;
  name: string;
  shortName: string;
  description: string;
  audience: string;
  isBuiltIn: boolean;
  enabledRuleIds: string[];
  sampleText: string;
}

export interface CustomTerm {
  id: string;
  term: string;
  category: EntityCategory;
  labelCn: string;
  labelEn: string;
  caseSensitive: boolean;
  note?: string;
  source?: 'manual' | 'ner_import';
}

export interface MatchSpan {
  id: string;
  start: number;
  end: number;
  original: string;
  token: string;
  strategyUsed: Exclude<CategoryStrategy, 'inherit'>;
  ruleId: string;
  ruleName: string;
  category: EntityCategory;
  labelCn: string;
  labelEn: string;
  source: 'regex' | 'dictionary';
}

export interface MappingEntry {
  /** Unique token or masked output string */
  token: string;
  /** Normalized key used for deduplication */
  key: string;
  original: string;
  category: EntityCategory;
  strategyUsed: Exclude<CategoryStrategy, 'inherit'>;
  labelCn: string;
  labelEn: string;
  ruleId: string;
  ruleName: string;
  source: 'regex' | 'dictionary';
  count: number;
  firstSeenAt: string;
  taskId?: string;
}

export type LeakSeverity = 'high' | 'medium' | 'info';

export interface LeakIssue {
  id: string;
  severity: LeakSeverity;
  type: 'residual_original' | 'unmasked_pattern' | 'token_conflict' | 'muted_sensitive' | 'reidentification_risk';
  title: string;
  detail: string;
  sample?: string;
}

export interface LeakCheckReport {
  passed: boolean;
  highCount: number;
  mediumCount: number;
  infoCount: number;
  issues: LeakIssue[];
}

export interface MaskResult {
  originalText: string;
  maskedText: string;
  spans: MatchSpan[];
  maskedSpans: Array<{
    start: number;
    end: number;
    token: string;
    original: string;
    strategyUsed: Exclude<CategoryStrategy, 'inherit'>;
    category: EntityCategory;
    ruleName: string;
    spanId: string;
  }>;
  entries: MappingEntry[];
  categoryCounts: Record<EntityCategory, number>;
  totalReplacements: number;
  uniqueCount: number;
  dictionaryHits: number;
  /** Keyed HMAC-SHA256 fingerprint of the masked text (never plaintext) */
  fingerprint: string;
  leakReport: LeakCheckReport;
}

export interface RestoreSpan {
  start: number;
  end: number;
  token: string;
  restored: string;
  category: EntityCategory;
  ruleName: string;
  fuzzyMatched: boolean;
}

export interface RestoreResult {
  inputText: string;
  restoredText: string;
  spans: RestoreSpan[];
  restoredCount: number;
  uniqueRestoredCount: number;
  unresolvedTokens: string[];
  unusedTokens: string[];
}

export type AuditAction =
  | 'mask'
  | 'restore'
  | 'export_masked'
  | 'export_mapping'
  | 'import_mapping'
  | 'export_audit'
  | 'profile_change'
  | 'rule_update'
  | 'new_task'
  | 'rotate_key'
  | 'clear_session';

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: AuditAction;
  profileName: string;
  taskId: string;
  summary: string;
  totalEntities: number;
  uniqueEntities: number;
  categoryBreakdown: Partial<Record<EntityCategory, number>>;
  payloadHash: string;
  note?: string;
}

export interface PlaceholderConfig {
  style: PlaceholderStyle;
  padDigits: number;
  useEnglishLabel: boolean;
}

export interface AppSettings {
  strategy: MaskStrategy;
  /** Per-category tiered strategy overrides */
  categoryStrategies: Partial<Record<EntityCategory, CategoryStrategy>>;
  placeholder: PlaceholderConfig;
  mappingScope: MappingScope;
  persistMappingLocally: boolean;
  privacyAuditOnly: boolean;
  fuzzyRestore: boolean;
  revealOriginalsInVault: boolean;
}
