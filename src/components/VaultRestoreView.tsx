import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Lock,
  RotateCcw,
  Search,
  ShieldOff,
  Unlock,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../data/presets';
import { partialMaskValue, restoreFromMappings } from '../engine/masker';
import { AppSettings, CategoryStrategy, EntityCategory, MappingEntry } from '../types/masking';
import {
  decryptMappingBundle,
  EncryptedMappingEnvelope,
  isEncryptedEnvelope,
} from '../utils/crypto';
import {
  copyToClipboard,
  exportEncryptedMappingJson,
  exportMappingCsv,
  exportMappingJson,
} from '../utils/export';
import { HighlightSegment, HighlightText } from './HighlightText';

interface VaultRestoreViewProps {
  entries: MappingEntry[];
  profileName: string;
  taskId: string;
  maskedText: string;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportEntries: (entries: MappingEntry[]) => void;
  onAddAllowlistTerm: (term: string) => void;
  onAudit: (
    action: 'restore' | 'export_mapping' | 'import_mapping',
    summary: string
  ) => void;
  onToast: (message: string, tone?: 'default' | 'success' | 'warning') => void;
}

const STRATEGY_BADGE: Record<Exclude<CategoryStrategy, 'inherit'>, string> = {
  reversible: '代词',
  synthetic: '拟真',
  generalize: '泛化',
  partial: '掩码',
  hmac: 'HMAC',
  redact: '删除',
  keep: '保留',
};

export const VaultRestoreView: React.FC<VaultRestoreViewProps> = ({
  entries,
  profileName,
  taskId,
  maskedText,
  settings,
  onUpdateSettings,
  onImportEntries,
  onAddAllowlistTerm,
  onAudit,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'table' | 'restore'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EntityCategory>('all');
  const [llmInput, setLlmInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hoveredRestoreKey, setHoveredRestoreKey] = useState<string | null>(null);

  // Encrypted export modal
  const [encryptOpen, setEncryptOpen] = useState(false);
  const [encPass, setEncPass] = useState('');
  const [encPassConfirm, setEncPassConfirm] = useState('');
  const [encBusy, setEncBusy] = useState(false);

  // Encrypted import decrypt modal
  const [pendingEnvelope, setPendingEnvelope] = useState<{
    fileName: string;
    envelope: EncryptedMappingEnvelope;
  } | null>(null);
  const [decPass, setDecPass] = useState('');
  const [decError, setDecError] = useState('');
  const [decBusy, setDecBusy] = useState(false);

  const importFileRef = useRef<HTMLInputElement>(null);

  const visibleCategories = useMemo(() => {
    const set = new Set<EntityCategory>();
    entries.forEach((e) => set.add(e.category));
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.token.toLowerCase().includes(q) ||
        e.original.toLowerCase().includes(q) ||
        e.ruleName.toLowerCase().includes(q) ||
        e.labelCn.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, categoryFilter]);

  const restoreResult = useMemo(
    () => restoreFromMappings(llmInput, entries, settings.fuzzyRestore),
    [llmInput, entries, settings.fuzzyRestore]
  );

  const restoreSegments = useMemo<HighlightSegment[]>(
    () =>
      restoreResult.spans.map((s) => ({
        start: s.start,
        end: s.end,
        label: s.restored,
        key: s.token,
        category: s.category,
        tooltip: `由 ${s.token} 还原${s.fuzzyMatched ? '（容错匹配）' : ''} · ${s.ruleName}`,
      })),
    [restoreResult.spans]
  );

  const handleCopy = async (id: string, value: string, label: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
      onToast(`已复制${label}`, 'success');
    }
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    exportMappingCsv(entries, taskId);
    onAudit('export_mapping', `导出明文 CSV 双向映射表（${entries.length} 条）`);
    onToast('已导出明文 CSV（建议优先使用加密导出妥善保管）', 'warning');
  };

  const handleExportJson = () => {
    if (entries.length === 0) return;
    exportMappingJson(entries, profileName, taskId, maskedText);
    onAudit('export_mapping', `导出明文 JSON 双向映射包（${entries.length} 条）`);
    onToast('已导出明文 JSON 映射包，请妥善隔离保管', 'warning');
  };

  const handleEncryptedExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (encPass.length < 4) {
      onToast('加密口令至少需要 4 个字符', 'warning');
      return;
    }
    if (encPass !== encPassConfirm) {
      onToast('两次输入的口令不一致', 'warning');
      return;
    }
    setEncBusy(true);
    try {
      await exportEncryptedMappingJson(entries, profileName, taskId, encPass, maskedText);
      onAudit('export_mapping', `导出 AES-256-GCM 加密映射包（${entries.length} 条）`);
      onToast('已导出 AES-256-GCM 加密映射文件（请牢记口令，无法找回）', 'success');
      setEncryptOpen(false);
      setEncPass('');
      setEncPassConfirm('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '加密导出失败', 'warning');
    } finally {
      setEncBusy(false);
    }
  };

  const parseImportedPayload = (parsed: Record<string, unknown>, fileName: string) => {
    let imported: MappingEntry[] = [];
    if (Array.isArray(parsed.entries)) {
      imported = (parsed.entries as MappingEntry[]).map((item) => ({
        ...item,
        strategyUsed: item.strategyUsed || 'reversible',
      }));
    } else if (parsed.reverse && typeof parsed.reverse === 'object') {
      const now = new Date().toISOString();
      imported = Object.entries(parsed.reverse as Record<string, string>).map(([token, original]) => ({
        token: String(token),
        key: `custom::${String(original)}`,
        original: String(original),
        category: 'custom' as EntityCategory,
        strategyUsed: 'reversible',
        labelCn: '导入项',
        labelEn: 'IMPORTED',
        ruleId: 'imported_json',
        ruleName: '映射表导入',
        source: 'dictionary',
        count: 0,
        firstSeenAt: now,
        taskId: typeof parsed.taskId === 'string' ? parsed.taskId : taskId,
      }));
    } else {
      throw new Error('格式无法识别');
    }
    onImportEntries(imported);
    onAudit('import_mapping', `导入映射表 ${fileName}（${imported.length} 条）`);
    onToast(`已成功导入 ${imported.length} 条双向映射`, 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (isEncryptedEnvelope(parsed)) {
          setPendingEnvelope({ fileName: file.name, envelope: parsed });
          setDecPass('');
          setDecError('');
          return;
        }
        parseImportedPayload(parsed, file.name);
      } catch {
        onToast('导入失败：请选择由本工具导出的 JSON 或加密 .maskenc.json 文件', 'warning');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleDecryptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEnvelope) return;
    setDecBusy(true);
    setDecError('');
    try {
      const payload = await decryptMappingBundle<Record<string, unknown>>(
        pendingEnvelope.envelope,
        decPass
      );
      parseImportedPayload(payload, `${pendingEnvelope.fileName}（已解密）`);
      setPendingEnvelope(null);
      setDecPass('');
    } catch (err) {
      setDecError(err instanceof Error ? err.message : '解密失败');
    } finally {
      setDecBusy(false);
    }
  };

  const handleSimulateLlmReply = () => {
    const restorable = entries.filter(
      (e) => e.strategyUsed === 'reversible' || e.strategyUsed === 'synthetic' || e.strategyUsed === 'hmac'
    );
    if (!maskedText || restorable.length === 0) {
      onToast('当前没有可逆映射词条，请先在工作台生成脱敏结果', 'warning');
      return;
    }
    const tokens = restorable.slice(0, 6).map((e) => e.token);
    const sampleReply = `【大模型整理纪要（模拟回复）】

1. 核心事项
已审阅来稿内容，当前涉及主体包括 ${tokens.slice(0, 2).join('、') || '相关主体'}，关键替换标识已按原样保留。

2. 需核实与待办
- 请向 ${tokens[2] || tokens[0] || '[联系人_01]'} 复核核心数据与时间节点。
- 如涉及财务或敏感凭证（${tokens[3] || tokens[1] || '[凭证_01]'}），请通过内部审批通道再次确认。
- 若模型偶发编造未知编号（例如 [人员_99]），下方还原器会自动标出提醒。`;
    setLlmInput(sampleReply);
    setSubTab('restore');
  };

  const handleCopyRestored = async () => {
    if (!restoreResult.restoredText) return;
    const ok = await copyToClipboard(restoreResult.restoredText);
    if (ok) {
      onAudit(
        'restore',
        `还原大模型回复并复制（成功还原 ${restoreResult.restoredCount} 处，未识别 ${restoreResult.unresolvedTokens.length} 处）`
      );
      onToast('已复制还原后的明文结果', 'success');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center rounded-lg bg-slate-100 p-1 dark:bg-slate-800 w-fit">
            <button
              type="button"
              onClick={() => setSubTab('table')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'table'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              双向映射表（{entries.length}）
            </button>
            <button
              type="button"
              onClick={() => setSubTab('restore')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'restore'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              大模型结果还原
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importFileRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileUp className="w-3.5 h-3.5" />
              导入/解密 JSON
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              明文 CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              明文 JSON
            </button>
            <button
              type="button"
              onClick={() => setEncryptOpen(true)}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              <Lock className="w-3.5 h-3.5" />
              AES 加密导出
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            当前任务 <span className="font-mono text-slate-700 dark:text-slate-200 tabular-nums">{taskId}</span> · 建议通过 <strong>AES-256-GCM 加密导出</strong> 实现脱敏文本与映射文件分离保管。
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ revealOriginalsInVault: !settings.revealOriginalsInVault })
            }
            className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:text-blue-400"
          >
            {settings.revealOriginalsInVault ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                隐藏明文（投屏保护）
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                显示原始明文
              </>
            )}
          </button>
        </div>
      </div>

      {subTab === 'table' ? (
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索替换值、明文或规则名称…"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                全部
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {CATEGORY_META[cat].short}
                </button>
              ))}
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {entries.length === 0 ? '当前任务暂无映射记录' : '没有符合筛选条件的映射项'}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                {entries.length === 0
                  ? '在「脱敏工作台」粘贴内容后，此处会自动生成双向映射表。'
                  : '请尝试清空搜索关键字或切换类别筛选。'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="py-2.5 px-4 whitespace-nowrap">占位符 / 替换值</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">类别</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">策略</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">原始明文</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">规则来源</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">命中</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                  {filteredEntries.map((entry) => {
                    const meta = CATEGORY_META[entry.category] || CATEGORY_META.custom;
                    const displayOriginal = settings.revealOriginalsInVault
                      ? entry.original
                      : partialMaskValue(entry.original, entry.category);
                    return (
                      <tr
                        key={entry.key}
                        className="hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {entry.token}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {STRATEGY_BADGE[entry.strategyUsed]}
                        </td>
                        <td
                          className="py-2.5 px-4 max-w-[280px] truncate font-mono text-slate-700 dark:text-slate-300"
                          title={settings.revealOriginalsInVault ? entry.original : '点击上方「显示原始明文」查看完整值'}
                        >
                          {displayOriginal}
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {entry.ruleName}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {entry.count}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopy(entry.key, entry.token, '替换值')}
                              title="复制替换值"
                              className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 dark:hover:bg-slate-700 dark:text-slate-400 cursor-pointer"
                            >
                              {copiedId === entry.key ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddAllowlistTerm(entry.original)}
                              title="加入白名单并忽略此项脱敏"
                              className="p-1.5 rounded hover:bg-amber-50 text-slate-500 hover:text-amber-700 dark:hover:bg-amber-500/15 dark:text-slate-400 dark:hover:text-amber-300 cursor-pointer"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] min-h-[420px]">
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  大模型返回文本（含占位符/别名）
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSimulateLlmReply}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    模拟模型回复
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap shrink-0">
                    <input
                      type="checkbox"
                      checked={settings.fuzzyRestore}
                      onChange={(e) => onUpdateSettings({ fuzzyRestore: e.target.checked })}
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    容错全角括号
                  </label>
                </div>
              </div>
              <div className="flex-1 p-4">
                <textarea
                  value={llmInput}
                  onChange={(e) => setLlmInput(e.target.value)}
                  placeholder="在此粘贴外部大模型处理完毕的回复（保留了 [人员_01]、拟真别名或 HMAC 摘要），系统将使用当前任务映射表在本地还原为原始信息…"
                  spellCheck={false}
                  className="h-full min-h-[320px] w-full resize-none bg-transparent text-[14px] leading-7 text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>
            </section>

            <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] min-h-[420px]">
              <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                  本地还原结果
                </h3>
                <button
                  type="button"
                  onClick={handleCopyRestored}
                  disabled={!restoreResult.restoredText}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
                >
                  <Copy className="w-3.5 h-3.5" />
                  复制还原结果
                </button>
              </div>
              <div className="flex-1 p-4 overflow-auto workbench-scroll">
                <HighlightText
                  text={restoreResult.restoredText}
                  segments={restoreSegments}
                  hoveredKey={hoveredRestoreKey}
                  onHover={setHoveredRestoreKey}
                  emptyPlaceholder="粘贴大模型回复后，此处将实时还原并高亮已恢复的字段"
                />
              </div>
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  成功还原 <strong className="font-semibold text-slate-900 dark:text-white">{restoreResult.restoredCount}</strong> 处（涉及 {restoreResult.uniqueRestoredCount} 个词条）
                </span>
                <span>未使用词条：{restoreResult.unusedTokens.length} 个</span>
              </div>
            </section>
          </div>

          {restoreResult.unresolvedTokens.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="font-semibold">
                    检测到 {restoreResult.unresolvedTokens.length} 个未在当前映射表中的占位符（可能是大模型改写或幻觉生成）：
                  </div>
                  <div className="mt-1 font-mono">
                    {restoreResult.unresolvedTokens.join('  ·  ')}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AES-256-GCM Encrypted Export Modal */}
      {encryptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setEncryptOpen(false)}
        >
          <form
            onSubmit={handleEncryptedExportSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#1E40AF] dark:text-blue-400" />
                  AES-256-GCM 加密导出映射表
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  使用浏览器原生 PBKDF2-SHA256（15 万次迭代）+ AES-256-GCM 在本地加密。口令不会保存，忘记将无法解密。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEncryptOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  设置加密口令（至少 4 位）
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={encPass}
                  onChange={(e) => setEncPass(e.target.value)}
                  autoFocus
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  再次确认口令
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={encPassConfirm}
                  onChange={(e) => setEncPassConfirm(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEncryptOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={encBusy}
                className="px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
              >
                {encBusy ? '加密中…' : '加密并下载 .maskenc.json'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Decrypt Imported Mapping Modal */}
      {pendingEnvelope && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setPendingEnvelope(null)}
        >
          <form
            onSubmit={handleDecryptSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Unlock className="w-4 h-4 text-[#1E40AF] dark:text-blue-400" />
                  解密映射文件
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  文件 <span className="font-mono">{pendingEnvelope.fileName}</span> · {pendingEnvelope.envelope.meta.entryCount} 条映射（任务 {pendingEnvelope.envelope.meta.taskId}）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingEnvelope(null)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 text-xs">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                请输入导出时设置的口令
              </label>
              <input
                type="password"
                required
                autoFocus
                value={decPass}
                onChange={(e) => setDecPass(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {decError && (
                <p className="mt-1.5 text-rose-600 dark:text-rose-400">{decError}</p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingEnvelope(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={decBusy}
                className="px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
              >
                {decBusy ? '解密中…' : '本地解密并导入'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
