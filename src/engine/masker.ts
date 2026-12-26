import {
  CategoryStrategy,
  CustomTerm,
  EntityCategory,
  LeakCheckReport,
  LeakIssue,
  MappingEntry,
  MaskResult,
  MaskRule,
  MaskStrategy,
  MatchSpan,
  PlaceholderConfig,
  RestoreResult,
  RestoreSpan,
} from '../types/masking';
import { hmacSha256Hex } from '../utils/crypto';

export interface RegexValidationResult {
  valid: boolean;
  error?: string;
}

export function validateRegex(pattern: string, flags: string): RegexValidationResult {
  if (!pattern.trim()) {
    return { valid: false, error: '正则表达式不能为空' };
  }
  const normalizedFlags = ensureGlobalFlag(flags);
  try {
    new RegExp(pattern, normalizedFlags);
    return { valid: true };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : '正则语法错误',
    };
  }
}

function ensureGlobalFlag(flags: string): string {
  const allowed = new Set(['g', 'i', 'm', 's', 'u']);
  const out = new Set<string>(['g']);
  for (const ch of flags) {
    if (allowed.has(ch)) out.add(ch);
  }
  return Array.from(out).join('');
}

export function formatPlaceholder(
  labelCn: string,
  labelEn: string,
  index: number,
  config: PlaceholderConfig
): string {
  const base = config.useEnglishLabel ? labelEn : labelCn;
  const num = String(index).padStart(config.padDigits, '0');
  switch (config.style) {
    case 'bracket_cn':
      return `[${base}_${num}]`;
    case 'double_curly':
      return `{{${base}_${num}}}`;
    case 'xml_tag':
      return `<${base}_${num}>`;
    case 'plain_cn':
      return `${base}${num}`;
    default:
      return `[${base}_${num}]`;
  }
}

/** Partial irreversible masking preserving safe readability hints */
export function partialMaskValue(original: string, category: EntityCategory): string {
  const trimmed = original.trim();
  const len = trimmed.length;
  if (len <= 1) return '*';

  if (category === 'contact' && trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }
  if (category === 'person' || category === 'medical') {
    if (len === 2) return `${trimmed[0]}*`;
    return `${trimmed[0]}${'*'.repeat(Math.min(len - 2, 3))}${trimmed[len - 1]}`;
  }
  if (category === 'credential' || category === 'financial') {
    if (len <= 6) return `${trimmed.slice(0, 1)}${'*'.repeat(len - 2)}${trimmed.slice(-1)}`;
    return `${trimmed.slice(0, 3)}${'*'.repeat(Math.min(len - 7, 8))}${trimmed.slice(-4)}`;
  }
  if (category === 'contact') {
    if (len >= 7) return `${trimmed.slice(0, 3)}****${trimmed.slice(-4)}`;
    return `${trimmed.slice(0, 2)}${'*'.repeat(Math.max(len - 3, 2))}${trimmed.slice(-1)}`;
  }
  if (category === 'secret') {
    if (len <= 10) return '********';
    return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`;
  }
  if (len <= 4) {
    return `${trimmed[0]}${'*'.repeat(len - 1)}`;
  }
  return `${trimmed.slice(0, 2)}${'*'.repeat(Math.min(len - 4, 6))}${trimmed.slice(-2)}`;
}

/**
 * Semantic generalization / bucketing to protect exact identity/values while
 * preserving magnitude/region/period context needed for LLM reasoning.
 */
export function generalizeValue(original: string, category: EntityCategory): string {
  const trimmed = original.trim();

  if (category === 'financial' && !/^\d{12,}$/.test(trimmed.replace(/[\s-]/g, ''))) {
    // Parse numeric amount with Chinese magnitude units
    const numMatch = trimmed.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    if (numMatch) {
      let val = parseFloat(numMatch[1]);
      if (/亿/.test(trimmed)) val *= 1e8;
      else if (/万/.test(trimmed)) val *= 1e4;
      else if (/千/.test(trimmed)) val *= 1e3;

      const isUsd = /\$|USD|美元|美金/i.test(trimmed);
      const unit = isUsd ? '美元' : '元';
      if (val < 1000) return `<1千${unit}`;
      if (val < 5000) return `1千-5千${unit}`;
      if (val < 10000) return `5千-1万${unit}`;
      if (val < 50000) return `1万-5万${unit}`;
      if (val < 100000) return `5万-10万${unit}`;
      if (val < 500000) return `10万-50万${unit}`;
      if (val < 1000000) return `50万-100万${unit}`;
      if (val < 5000000) return `100万-500万${unit}`;
      if (val < 10000000) return `500万-1000万${unit}`;
      if (val < 50000000) return `1000万-5000万${unit}`;
      if (val < 100000000) return `5000万-1亿${unit}`;
      return `>1亿${unit}`;
    }
  }

  if (category === 'date') {
    const m = trimmed.match(/((?:19|20)\d{2})\D+(\d{1,2})\D+(\d{1,2})/);
    if (m) {
      const year = parseInt(m[1], 10);
      const month = parseInt(m[2], 10);
      // Likely a birth date in older decades -> bucket by decade
      if (year <= 1995) {
        const decade = Math.floor(year / 10) * 10;
        return `${decade}年代`;
      }
      return `${year}年${month}月`;
    }
    const y = trimmed.match(/((?:19|20)\d{2})/);
    if (y) return `${y[1]}年`;
  }

  if (category === 'location') {
    const region = trimmed.match(/^([\u4e00-\u9fa5]{2,6}(?:省|自治区|特别行政区))?([\u4e00-\u9fa5]{2,6}(?:市|自治州|地区))([\u4e00-\u9fa5]{1,6}(?:区|县|旗))?/);
    if (region) {
      return `${region[1] || ''}${region[2] || ''}${region[3] || ''}(已泛化)`;
    }
  }

  if (category === 'credential' || category === 'secret') {
    return partialMaskValue(trimmed, category);
  }

  if (category === 'person') {
    return `某${trimmed[0]}姓人员`;
  }

  if (category === 'organization') {
    if (/医院/.test(trimmed)) return '某医疗机构';
    if (/律所|律师事务所/.test(trimmed)) return '某律师事务所';
    if (/基金|资本/.test(trimmed)) return '某投资机构';
    if (/银行|支行|分行/.test(trimmed)) return '某银行机构';
    return '某企业单位';
  }

  return partialMaskValue(trimmed, category);
}

// Curated synthetic alias pools (strictly used when user opts into 'synthetic' strategy)
const FAKE_PERSONS = [
  '程予安', '许嘉树', '宋清禾', '顾闻洲', '叶星野', '梁思齐', '唐砚白', '谢晚晴',
  '沈序言', '江照临', '温书白', '何景行', '孟知夏', '苏明澈', '乔叙然', '徐安晏',
];
const FAKE_ORGS = [
  '恒远示例科技有限公司', '青川数字信息技术有限公司', '云岚企业管理股份有限公司',
  '启新协同软件有限公司', '知行咨询合伙企业', '望舒智能科技有限公司',
];
const FAKE_HOSPITALS = ['安康示范中心医院', '仁和综合附属医院', '景明人民医院'];
const FAKE_CITIES = [
  '星城高新区示范大道100号', '海湾新区创新路88号', '云谷软件园A座301室',
  '江北科创中心15号楼602室',
];
const FAKE_PLATES = ['京A·00001', '沪B·00002', '粤C·00003', '浙D·00004'];

function generateSyntheticAlias(
  original: string,
  category: EntityCategory,
  index: number,
  existingOriginals: Set<string>,
  usedTokens: Set<string>,
  labelCn: string,
  labelEn: string,
  config: PlaceholderConfig
): string {
  const pickUnique = (pool: string[], fallbackFn: (n: number) => string): string => {
    for (let offset = 0; offset < pool.length; offset++) {
      const candidate = pool[(index - 1 + offset) % pool.length];
      if (!existingOriginals.has(candidate) && !usedTokens.has(candidate)) {
        return candidate;
      }
    }
    let n = index;
    while (existingOriginals.has(fallbackFn(n)) || usedTokens.has(fallbackFn(n))) {
      n++;
    }
    return fallbackFn(n);
  };

  if (category === 'person') {
    return pickUnique(FAKE_PERSONS, (n) => `示例人员${n}`);
  }
  if (category === 'organization') {
    return pickUnique(FAKE_ORGS, (n) => `示例机构${n}有限公司`);
  }
  if (category === 'medical') {
    if (/医院|诊所/.test(original)) {
      return pickUnique(FAKE_HOSPITALS, (n) => `示例医院${n}`);
    }
    return `MRN-DEMO-${String(index).padStart(4, '0')}`;
  }
  if (category === 'contact') {
    if (original.includes('@')) {
      return `demo.user${index}@example.invalid`;
    }
    if (/^0\d{2,3}/.test(original)) {
      return `010-0000${String(index).padStart(4, '0')}`;
    }
    if (/^\+?86|^1[3-9]/.test(original.replace(/[-\s]/g, ''))) {
      return `130-0000-${String(1000 + index).slice(-4)}`;
    }
    return `demo_id_${index}`;
  }
  if (category === 'location') {
    return pickUnique(FAKE_CITIES, (n) => `示例园区测试路${n}号`);
  }
  if (category === 'network') {
    if (/^https?:\/\//i.test(original)) {
      return `https://demo-${index}.example.invalid/path`;
    }
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(original)) {
      const port = original.includes(':') ? ':' + original.split(':')[1] : '';
      return `192.0.2.${(index % 250) + 1}${port}`;
    }
    return `host-${index}.example.invalid`;
  }
  if (category === 'credential') {
    if (/^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼]/.test(original)) {
      return pickUnique(FAKE_PLATES, (n) => `京Z·${String(10000 + n).slice(-5)}`);
    }
    if (/^\d{17}[\dXx]$/.test(original)) {
      return `11000019900101${String(1000 + index).slice(-4)}`;
    }
    if (/^91|^92|^93/.test(original)) {
      return `91000000DEMO${String(100000 + index).slice(-6)}`;
    }
    return `ID-DEMO-${String(index).padStart(4, '0')}`;
  }
  if (category === 'financial') {
    if (/^\d{12,}$/.test(original.replace(/[\s-]/g, ''))) {
      return `6200 0000 0000 ${String(1000 + index).slice(-4)}`;
    }
    return formatPlaceholder(labelCn, labelEn, index, config);
  }
  if (category === 'secret') {
    // Secrets should always stay clearly redacted rather than fake valid-looking keys
    return `[${labelCn}_已脱敏_${String(index).padStart(2, '0')}]`;
  }

  return formatPlaceholder(labelCn, labelEn, index, config);
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface RawCandidate {
  start: number;
  end: number;
  original: string;
  ruleId: string;
  ruleName: string;
  category: EntityCategory;
  labelCn: string;
  labelEn: string;
  priority: number;
  source: 'regex' | 'dictionary';
}

function createEmptyCategoryCounts(): Record<EntityCategory, number> {
  return {
    person: 0,
    contact: 0,
    credential: 0,
    organization: 0,
    location: 0,
    network: 0,
    secret: 0,
    financial: 0,
    date: 0,
    medical: 0,
    custom: 0,
  };
}

export interface RunMaskOptions {
  text: string;
  rules: MaskRule[];
  customTerms: CustomTerm[];
  allowlist: string[];
  strategy: MaskStrategy;
  categoryStrategies?: Partial<Record<EntityCategory, CategoryStrategy>>;
  placeholderConfig: PlaceholderConfig;
  existingEntries?: MappingEntry[];
  keepConsistency?: boolean;
  /** Cryptographic session secret for HMAC-SHA256 digests and fingerprints */
  sessionKey: string;
  /** Task ID recorded onto newly generated mappings */
  taskId?: string;
  /** Optional filter set: only categories in this set are active if provided */
  activeCategories?: Set<EntityCategory>;
}

const HIGH_RISK_CATEGORIES: EntityCategory[] = ['credential', 'secret', 'contact', 'medical'];

/**
 * Secondary post-masking leak & quality scan:
 * Ensures no mapped originals remain verbatim in the masked output,
 * no high-risk regex patterns survive, no conflicting tokens exist,
 * and flags quasi-identifier combination re-identification risk.
 */
export function runLeakCheck(
  maskedText: string,
  entries: MappingEntry[],
  rules: MaskRule[],
  allowlist: string[],
  mutedCategories: Set<EntityCategory>,
  strategyUsedByCat: (cat: EntityCategory) => Exclude<CategoryStrategy, 'inherit'>
): LeakCheckReport {
  const issues: LeakIssue[] = [];
  if (!maskedText) {
    return { passed: true, highCount: 0, mediumCount: 0, infoCount: 0, issues: [] };
  }

  const allowSet = new Set(allowlist.map((w) => w.trim().toLowerCase()).filter(Boolean));

  // 1. Check residual verbatim originals (skip entries intentionally kept or generalized partially matching region)
  const residualHits: string[] = [];
  for (const e of entries) {
    if (e.strategyUsed === 'keep' || e.strategyUsed === 'generalize' || e.strategyUsed === 'partial') {
      continue;
    }
    const orig = e.original.trim();
    if (orig.length < 2) continue;
    if (e.token.includes(orig)) continue;
    if (maskedText.includes(orig)) {
      residualHits.push(orig);
    }
  }
  if (residualHits.length > 0) {
    issues.push({
      id: 'leak_residual_original',
      severity: 'high',
      type: 'residual_original',
      title: `检测到 ${residualHits.length} 项敏感原文疑似残留`,
      detail: '已识别的敏感词在脱敏文本中仍以明文出现，请检查是否存在规则冲突或被局部放行。',
      sample: residualHits.slice(0, 4).join('、'),
    });
  }

  // 2. Check high-risk regex patterns still matching in maskedText
  const safetyPatterns: Array<{ name: string; category: EntityCategory; regex: RegExp }> = [
    {
      name: '居民身份证号',
      category: 'credential',
      regex: /(?<![0-9A-Za-z])[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[0-9Xx](?![0-9A-Za-z])/g,
    },
    {
      name: '中国大陆手机号',
      category: 'contact',
      regex: /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d[-\s]?\d{4}[-\s]?\d{4}(?!\d)/g,
    },
    {
      name: '电子邮箱',
      category: 'contact',
      regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    },
    {
      name: '云厂商密钥 / SK',
      category: 'secret',
      regex: /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|LTAI[A-Za-z0-9]{12,24}|AKID[A-Za-z0-9]{16,36})\b/g,
    },
    {
      name: 'JWT / 私钥块',
      category: 'secret',
      regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    },
  ];

  for (const sp of safetyPatterns) {
    // Skip checking if user explicitly chose synthetic mode for that category (fake valid formats are expected)
    const effective = strategyUsedByCat(sp.category);
    if (effective === 'synthetic' || effective === 'keep') continue;
    const matches = maskedText.match(sp.regex) || [];
    const realMatches = matches.filter(
      (m) => !allowSet.has(m.trim().toLowerCase()) && !/example\.invalid|11000019900101|130-0000-/.test(m)
    );
    if (realMatches.length > 0) {
      issues.push({
        id: `leak_pattern_${sp.name}`,
        severity: 'high',
        type: 'unmasked_pattern',
        title: `二次扫描发现残留的「${sp.name}」（${realMatches.length} 处）`,
        detail: '脱敏后文本仍匹配高危特征规则，建议不要直接外发并排查是否关闭了对应类别。',
        sample: realMatches.slice(0, 3).join('、'),
      });
    }
  }

  // 3. Warn if user muted high-risk categories
  const mutedHighRisk = HIGH_RISK_CATEGORIES.filter((c) => mutedCategories.has(c));
  if (mutedHighRisk.length > 0) {
    issues.push({
      id: 'leak_muted_sensitive',
      severity: 'medium',
      type: 'muted_sensitive',
      title: `已临时跳过 ${mutedHighRisk.length} 个高敏类别`,
      detail: '部分高敏实体类别当前处于跳过状态，相关数据可能会以明文形式外发。',
      sample: mutedHighRisk.join(' / '),
    });
  }

  // 4. Warn if two different originals share the same token (collision check)
  const tokenToOriginals = new Map<string, Set<string>>();
  for (const e of entries) {
    if (e.strategyUsed === 'redact' || e.strategyUsed === 'generalize' || e.strategyUsed === 'keep') {
      continue;
    }
    const set = tokenToOriginals.get(e.token) || new Set<string>();
    set.add(e.original.trim());
    tokenToOriginals.set(e.token, set);
  }
  const conflicts: string[] = [];
  for (const [token, originals] of tokenToOriginals.entries()) {
    if (originals.size > 1) conflicts.push(token);
  }
  if (conflicts.length > 0) {
    issues.push({
      id: 'leak_token_conflict',
      severity: 'medium',
      type: 'token_conflict',
      title: `检测到 ${conflicts.length} 个占位符存在双向映射冲突`,
      detail: '不同原文被映射到了同一个占位符，可能导致还原时指向错误对象。',
      sample: conflicts.slice(0, 4).join('、'),
    });
  }

  // 5. Quasi-identifier combination risk notice (脱敏 ≠ 绝对匿名化)
  const presentCats = new Set(entries.filter((e) => e.count > 0).map((e) => e.category));
  const quasiCats: EntityCategory[] = ['person', 'organization', 'location', 'date', 'financial'];
  const hitQuasi = quasiCats.filter((c) => presentCats.has(c));
  if (hitQuasi.length >= 4) {
    issues.push({
      id: 'reid_risk',
      severity: 'info',
      type: 'reidentification_risk',
      title: '组合特征重识别提示',
      detail: '文本同时包含人物、机构、地址、日期/金额等多维信息。即使已替换主标识，外部模型仍可能结合上下文语境推断主体，建议确认外发范围。',
    });
  }

  // Check if any unused rule is disabled notice is skipped; count severities
  const highCount = issues.filter((i) => i.severity === 'high').length;
  const mediumCount = issues.filter((i) => i.severity === 'medium').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  return {
    passed: highCount === 0 && mediumCount === 0,
    highCount,
    mediumCount,
    infoCount,
    issues,
  };
}

/**
 * Core client-side desensitization engine with:
 * - Dictionary & NER entity priority overrides
 * - Capture-group-aware regex matching
 * - Same-document person name propagation
 * - Per-category tiered strategies (reversible / synthetic / partial / generalize / hmac / redact / keep)
 * - Keyed HMAC-SHA256 digests & fingerprints
 * - Secondary post-masking leak check
 */
export function runMasking(options: RunMaskOptions): MaskResult {
  const {
    text,
    rules,
    customTerms,
    allowlist,
    strategy,
    categoryStrategies = {},
    placeholderConfig,
    existingEntries = [],
    keepConsistency = true,
    sessionKey,
    taskId,
    activeCategories,
  } = options;

  const resolveStrategy = (cat: EntityCategory): Exclude<CategoryStrategy, 'inherit'> => {
    const override = categoryStrategies[cat];
    if (override && override !== 'inherit') return override;
    return strategy;
  };

  const categoryCounts = createEmptyCategoryCounts();
  const mutedCategories = new Set<EntityCategory>();
  if (activeCategories) {
    (Object.keys(categoryCounts) as EntityCategory[]).forEach((c) => {
      if (!activeCategories.has(c)) mutedCategories.add(c);
    });
  }

  if (!text) {
    return {
      originalText: '',
      maskedText: '',
      spans: [],
      maskedSpans: [],
      entries: keepConsistency ? [...existingEntries] : [],
      categoryCounts,
      totalReplacements: 0,
      uniqueCount: 0,
      dictionaryHits: 0,
      fingerprint: hmacSha256Hex(sessionKey, 'empty', 12),
      leakReport: { passed: true, highCount: 0, mediumCount: 0, infoCount: 0, issues: [] },
    };
  }

  const allowSet = new Set(
    allowlist.map((w) => w.trim().toLowerCase()).filter(Boolean)
  );

  const candidates: RawCandidate[] = [];

  // 1. Custom dictionary terms (highest priority)
  for (const term of customTerms) {
    const t = term.term.trim();
    if (!t) continue;
    if (activeCategories && !activeCategories.has(term.category)) continue;

    const flags = term.caseSensitive ? 'g' : 'gi';
    try {
      const re = new RegExp(escapeRegExp(t), flags);
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard < 5000) {
        guard++;
        const matched = m[0];
        if (!matched) {
          re.lastIndex++;
          continue;
        }
        if (allowSet.has(matched.trim().toLowerCase())) continue;
        candidates.push({
          start: m.index,
          end: m.index + matched.length,
          original: matched,
          ruleId: `dict_${term.id}`,
          ruleName: term.source === 'ner_import' ? '小模型实体导入' : '敏感词库',
          category: term.category,
          labelCn: term.labelCn || '自定义',
          labelEn: term.labelEn || 'CUSTOM',
          priority: 120 + Math.min(t.length, 30),
          source: 'dictionary',
        });
      }
    } catch {
      // Ignore unexpected regex errors
    }
  }

  // 2. Enabled regex rules
  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (activeCategories && !activeCategories.has(rule.category)) continue;
    const validation = validateRegex(rule.pattern, rule.flags);
    if (!validation.valid) continue;

    const flags = ensureGlobalFlag(rule.flags);
    let re: RegExp;
    try {
      re = new RegExp(rule.pattern, flags);
    } catch {
      continue;
    }

    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = re.exec(text)) !== null && guard < 5000) {
      guard++;
      const fullMatch = m[0];
      if (!fullMatch) {
        re.lastIndex++;
        continue;
      }

      let targetText = fullMatch;
      let start = m.index;
      let end = m.index + fullMatch.length;

      if (rule.captureGroup > 0 && m[rule.captureGroup] !== undefined && m[rule.captureGroup] !== '') {
        const groupText = m[rule.captureGroup];
        const relOffset = fullMatch.indexOf(groupText);
        if (relOffset >= 0) {
          targetText = groupText;
          start = m.index + relOffset;
          end = start + groupText.length;
        }
      }

      const trimmedTarget = targetText.trim();
      if (!trimmedTarget) continue;
      if (allowSet.has(trimmedTarget.toLowerCase())) continue;

      if (/^(\[[^\]]+_\d+\]|\{\{[^}]+_\d+\}\}|<[^>]+_\d+>)$/.test(trimmedTarget)) {
        continue;
      }

      const leadingWs = targetText.length - targetText.trimStart().length;
      const trailingWs = targetText.length - targetText.trimEnd().length;
      const cleanStart = start + leadingWs;
      const cleanEnd = end - trailingWs;
      if (cleanEnd <= cleanStart) continue;

      candidates.push({
        start: cleanStart,
        end: cleanEnd,
        original: text.slice(cleanStart, cleanEnd),
        ruleId: rule.id,
        ruleName: rule.name,
        category: rule.category,
        labelCn: rule.labelCn,
        labelEn: rule.labelEn,
        priority: rule.priority,
        source: 'regex',
      });
    }
  }

  const PERSON_STOPWORDS = new Set([
    '主治', '主任', '副主', '值班', '代理', '高级', '资深', '主管', '项目',
    '产品', '技术', '运营', '客户', '财务', '法务', '人事', '研发', '销售',
    '联系', '部门', '请向', '或代', '和代', '或请', '负责',
  ]);

  const shouldSkipPersonFalsePositive = (ruleId: string, value: string): boolean => {
    if (ruleId !== 'cn_title_person') return false;
    if (PERSON_STOPWORDS.has(value)) return true;
    if (/(?:代理|主治|律师|医生|医师|经理|总监|主任|董事|法务|财务|客户|负责|部门|值班)/.test(value)) {
      return true;
    }
    return false;
  };

  const refinedCandidates = candidates.filter(
    (c) => !shouldSkipPersonFalsePositive(c.ruleId, c.original)
  );

  // Prefix-stripping pass for title-bound Chinese names (e.g. 请周明远总监 / 或代理律师赵晴律师)
  const titleRule = rules.find((r) => r.id === 'cn_title_person' && r.enabled);
  if (titleRule && (!activeCategories || activeCategories.has('person'))) {
    const titleRe = /([一-龥]{2,3})(?=先生|女士|小姐|经理|总监|主任|教授|医生|律师|工程师|总经理|董事长)/g;
    let tm: RegExpExecArray | null;
    while ((tm = titleRe.exec(text)) !== null) {
      let raw = tm[1];
      let offset = tm.index;
      const stripped = raw.replace(/^(?:请|向|找|给|由|与|和|或|及|对|为|是|在|让|叫|把|被|跟|同|律师|医生|医师|师)/, '');
      if (stripped.length >= 2 && stripped !== raw) {
        offset += raw.length - stripped.length;
        raw = stripped;
      }
      if (raw.length < 2 || raw.length > 3) continue;
      if (allowSet.has(raw.toLowerCase())) continue;
      if (shouldSkipPersonFalsePositive('cn_title_person', raw)) continue;
      refinedCandidates.push({
        start: offset,
        end: offset + raw.length,
        original: raw,
        ruleId: titleRule.id,
        ruleName: titleRule.name,
        category: titleRule.category,
        labelCn: titleRule.labelCn,
        labelEn: titleRule.labelEn,
        priority: titleRule.priority,
        source: 'regex',
      });
    }
  }

  // Same-document person name propagation
  const discoveredPersons = new Map<string, RawCandidate>();
  for (const c of refinedCandidates) {
    if (
      (c.ruleId === 'labeled_person' || c.ruleId === 'cn_title_person') &&
      c.original.length >= 2 &&
      c.original.length <= 4 &&
      !discoveredPersons.has(c.original)
    ) {
      discoveredPersons.set(c.original, c);
    }
  }
  for (const [name, template] of discoveredPersons.entries()) {
    const nameRe = new RegExp(escapeRegExp(name), 'g');
    let nm: RegExpExecArray | null;
    let guard = 0;
    while ((nm = nameRe.exec(text)) !== null && guard < 500) {
      guard++;
      refinedCandidates.push({
        start: nm.index,
        end: nm.index + name.length,
        original: name,
        ruleId: template.ruleId,
        ruleName: '同文实体一致性',
        category: template.category,
        labelCn: template.labelCn,
        labelEn: template.labelEn,
        priority: 76,
        source: 'regex',
      });
    }
  }

  // 3. Resolve overlaps: priority DESC, length DESC, start ASC
  refinedCandidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenA = a.end - a.start;
    const lenB = b.end - b.start;
    if (lenB !== lenA) return lenB - lenA;
    return a.start - b.start;
  });

  const accepted: RawCandidate[] = [];
  for (const cand of refinedCandidates) {
    const overlaps = accepted.some(
      (sel) => !(cand.end <= sel.start || cand.start >= sel.end)
    );
    if (!overlaps) {
      accepted.push(cand);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  // Track all originals in text to avoid synthetic alias collision
  const existingOriginals = new Set(accepted.map((c) => c.original.trim()));
  const usedTokens = new Set<string>();

  // 4. Build deterministic bidirectional mapping table
  const keyToEntry = new Map<string, MappingEntry>();
  const labelCounters = new Map<string, number>();

  if (keepConsistency && existingEntries.length > 0) {
    for (const entry of existingEntries) {
      const cloned: MappingEntry = { ...entry, count: 0 };
      keyToEntry.set(entry.key, cloned);
      usedTokens.add(entry.token);
      const labelKey = placeholderConfig.useEnglishLabel ? entry.labelEn : entry.labelCn;
      const m = entry.token.match(/(\d+)[>\]\}]*$/);
      if (m) {
        const idx = parseInt(m[1], 10);
        const prev = labelCounters.get(labelKey) ?? 0;
        if (idx > prev) labelCounters.set(labelKey, idx);
      } else {
        labelCounters.set(labelKey, (labelCounters.get(labelKey) ?? 0) + 1);
      }
    }
  }

  const nowIso = new Date().toISOString();
  const spans: MatchSpan[] = [];
  const maskedSpans: MaskResult['maskedSpans'] = [];
  const pieces: string[] = [];
  let cursor = 0;
  let maskedCursor = 0;
  let dictionaryHits = 0;

  accepted.forEach((cand, idx) => {
    const effectiveStrategy = resolveStrategy(cand.category);
    // If category explicitly set to 'keep', do not replace or push to masked spans
    if (effectiveStrategy === 'keep') {
      return;
    }

    const normalizedKey = `${cand.category}::${cand.original.trim()}`;
    let entry = keyToEntry.get(normalizedKey);

    // If strategy changed since a cached entry was created, recompute token
    if (!entry || entry.strategyUsed !== effectiveStrategy) {
      const labelKey = placeholderConfig.useEnglishLabel ? cand.labelEn : cand.labelCn;
      const nextNum = (labelCounters.get(labelKey) ?? 0) + 1;
      labelCounters.set(labelKey, nextNum);

      let token: string;
      if (effectiveStrategy === 'reversible') {
        token = formatPlaceholder(cand.labelCn, cand.labelEn, nextNum, placeholderConfig);
      } else if (effectiveStrategy === 'synthetic') {
        token = generateSyntheticAlias(
          cand.original,
          cand.category,
          nextNum,
          existingOriginals,
          usedTokens,
          cand.labelCn,
          cand.labelEn,
          placeholderConfig
        );
      } else if (effectiveStrategy === 'partial') {
        token = partialMaskValue(cand.original, cand.category);
      } else if (effectiveStrategy === 'generalize') {
        token = generalizeValue(cand.original, cand.category);
      } else if (effectiveStrategy === 'hmac') {
        const base = placeholderConfig.useEnglishLabel ? cand.labelEn : cand.labelCn;
        token = `[${base}#${hmacSha256Hex(sessionKey, `${cand.category}:${cand.original.trim()}`, 8)}]`;
      } else {
        token = '[已删除]';
      }

      usedTokens.add(token);
      entry = {
        token,
        key: normalizedKey,
        original: cand.original,
        category: cand.category,
        strategyUsed: effectiveStrategy,
        labelCn: cand.labelCn,
        labelEn: cand.labelEn,
        ruleId: cand.ruleId,
        ruleName: cand.ruleName,
        source: cand.source,
        count: 0,
        firstSeenAt: nowIso,
        taskId,
      };
      keyToEntry.set(normalizedKey, entry);
    }

    entry.count += 1;
    categoryCounts[cand.category] += 1;
    if (cand.source === 'dictionary') dictionaryHits += 1;

    const spanId = `span_${idx}_${cand.start}`;
    spans.push({
      id: spanId,
      start: cand.start,
      end: cand.end,
      original: cand.original,
      token: entry.token,
      strategyUsed: effectiveStrategy,
      ruleId: cand.ruleId,
      ruleName: cand.ruleName,
      category: cand.category,
      labelCn: cand.labelCn,
      labelEn: cand.labelEn,
      source: cand.source,
    });

    const prefix = text.slice(cursor, cand.start);
    pieces.push(prefix);
    maskedCursor += prefix.length;

    const mStart = maskedCursor;
    pieces.push(entry.token);
    maskedCursor += entry.token.length;

    maskedSpans.push({
      start: mStart,
      end: maskedCursor,
      token: entry.token,
      original: cand.original,
      strategyUsed: effectiveStrategy,
      category: cand.category,
      ruleName: cand.ruleName,
      spanId,
    });

    cursor = cand.end;
  });

  pieces.push(text.slice(cursor));
  const maskedText = pieces.join('');

  const finalEntries = Array.from(keyToEntry.values()).filter((e) =>
    keepConsistency ? e.count > 0 || existingEntries.some((old) => old.key === e.key) : e.count > 0
  );

  // Run secondary leak & re-identification check on maskedText
  const leakReport = runLeakCheck(
    maskedText,
    finalEntries.filter((e) => e.count > 0),
    rules,
    allowlist,
    mutedCategories,
    resolveStrategy
  );

  return {
    originalText: text,
    maskedText,
    spans,
    maskedSpans,
    entries: finalEntries,
    categoryCounts,
    totalReplacements: spans.length,
    uniqueCount: finalEntries.filter((e) => e.count > 0).length,
    dictionaryHits,
    fingerprint: hmacSha256Hex(sessionKey, maskedText, 12),
    leakReport,
  };
}

function normalizeTokenKey(token: string): string {
  return token
    .replace(/\s+/g, '')
    .replace(/[【［]/g, '[')
    .replace(/[】］]/g, ']')
    .replace(/[＜]/g, '<')
    .replace(/[＞]/g, '>')
    .replace(/[｛]/g, '{')
    .replace(/[｝]/g, '}')
    .replace(/[－—–]/g, '_')
    .toLowerCase();
}

export function restoreFromMappings(
  llmText: string,
  entries: MappingEntry[],
  fuzzy: boolean
): RestoreResult {
  // Only reversible / synthetic / hmac mappings can unambiguously restore back
  const restorable = entries.filter(
    (e) =>
      e.token &&
      e.strategyUsed !== 'redact' &&
      e.strategyUsed !== 'generalize' &&
      e.strategyUsed !== 'keep' &&
      e.strategyUsed !== 'partial'
  );

  if (!llmText || restorable.length === 0) {
    return {
      inputText: llmText,
      restoredText: llmText,
      spans: [],
      restoredCount: 0,
      uniqueRestoredCount: 0,
      unresolvedTokens: [],
      unusedTokens: restorable.map((e) => e.token),
    };
  }

  const exactMap = new Map<string, MappingEntry>();
  const fuzzyMap = new Map<string, MappingEntry>();
  for (const e of restorable) {
    exactMap.set(e.token, e);
    fuzzyMap.set(normalizeTokenKey(e.token), e);
  }

  const sortedTokens = [...restorable]
    .sort((a, b) => b.token.length - a.token.length)
    .map((e) => escapeRegExp(e.token));

  const patternParts = [...sortedTokens];
  if (fuzzy) {
    patternParts.push(
      '[\\[【［<＜{｛]{1,2}[\\u4e00-\\u9fa5A-Za-z0-9_#\\s-]{1,24}[_#]\\s*[A-Za-z0-9]{1,8}[\\]】］>＞}｝]{1,2}'
    );
  }

  const combinedRegex = new RegExp(patternParts.join('|'), 'g');

  const spans: RestoreSpan[] = [];
  const usedKeys = new Set<string>();
  const pieces: string[] = [];
  let cursor = 0;
  let restoredCursor = 0;

  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = combinedRegex.exec(llmText)) !== null && guard < 10000) {
    guard++;
    const matched = m[0];
    if (!matched) {
      combinedRegex.lastIndex++;
      continue;
    }

    let entry = exactMap.get(matched);
    let isFuzzy = false;
    if (!entry && fuzzy) {
      entry = fuzzyMap.get(normalizeTokenKey(matched));
      if (entry) isFuzzy = true;
    }
    if (!entry) continue;

    const prefix = llmText.slice(cursor, m.index);
    pieces.push(prefix);
    restoredCursor += prefix.length;

    const start = restoredCursor;
    pieces.push(entry.original);
    restoredCursor += entry.original.length;

    spans.push({
      start,
      end: restoredCursor,
      token: matched,
      restored: entry.original,
      category: entry.category,
      ruleName: entry.ruleName,
      fuzzyMatched: isFuzzy,
    });
    usedKeys.add(entry.token);
    cursor = m.index + matched.length;
  }

  pieces.push(llmText.slice(cursor));
  const restoredText = pieces.join('');

  const suspiciousRegex =
    /(\[[\u4e00-\u9fa5A-Za-z]+[_#]\d+[A-Za-z0-9]*\]|\{\{[\u4e00-\u9fa5A-Za-z]+_\d+\}\}|<[\u4e00-\u9fa5A-Za-z]+_\d+>)/g;
  const unresolvedSet = new Set<string>();
  let sm: RegExpExecArray | null;
  while ((sm = suspiciousRegex.exec(restoredText)) !== null) {
    if (!exactMap.has(sm[0]) && !fuzzyMap.has(normalizeTokenKey(sm[0]))) {
      unresolvedSet.add(sm[0]);
    }
  }

  const unusedTokens = restorable
    .filter((e) => !usedKeys.has(e.token))
    .map((e) => e.token);

  return {
    inputText: llmText,
    restoredText,
    spans,
    restoredCount: spans.length,
    uniqueRestoredCount: usedKeys.size,
    unresolvedTokens: Array.from(unresolvedSet),
    unusedTokens,
  };
}

export function buildLlmPromptPacket(
  maskedText: string,
  entries: MappingEntry[],
  userInstruction: string
): string {
  const uniqueLabels = Array.from(new Set(entries.map((e) => e.labelCn)));
  const examples = entries.slice(0, 3).map((e) => e.token).join('、');
  const hasSynthetic = entries.some((e) => e.strategyUsed === 'synthetic');

  return [
    '你是一个专业助手。下方文本已经过本地安全脱敏处理，敏感实体已被安全替换' +
      (examples ? `（例如：${examples}）` : '') +
      '。',
    '请严格遵守以下规则：',
    hasSynthetic
      ? '1. 文本中的部分实体名称/号码为脱敏别名，请按原字面保留所有这些名称和标识，不要自行改写或联想真实背景。'
      : '1. 在分析、润色、总结或改写时，必须原样保留所有占位符，不要修改编号、括号或将其替换为猜测内容。',
    '2. 不要删除或拆分替换标识，也不要自行编造新的占位符编号。',
    uniqueLabels.length > 0
      ? `3. 当前涉及的实体类别：${uniqueLabels.join('、')}。`
      : '',
    '',
    `【任务要求】\n${userInstruction.trim() || '请帮我整理核心要点、风险提示与待办事项，保持所有替换标识原样不变。'}`,
    '',
    '【已脱敏正文】',
    maskedText,
  ]
    .filter(Boolean)
    .join('\n');
}
