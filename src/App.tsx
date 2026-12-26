import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ClipboardList,
  Menu,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { AuditView } from './components/AuditView';
import { HelpGuideModal } from './components/HelpGuideModal';
import { RulesView } from './components/RulesView';
import { VaultRestoreView } from './components/VaultRestoreView';
import { WorkbenchView } from './components/WorkbenchView';
import { BUILT_IN_PROFILES, BUILT_IN_RULES, DEFAULT_ALLOWLIST } from './data/presets';
import { runMasking } from './engine/masker';
import {
  AppSettings,
  AppView,
  AuditAction,
  AuditEntry,
  CategoryStrategy,
  CustomTerm,
  EntityCategory,
  MappingEntry,
  MaskProfile,
  MaskRule,
} from './types/masking';
import { generateSessionKey, generateTaskId, hmacSha256Hex } from './utils/crypto';
import { storage } from './utils/storage';

interface ToastState {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'warning';
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Shield;
  breadcrumb: string;
}> = [
  { id: 'workbench', label: '脱敏工作台', icon: Shield, breadcrumb: '脱敏工作台' },
  { id: 'vault', label: '映射与还原', icon: ArrowLeftRight, breadcrumb: '映射与还原' },
  { id: 'rules', label: '规则与词库', icon: SlidersHorizontal, breadcrumb: '规则与词库' },
  { id: 'audit', label: '审计记录', icon: ClipboardList, breadcrumb: '审计记录' },
];

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => storage.getTheme());
  const [activeView, setActiveView] = useState<AppView>('workbench');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => storage.getSettings());
  const [customRules, setCustomRules] = useState<MaskRule[]>(() => storage.getCustomRules());
  const [customProfiles, setCustomProfiles] = useState<MaskProfile[]>(() =>
    storage.getCustomProfiles()
  );
  const [profileRuleOverrides, setProfileRuleOverrides] = useState<Record<string, string[]>>(() =>
    storage.getProfileRuleOverrides()
  );
  const [customTerms, setCustomTerms] = useState<CustomTerm[]>(() => storage.getCustomTerms());
  const [allowlist, setAllowlist] = useState<string[]>(() =>
    storage.getAllowlist(DEFAULT_ALLOWLIST)
  );
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>(() => storage.getAuditLogs());

  const [activeProfileId, setActiveProfileId] = useState<string>('general');
  const [taskId, setTaskId] = useState<string>(() => generateTaskId());
  const [sessionKey, setSessionKey] = useState<string>(() => generateSessionKey());
  const [inputText, setInputText] = useState<string>(BUILT_IN_PROFILES[0].sampleText);
  const [mutedCategories, setMutedCategories] = useState<Set<EntityCategory>>(new Set());
  const [seedEntries, setSeedEntries] = useState<MappingEntry[]>(() =>
    settings.persistMappingLocally ? storage.getMappingCache() : []
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'default' | 'success' | 'warning' = 'default') => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev && prev.id === id ? null : prev));
      }, 2800);
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    storage.setTheme(theme);
  }, [theme]);

  useEffect(() => storage.setSettings(settings), [settings]);
  useEffect(() => storage.setCustomRules(customRules), [customRules]);
  useEffect(() => storage.setCustomProfiles(customProfiles), [customProfiles]);
  useEffect(() => storage.setProfileRuleOverrides(profileRuleOverrides), [profileRuleOverrides]);
  useEffect(() => storage.setCustomTerms(customTerms), [customTerms]);
  useEffect(() => storage.setAllowlist(allowlist), [allowlist]);
  useEffect(() => storage.setAuditLogs(auditLogs), [auditLogs]);

  const allProfiles = useMemo<MaskProfile[]>(() => {
    return [...BUILT_IN_PROFILES, ...customProfiles].map((p) => {
      const override = profileRuleOverrides[p.id];
      return override ? { ...p, enabledRuleIds: override } : p;
    });
  }, [customProfiles, profileRuleOverrides]);

  const activeProfile = useMemo<MaskProfile>(() => {
    return allProfiles.find((p) => p.id === activeProfileId) || allProfiles[0];
  }, [allProfiles, activeProfileId]);

  const allRules = useMemo<MaskRule[]>(() => {
    const enabledSet = new Set(activeProfile.enabledRuleIds);
    return [...BUILT_IN_RULES, ...customRules].map((r) => ({
      ...r,
      enabled: enabledSet.has(r.id),
    }));
  }, [customRules, activeProfile]);

  const activeCategoriesSet = useMemo<Set<EntityCategory> | undefined>(() => {
    if (mutedCategories.size === 0) return undefined;
    const all: EntityCategory[] = [
      'person',
      'contact',
      'credential',
      'organization',
      'location',
      'network',
      'secret',
      'financial',
      'date',
      'medical',
      'custom',
    ];
    return new Set(all.filter((c) => !mutedCategories.has(c)));
  }, [mutedCategories]);

  const sessionKeyFingerprint = useMemo(
    () => hmacSha256Hex('key-fingerprint-tag', sessionKey, 10),
    [sessionKey]
  );

  const maskResult = useMemo(
    () =>
      runMasking({
        text: inputText,
        rules: allRules,
        customTerms,
        allowlist,
        strategy: settings.strategy,
        categoryStrategies: settings.categoryStrategies,
        placeholderConfig: settings.placeholder,
        existingEntries: settings.mappingScope === 'task' ? seedEntries : [],
        keepConsistency: settings.mappingScope === 'task',
        sessionKey,
        taskId,
        activeCategories: activeCategoriesSet,
      }),
    [
      inputText,
      allRules,
      customTerms,
      allowlist,
      settings.strategy,
      settings.categoryStrategies,
      settings.placeholder,
      settings.mappingScope,
      seedEntries,
      sessionKey,
      taskId,
      activeCategoriesSet,
    ]
  );

  useEffect(() => {
    if (settings.persistMappingLocally) {
      storage.setMappingCache(maskResult.entries);
    } else {
      storage.clearMappingCache();
    }
  }, [settings.persistMappingLocally, maskResult.entries]);

  const appendAudit = useCallback(
    (action: AuditAction, summary: string, customHash?: string, overrideTaskId?: string) => {
      const entry: AuditEntry = {
        id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        action,
        profileName: activeProfile.shortName,
        taskId: overrideTaskId || taskId,
        summary,
        totalEntities: maskResult.totalReplacements,
        uniqueEntities: maskResult.uniqueCount,
        categoryBreakdown: maskResult.categoryCounts,
        payloadHash: customHash || maskResult.fingerprint,
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 300));
    },
    [activeProfile.shortName, taskId, maskResult.totalReplacements, maskResult.uniqueCount, maskResult.categoryCounts, maskResult.fingerprint]
  );

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateCategoryStrategy = useCallback(
    (cat: EntityCategory, strategy: CategoryStrategy) => {
      setSettings((prev) => ({
        ...prev,
        categoryStrategies: {
          ...prev.categoryStrategies,
          [cat]: strategy,
        },
      }));
    },
    []
  );

  const handleResetCategoryStrategies = useCallback(() => {
    setSettings((prev) => ({ ...prev, categoryStrategies: {} }));
    showToast('已将全部实体类别恢复为跟随全局策略');
  }, [showToast]);

  const handleNewTask = useCallback(() => {
    const nextTaskId = generateTaskId();
    const nextKey = generateSessionKey();
    setTaskId(nextTaskId);
    setSessionKey(nextKey);
    setSeedEntries([]);
    setMutedCategories(new Set());
    storage.clearMappingCache();
    appendAudit(
      'new_task',
      `新建隔离任务 ${nextTaskId}，已重置编号映射并轮换 HMAC 会话密钥`,
      hmacSha256Hex(nextKey, nextTaskId, 12),
      nextTaskId
    );
    showToast(`已新建隔离任务 ${nextTaskId}，旧映射与密钥已重置`, 'success');
  }, [appendAudit, showToast]);

  const handleRotateKey = useCallback(() => {
    const nextKey = generateSessionKey();
    setSessionKey(nextKey);
    appendAudit(
      'rotate_key',
      '手动轮换当前会话 HMAC-SHA256 密钥',
      hmacSha256Hex('key-fingerprint-tag', nextKey, 10)
    );
    showToast('已轮换会话 HMAC 密钥，后续摘要已刷新', 'success');
  }, [appendAudit, showToast]);

  const handleSelectProfile = useCallback(
    (profileId: string) => {
      const next = allProfiles.find((p) => p.id === profileId);
      if (!next) return;
      setActiveProfileId(profileId);
      setMutedCategories(new Set());
      showToast(`已切换至「${next.name}」`, 'success');
    },
    [allProfiles, showToast]
  );

  const handleLoadSample = useCallback(() => {
    setInputText(activeProfile.sampleText || BUILT_IN_PROFILES[0].sampleText);
    setMutedCategories(new Set());
    showToast(`已载入「${activeProfile.shortName}」示例数据`, 'success');
  }, [activeProfile, showToast]);

  const handleClearSession = useCallback(() => {
    setInputText('');
    setSeedEntries([]);
    setMutedCategories(new Set());
    storage.clearMappingCache();
    appendAudit('clear_session', '清空当前输入文本与任务映射表', hmacSha256Hex(sessionKey, 'cleared', 12));
    showToast('已清空当前文本和映射表');
  }, [appendAudit, sessionKey, showToast]);

  const handleToggleCategory = useCallback((cat: EntityCategory) => {
    setMutedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  }, []);

  const handleAddAllowlistTerm = useCallback(
    (term: string) => {
      const clean = term.trim();
      if (!clean) return;
      setAllowlist((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
      showToast(`已将「${clean.slice(0, 16)}」加入白名单并实时重算`, 'success');
    },
    [showToast]
  );

  const handleToggleRuleForProfile = useCallback(
    (ruleId: string) => {
      const current = new Set(activeProfile.enabledRuleIds);
      if (current.has(ruleId)) {
        current.delete(ruleId);
      } else {
        current.add(ruleId);
      }
      setProfileRuleOverrides((prev) => ({
        ...prev,
        [activeProfile.id]: Array.from(current),
      }));
    },
    [activeProfile]
  );

  const handleResetProfileRules = useCallback(() => {
    setProfileRuleOverrides((prev) => {
      const next = { ...prev };
      delete next[activeProfile.id];
      return next;
    });
    showToast(`已恢复「${activeProfile.shortName}」默认规则配置`, 'success');
  }, [activeProfile, showToast]);

  const handleSaveCustomRule = useCallback(
    (rule: MaskRule) => {
      setCustomRules((prev) => {
        const exists = prev.some((r) => r.id === rule.id);
        return exists ? prev.map((r) => (r.id === rule.id ? rule : r)) : [rule, ...prev];
      });
      setProfileRuleOverrides((prev) => {
        const base = prev[activeProfile.id] ?? activeProfile.enabledRuleIds;
        const set = new Set(base);
        set.add(rule.id);
        return { ...prev, [activeProfile.id]: Array.from(set) };
      });
      appendAudit('rule_update', `保存自定义正则规则：${rule.name}`);
      showToast(`已保存并启用规则「${rule.name}」`, 'success');
    },
    [activeProfile, appendAudit, showToast]
  );

  const handleDeleteCustomRule = useCallback(
    (ruleId: string) => {
      setCustomRules((prev) => prev.filter((r) => r.id !== ruleId));
      setProfileRuleOverrides((prev) => {
        const next: Record<string, string[]> = {};
        for (const [pid, list] of Object.entries(prev)) {
          next[pid] = list.filter((id) => id !== ruleId);
        }
        return next;
      });
      showToast('已删除自定义规则');
    },
    [showToast]
  );

  const handleImportCustomRules = useCallback(
    (rules: MaskRule[]) => {
      setCustomRules((prev) => {
        const map = new Map<string, MaskRule>();
        prev.forEach((r) => map.set(r.id, r));
        rules.forEach((r) => map.set(r.id, r));
        return Array.from(map.values());
      });
      setProfileRuleOverrides((prev) => {
        const base = prev[activeProfile.id] ?? activeProfile.enabledRuleIds;
        const set = new Set(base);
        rules.forEach((r) => set.add(r.id));
        return { ...prev, [activeProfile.id]: Array.from(set) };
      });
      appendAudit('rule_update', `批量导入 ${rules.length} 条自定义规则`);
    },
    [activeProfile, appendAudit]
  );

  const handleCreateProfile = useCallback(
    (name: string, description: string, baseProfileId: string) => {
      const base = allProfiles.find((p) => p.id === baseProfileId) || allProfiles[0];
      const id = `profile_${Date.now()}`;
      const newProfile: MaskProfile = {
        id,
        name,
        shortName: name.slice(0, 8),
        description,
        audience: '自定义业务场景',
        isBuiltIn: false,
        enabledRuleIds: [...base.enabledRuleIds],
        sampleText: base.sampleText,
      };
      setCustomProfiles((prev) => [...prev, newProfile]);
      setActiveProfileId(id);
      showToast(`已创建新模式「${name}」`, 'success');
    },
    [allProfiles, showToast]
  );

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      setCustomProfiles((prev) => prev.filter((p) => p.id !== profileId));
      setActiveProfileId('general');
      showToast('已删除自定义模式，切回通用全面模式');
    },
    [showToast]
  );

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#111827] dark:bg-[#0B0F17] dark:text-[#F1F5F9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F1522]">
        <div className="h-14 px-5 flex items-center border-b border-slate-100 dark:border-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveView('workbench')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E40AF] text-white dark:bg-blue-500">
              <Shield className="w-4 h-4" />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              掩码工坊
            </span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-[#1E40AF] dark:bg-blue-500/15 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'vault' && maskResult.entries.length > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                    {maskResult.entries.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <div className="font-medium text-slate-700 dark:text-slate-200">
              纯本地 · 人工可控
            </div>
            <p className="mt-1 leading-5 text-[11px] text-slate-400 dark:text-slate-500">
              当前任务 {taskId}。原文与双向映射均仅在浏览器本地处理，绝不上传至任何外部接口。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <BookOpen className="w-3.5 h-3.5" />
            架构与使用指南
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-900/45 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-[#0F1522] border-r border-slate-200 dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <span className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E40AF] text-white dark:bg-blue-500">
                  <Shield className="w-4 h-4" />
                </span>
                掩码工坊
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-blue-50 text-[#1E40AF] dark:bg-blue-500/15 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 border-b border-slate-200 bg-white px-4 lg:px-6 flex items-center justify-between gap-4 dark:border-slate-800 dark:bg-[#0F1522]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="打开菜单"
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                掩码工坊
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNavMeta.breadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <BookOpen className="w-3.5 h-3.5" />
              使用指南
            </button>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label="切换深浅主题"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'workbench' && (
            <WorkbenchView
              profiles={allProfiles}
              activeProfile={activeProfile}
              onSelectProfile={handleSelectProfile}
              inputText={inputText}
              onChangeInput={setInputText}
              onLoadSample={handleLoadSample}
              onClearSession={handleClearSession}
              taskId={taskId}
              onNewTask={handleNewTask}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onUpdateCategoryStrategy={handleUpdateCategoryStrategy}
              onResetCategoryStrategies={handleResetCategoryStrategies}
              result={maskResult}
              mutedCategories={mutedCategories}
              onToggleCategory={handleToggleCategory}
              onAddAllowlistTerm={handleAddAllowlistTerm}
              onNavigateToVault={() => setActiveView('vault')}
              onAudit={(action, summary) => appendAudit(action, summary)}
              onToast={showToast}
            />
          )}

          {activeView === 'vault' && (
            <VaultRestoreView
              entries={maskResult.entries}
              profileName={activeProfile.name}
              taskId={taskId}
              maskedText={maskResult.maskedText}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onImportEntries={(entries) => setSeedEntries(entries)}
              onAddAllowlistTerm={handleAddAllowlistTerm}
              onAudit={(action, summary) => appendAudit(action, summary)}
              onToast={showToast}
            />
          )}

          {activeView === 'rules' && (
            <RulesView
              profiles={allProfiles}
              activeProfile={activeProfile}
              allRules={allRules}
              customTerms={customTerms}
              allowlist={allowlist}
              onSelectProfile={handleSelectProfile}
              onCreateProfile={handleCreateProfile}
              onDeleteProfile={handleDeleteProfile}
              onToggleRuleForProfile={handleToggleRuleForProfile}
              onSaveCustomRule={handleSaveCustomRule}
              onDeleteCustomRule={handleDeleteCustomRule}
              onImportCustomRules={handleImportCustomRules}
              onAddCustomTerms={(terms) => setCustomTerms((prev) => [...terms, ...prev])}
              onRemoveCustomTerm={(id) =>
                setCustomTerms((prev) => prev.filter((t) => t.id !== id))
              }
              onUpdateAllowlist={setAllowlist}
              onResetProfileRules={handleResetProfileRules}
              onToast={showToast}
            />
          )}

          {activeView === 'audit' && (
            <AuditView
              logs={auditLogs}
              taskId={taskId}
              sessionKeyFingerprint={sessionKeyFingerprint}
              onRotateKey={handleRotateKey}
              onNewTask={handleNewTask}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onClearLogs={() => {
                setAuditLogs([]);
                showToast('已清空本地审计记录');
              }}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      <HelpGuideModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] rounded-lg border px-4 py-2.5 text-xs font-medium shadow-lg transition-opacity ${
            toast.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-200'
              : toast.tone === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/90 dark:text-amber-200'
              : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
