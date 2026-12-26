import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileUp,
  FolderPlus,
  Info,
  RotateCcw,
  Send,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../data/presets';
import { buildLlmPromptPacket } from '../engine/masker';
import {
  AppSettings,
  CategoryStrategy,
  EntityCategory,
  MappingScope,
  MaskProfile,
  MaskResult,
  MaskStrategy,
  PlaceholderStyle,
} from '../types/masking';
import { copyToClipboard, downloadTextFile } from '../utils/export';
import { HighlightSegment, HighlightText } from './HighlightText';

interface WorkbenchViewProps {
  profiles: MaskProfile[];
  activeProfile: MaskProfile;
  onSelectProfile: (profileId: string) => void;
  inputText: string;
  onChangeInput: (text: string) => void;
  onLoadSample: () => void;
  onClearSession: () => void;
  taskId: string;
  onNewTask: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateCategoryStrategy: (cat: EntityCategory, strategy: CategoryStrategy) => void;
  onResetCategoryStrategies: () => void;
  result: MaskResult;
  mutedCategories: Set<EntityCategory>;
  onToggleCategory: (cat: EntityCategory) => void;
  onAddAllowlistTerm: (term: string) => void;
  onNavigateToVault: () => void;
  onAudit: (action: 'mask' | 'export_masked', summary: string) => void;
  onToast: (message: string, tone?: 'default' | 'success' | 'warning') => void;
}

const STYLE_OPTIONS: Array<{ value: PlaceholderStyle; label: string; preview: string }> = [
  { value: 'bracket_cn', label: '方括号', preview: '[人员_01]' },
  { value: 'double_curly', label: '双花括号', preview: '{{人员_01}}' },
  { value: 'xml_tag', label: 'XML 标签', preview: '<人员_01>' },
  { value: 'plain_cn', label: '极简代词', preview: '人员01' },
];

const STRATEGY_OPTIONS: Array<{ value: MaskStrategy; label: string }> = [
  { value: 'reversible', label: '固定代词（推荐）' },
  { value: 'synthetic', label: '拟真别名（可选）' },
  { value: 'generalize', label: '区间化 / 泛化' },
  { value: 'partial', label: '部分星号掩码' },
  { value: 'hmac', label: 'HMAC 密钥摘要' },
  { value: 'redact', label: '直接删除' },
];

const CATEGORY_STRATEGY_OPTIONS: Array<{ value: CategoryStrategy; label: string }> = [
  { value: 'inherit', label: '跟随全局' },
  { value: 'reversible', label: '固定代词' },
  { value: 'synthetic', label: '拟真别名' },
  { value: 'generalize', label: '区间泛化' },
  { value: 'partial', label: '部分掩码' },
  { value: 'hmac', label: 'HMAC 摘要' },
  { value: 'redact', label: '直接删除' },
  { value: 'keep', label: '保留原文' },
];

const STRATEGY_SHORT_LABEL: Record<Exclude<CategoryStrategy, 'inherit'>, string> = {
  reversible: '代词',
  synthetic: '拟真',
  generalize: '泛化',
  partial: '掩码',
  hmac: 'HMAC',
  redact: '删除',
  keep: '保留',
};

export const WorkbenchView: React.FC<WorkbenchViewProps> = ({
  profiles,
  activeProfile,
  onSelectProfile,
  inputText,
  onChangeInput,
  onLoadSample,
  onClearSession,
  taskId,
  onNewTask,
  settings,
  onUpdateSettings,
  onUpdateCategoryStrategy,
  onResetCategoryStrategies,
  result,
  mutedCategories,
  onToggleCategory,
  onAddAllowlistTerm,
  onNavigateToVault,
  onAudit,
  onToast,
}) => {
  const [leftTab, setLeftTab] = useState<'edit' | 'review'>('edit');
  const [rightTab, setRightTab] = useState<'highlight' | 'plain'>('highlight');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selectedSpanKey, setSelectedSpanKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [tierOpen, setTierOpen] = useState(false);
  const [leakOpen, setLeakOpen] = useState(false);
  const [promptInstruction, setPromptInstruction] = useState(
    '请帮我总结关键信息、风险要点与下一步待办，输出条理清晰的结构化回复。'
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const originalSegments = useMemo<HighlightSegment[]>(
    () =>
      result.spans.map((s) => ({
        start: s.start,
        end: s.end,
        label: s.original,
        key: s.token,
        category: s.category,
        tooltip: `${s.ruleName}（${STRATEGY_SHORT_LABEL[s.strategyUsed]}） → ${s.token}`,
      })),
    [result.spans]
  );

  const maskedSegments = useMemo<HighlightSegment[]>(
    () =>
      result.maskedSpans.map((s) => ({
        start: s.start,
        end: s.end,
        label: s.token,
        key: s.token,
        category: s.category,
        tooltip: `${s.ruleName}（${STRATEGY_SHORT_LABEL[s.strategyUsed]}） · 原文：${s.original}`,
      })),
    [result.maskedSpans]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedSpanKey) return null;
    return result.entries.find((e) => e.token === selectedSpanKey) || null;
  }, [selectedSpanKey, result.entries]);

  const activeCategoryEntries = useMemo(() => {
    return (Object.entries(result.categoryCounts) as Array<[EntityCategory, number]>)
      .filter(([cat, count]) => count > 0 || mutedCategories.has(cat) || (settings.categoryStrategies[cat] && settings.categoryStrategies[cat] !== 'inherit'))
      .sort((a, b) => b[1] - a[1]);
  }, [result.categoryCounts, mutedCategories, settings.categoryStrategies]);

  const overrideCount = useMemo(
    () =>
      Object.values(settings.categoryStrategies).filter((v) => v && v !== 'inherit').length,
    [settings.categoryStrategies]
  );

  const usingSyntheticAnywhere =
    settings.strategy === 'synthetic' ||
    Object.values(settings.categoryStrategies).includes('synthetic');

  const handleCopyMasked = async () => {
    if (!result.maskedText) {
      onToast('暂无可复制的脱敏文本', 'warning');
      return;
    }
    const ok = await copyToClipboard(result.maskedText);
    if (ok) {
      setCopiedKey('masked');
      setTimeout(() => setCopiedKey(null), 1600);
      const warnSuffix =
        result.leakReport.highCount > 0
          ? `（注意：防漏自检有 ${result.leakReport.highCount} 项高危提醒）`
          : '';
      onAudit('export_masked', `复制安全文本（替换 ${result.totalReplacements} 处）${warnSuffix}`);
      onToast(
        result.leakReport.highCount > 0
          ? `已复制，但防漏自检发现 ${result.leakReport.highCount} 项高危残留，请先核查`
          : '已复制脱敏安全文本，可直接发给大模型',
        result.leakReport.highCount > 0 ? 'warning' : 'success'
      );
    }
  };

  const handleDownloadMasked = () => {
    if (!result.maskedText) return;
    downloadTextFile(`已脱敏_${taskId}_${activeProfile.shortName}.txt`, result.maskedText);
    onAudit('export_masked', `导出安全文本文件（替换 ${result.totalReplacements} 处）`);
    onToast('已导出脱敏文本文件', 'success');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      onChangeInput(content);
      setLeftTab('edit');
      onToast(`已载入文件 ${file.name}（本地解析）`, 'success');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const promptPacket = useMemo(
    () =>
      buildLlmPromptPacket(
        result.maskedText,
        result.entries.filter((e) => e.count > 0),
        promptInstruction
      ),
    [result.maskedText, result.entries, promptInstruction]
  );

  const handleCopyPrompt = async () => {
    if (!result.maskedText) return;
    const ok = await copyToClipboard(promptPacket);
    if (ok) {
      onAudit('export_masked', `复制大模型 Prompt 包装包（${result.uniqueCount} 个词条）`);
      onToast('已复制安全 Prompt，发送后可将模型回复粘贴到「映射与还原」', 'success');
      setPromptOpen(false);
    }
  };

  const { leakReport } = result;
  const leakHasIssues = leakReport.issues.length > 0;
  const leakSeverityLabel =
    leakReport.highCount > 0
      ? `发现 ${leakReport.highCount} 项高危残留`
      : leakReport.mediumCount > 0
      ? `发现 ${leakReport.mediumCount} 项风险提示`
      : leakReport.infoCount > 0
      ? `防漏自检通过 · 附 ${leakReport.infoCount} 项隐私提示`
      : '防漏自检通过 · 未检出残留明文或高危特征';

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Profile Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="脱敏模式">
            {profiles.map((p) => {
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectProfile(p.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#1E40AF] text-white dark:bg-blue-500 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {p.shortName}
                </button>
              );
            })}
          </div>

          {/* Strategy & Placeholder Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="全局默认策略"
              value={settings.strategy}
              onChange={(e) => onUpdateSettings({ strategy: e.target.value as MaskStrategy })}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
            >
              {STRATEGY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  默认：{opt.label}
                </option>
              ))}
            </select>

            {(settings.strategy === 'reversible' || settings.strategy === 'synthetic') && (
              <>
                <select
                  aria-label="占位符格式"
                  value={settings.placeholder.style}
                  onChange={(e) =>
                    onUpdateSettings({
                      placeholder: {
                        ...settings.placeholder,
                        style: e.target.value as PlaceholderStyle,
                      },
                    })
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                >
                  {STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}（{opt.preview}）
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      placeholder: {
                        ...settings.placeholder,
                        useEnglishLabel: !settings.placeholder.useEnglishLabel,
                      },
                    })
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  代词：{settings.placeholder.useEnglishLabel ? '英文' : '中文'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setTierOpen((v) => !v)}
              className={`h-8 inline-flex items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierOpen || overrideCount > 0
                  ? 'border-blue-300 bg-blue-50 text-[#1E40AF] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              分级策略{overrideCount > 0 ? `（${overrideCount}）` : ''}
            </button>
          </div>
        </div>

        {/* Metadata & Task Scope Row */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {activeProfile.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>任务 <span className="font-mono text-slate-700 dark:text-slate-200 tabular-nums">{taskId}</span></span>
            <span aria-hidden="true">·</span>
            <select
              aria-label="映射作用域"
              value={settings.mappingScope}
              onChange={(e) =>
                onUpdateSettings({ mappingScope: e.target.value as MappingScope })
              }
              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="task">作用域：当前任务复用编号</option>
              <option value="single">作用域：单次文本独立编号</option>
            </select>
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1 font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0 cursor-pointer dark:text-blue-400"
              title="新建隔离任务：清空旧编号映射并轮换 HMAC 会话密钥，避免跨任务关联"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              新建隔离任务
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            <span>
              已替换 <strong className="font-semibold text-slate-800 dark:text-slate-100">{result.totalReplacements}</strong> 处
            </span>
            <span>
              独立词条 <strong className="font-semibold text-slate-800 dark:text-slate-100">{result.uniqueCount}</strong> 个
            </span>
            <span>
              词库命中 <strong className="font-semibold text-slate-800 dark:text-slate-100">{result.dictionaryHits}</strong> 处
            </span>
          </div>
        </div>

        {/* Optional Synthetic Mode Notice */}
        {usingSyntheticAnywhere && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              已启用<strong>拟真别名模式</strong>：更适合文案润色与自然语言改写，但假数据可能影响事实推理且人工审校难度较高。请结合右侧高亮对照核查后再外发。
            </span>
          </div>
        )}
      </div>

      {/* Expandable Per-Category Tiered Strategy Matrix */}
      {tierOpen && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                按实体类别分级脱敏与泛化（保留业务语义）
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                可针对不同敏感等级混用策略：例如证件/密钥使用「固定代词」或「直接删除」，金额/日期使用「区间泛化」保留量级与时间段。
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetCategoryStrategies}
                className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                全部跟随全局
              </button>
              <button
                type="button"
                onClick={() => setTierOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="收起分级策略"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(Object.keys(CATEGORY_META) as EntityCategory[]).map((cat) => {
              const meta = CATEGORY_META[cat];
              const current = settings.categoryStrategies[cat] || 'inherit';
              const isOverridden = current !== 'inherit';
              return (
                <div
                  key={cat}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    isOverridden
                      ? 'border-blue-200 bg-blue-50/50 dark:border-blue-500/30 dark:bg-blue-500/10'
                      : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-xs shrink-0 ${meta.swatchClass}`} />
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {meta.label}
                    </span>
                  </div>
                  <select
                    aria-label={`${meta.label}策略`}
                    value={current}
                    onChange={(e) =>
                      onUpdateCategoryStrategy(cat, e.target.value as CategoryStrategy)
                    }
                    className="h-7 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {CATEGORY_STRATEGY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Raw Sensitive Input */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] min-h-[450px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                原始敏感文本
              </h2>
              <div className="flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setLeftTab('edit')}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    leftTab === 'edit'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('review')}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    leftTab === 'review'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  高亮审校
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.log,.csv,.json,.sql,.yaml,.yml,.env"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
                title="导入本地文本文件（不上传服务器）"
              >
                <FileUp className="w-3.5 h-3.5" />
                导入
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                载入示例
              </button>
              <button
                type="button"
                onClick={onClearSession}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                title="清空文本和当前映射"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            </div>
          </div>

          <div className="flex-1 p-4 overflow-auto workbench-scroll">
            {leftTab === 'edit' ? (
              <textarea
                value={inputText}
                onChange={(e) => onChangeInput(e.target.value)}
                placeholder="在此粘贴包含姓名、手机号、身份证、合同金额、报错日志或密钥的原始内容。所有识别与替换均在浏览器本地完成，不会上传至任何服务器…"
                spellCheck={false}
                className="h-full min-h-[360px] w-full resize-none bg-transparent text-[14px] leading-7 text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            ) : (
              <HighlightText
                text={inputText}
                segments={originalSegments}
                hoveredKey={hoveredKey}
                selectedKey={selectedSpanKey}
                onHover={setHoveredKey}
                onSelect={(seg) => setSelectedSpanKey(seg.key)}
                emptyPlaceholder="请先输入文本或点击「载入示例」"
              />
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500 tabular-nums">
            <span>{inputText.length} 字符 · {inputText ? inputText.split(/\r?\n/).length : 0} 行</span>
            <span>点击「高亮审校」可逐项核查或加入白名单</span>
          </div>
        </section>

        {/* Right: Desensitized Safe Output */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] min-h-[450px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                脱敏安全文本
              </h2>
              <div className="flex items-center rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setRightTab('highlight')}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'highlight'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  高亮对照
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('plain')}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    rightTab === 'plain'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  纯文本
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleDownloadMasked}
                disabled={!result.maskedText}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                导出
              </button>
              <button
                type="button"
                onClick={() => setPromptOpen(true)}
                disabled={!result.maskedText}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Send className="w-3.5 h-3.5" />
                包装 Prompt
              </button>
              <button
                type="button"
                onClick={handleCopyMasked}
                disabled={!result.maskedText}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
              >
                {copiedKey === 'masked' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    复制安全文本
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 p-4 overflow-auto workbench-scroll">
            {rightTab === 'highlight' ? (
              <HighlightText
                text={result.maskedText}
                segments={maskedSegments}
                hoveredKey={hoveredKey}
                selectedKey={selectedSpanKey}
                onHover={setHoveredKey}
                onSelect={(seg) => setSelectedSpanKey(seg.key)}
                emptyPlaceholder="左侧输入内容后，此处将实时生成脱敏安全文本"
              />
            ) : (
              <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-slate-800 dark:text-slate-200 select-all">
                {result.maskedText || '暂无内容'}
              </pre>
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
            <span className="font-mono tabular-nums" title="使用当前会话随机密钥计算的 HMAC-SHA256 摘要，不可反推明文">
              HMAC 指纹：{result.fingerprint}
            </span>
            <button
              type="button"
              onClick={onNavigateToVault}
              className="inline-flex items-center gap-1 font-medium text-[#1E40AF] hover:underline whitespace-nowrap shrink-0 cursor-pointer dark:text-blue-400"
            >
              双向映射表（{result.uniqueCount}）
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Secondary Leak Check Strip */}
      {inputText && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            leakReport.highCount > 0
              ? 'border-rose-200 bg-rose-50/75 text-rose-900 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200'
              : leakReport.mediumCount > 0
              ? 'border-amber-200 bg-amber-50/75 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200'
              : 'border-emerald-200 bg-emerald-50/65 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-medium min-w-0">
              {leakReport.highCount > 0 || leakReport.mediumCount > 0 ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{leakSeverityLabel}</span>
            </div>
            {leakHasIssues && (
              <button
                type="button"
                onClick={() => setLeakOpen((v) => !v)}
                className="inline-flex items-center gap-1 font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {leakOpen ? '收起详情' : '查看详情'}
                {leakOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {leakOpen && leakHasIssues && (
            <div className="mt-3 pt-3 border-t border-current/15 space-y-2">
              {leakReport.issues.map((issue) => (
                <div key={issue.id} className="leading-5">
                  <div className="font-semibold">
                    [{issue.severity === 'high' ? '高危' : issue.severity === 'medium' ? '中风险' : '提示'}] {issue.title}
                  </div>
                  <div className="opacity-90">{issue.detail}</div>
                  {issue.sample && (
                    <div className="mt-0.5 font-mono text-[11px] opacity-85">
                      示例：{issue.sample}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Token Inspector Strip */}
      {selectedEntry && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between dark:border-blue-500/30 dark:bg-blue-500/10">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-mono font-semibold text-blue-900 dark:text-blue-200">
              {selectedEntry.token}
            </span>
            <span className="text-slate-400">↔</span>
            <span className="font-medium text-slate-900 dark:text-white break-all">
              {selectedEntry.original}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-600 dark:text-slate-300">
              {selectedEntry.ruleName}（{STRATEGY_SHORT_LABEL[selectedEntry.strategyUsed]}）
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              命中 {selectedEntry.count} 次
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onAddAllowlistTerm(selectedEntry.original);
                setSelectedSpanKey(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              加入白名单（不脱敏）
            </button>
            <button
              type="button"
              onClick={() => setSelectedSpanKey(null)}
              aria-label="关闭详情"
              className="p-1.5 rounded-md text-slate-500 hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Category Breakdown & Filter Strip */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#121826]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
            实体类别分布与临时开关（点击类别可切换本次是否脱敏，或点上方「分级策略」调整泛化/替换方式）
          </div>
        </div>
        {activeCategoryEntries.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
            暂未检测到敏感实体。输入内容或点击上方「载入示例」即可查看分类统计。
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {activeCategoryEntries.map(([cat, count]) => {
              const meta = CATEGORY_META[cat];
              const isMuted = mutedCategories.has(cat);
              const override = settings.categoryStrategies[cat];
              const effective = override && override !== 'inherit' ? override : null;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onToggleCategory(cat)}
                  className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isMuted
                      ? 'border-dashed border-slate-300 text-slate-400 line-through bg-transparent dark:border-slate-700 dark:text-slate-500'
                      : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-xs ${isMuted ? 'bg-slate-300 dark:bg-slate-600' : meta.swatchClass}`} />
                  <span>{meta.label}</span>
                  {effective && !isMuted && (
                    <span className="text-[11px] text-[#1E40AF] dark:text-blue-400">
                      {STRATEGY_SHORT_LABEL[effective]}
                    </span>
                  )}
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {isMuted ? '已跳过' : count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Prompt Wrapper Modal */}
      {promptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setPromptOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  打包大模型安全调用 Prompt
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  自动附带「原样保留替换标识」系统约束，确保外部大模型处理后仍可通过映射表无损还原。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromptOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  给大模型的任务要求
                </label>
                <textarea
                  value={promptInstruction}
                  onChange={(e) => setPromptInstruction(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  最终发送预览（已脱敏，不含任何原始敏感值）
                </label>
                <pre className="max-h-72 overflow-auto workbench-scroll rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[12px] leading-5 text-slate-700 whitespace-pre-wrap dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-300">
                  {promptPacket}
                </pre>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPromptOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1E40AF] text-white hover:bg-[#1E3A8A] dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                复制完整安全 Prompt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
