import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { CATEGORY_META } from '../data/presets';
import { validateRegex } from '../engine/masker';
import { CustomTerm, EntityCategory, MaskProfile, MaskRule } from '../types/masking';
import { exportRulesJson } from '../utils/export';

interface RulesViewProps {
  profiles: MaskProfile[];
  activeProfile: MaskProfile;
  allRules: MaskRule[];
  customTerms: CustomTerm[];
  allowlist: string[];
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string, description: string, baseProfileId: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onToggleRuleForProfile: (ruleId: string) => void;
  onSaveCustomRule: (rule: MaskRule) => void;
  onDeleteCustomRule: (ruleId: string) => void;
  onImportCustomRules: (rules: MaskRule[]) => void;
  onAddCustomTerms: (terms: CustomTerm[]) => void;
  onRemoveCustomTerm: (id: string) => void;
  onUpdateAllowlist: (list: string[]) => void;
  onResetProfileRules: () => void;
  onToast: (message: string, tone?: 'default' | 'success' | 'warning') => void;
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_META) as Array<
  [EntityCategory, (typeof CATEGORY_META)[EntityCategory]]
>;

export const RulesView: React.FC<RulesViewProps> = ({
  profiles,
  activeProfile,
  allRules,
  customTerms,
  allowlist,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onToggleRuleForProfile,
  onSaveCustomRule,
  onDeleteCustomRule,
  onImportCustomRules,
  onAddCustomTerms,
  onRemoveCustomTerm,
  onUpdateAllowlist,
  onResetProfileRules,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'regex' | 'dictionary' | 'ner'>('regex');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<MaskRule | null>(null);
  const [testText, setTestText] = useState(
    '测试文本：内部单号 PRJ-2026-9981，密钥 token=sec_abc123456，联系人张衡。'
  );
  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDesc, setNewProfileDesc] = useState('');

  // Dictionary input states
  const [termInput, setTermInput] = useState('');
  const [termCategory, setTermCategory] = useState<EntityCategory>('custom');
  const [termLabelCn, setTermLabelCn] = useState('敏感词');
  const [allowInput, setAllowInput] = useState('');

  // NER JSON import
  const [nerJson, setNerJson] = useState(
    `[
  { "text": "星海协同项目", "label": "项目" },
  { "text": "林致远", "label": "人员" },
  { "text": "华辰智能", "label": "机构" }
]`
  );
  const importRulesRef = useRef<HTMLInputElement>(null);

  const openNewRuleEditor = () => {
    setEditingRule({
      id: `custom_${Date.now()}`,
      name: '',
      description: '',
      category: 'custom',
      labelCn: '自定义',
      labelEn: 'CUSTOM',
      pattern: 'PRJ-\\d{4}-\\d{4}',
      flags: 'g',
      captureGroup: 0,
      priority: 95,
      enabled: true,
      isCustom: true,
      sample: '内部单号 PRJ-2026-9981',
    });
    setTestText('内部单号 PRJ-2026-9981，备用单号 PRJ-2026-1024');
    setEditorOpen(true);
  };

  const openEditRule = (rule: MaskRule) => {
    setEditingRule({ ...rule });
    setTestText(rule.sample || '在此输入测试样本验证正则匹配效果…');
    setEditorOpen(true);
  };

  const editorValidation = useMemo(() => {
    if (!editingRule) return { valid: true };
    return validateRegex(editingRule.pattern, editingRule.flags);
  }, [editingRule]);

  const editorTestMatches = useMemo(() => {
    if (!editingRule || !editorValidation.valid || !testText) return [];
    const flags = editingRule.flags.includes('g') ? editingRule.flags : `${editingRule.flags}g`;
    try {
      const re = new RegExp(editingRule.pattern, flags);
      const list: Array<{ full: string; captured: string }> = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(testText)) !== null && guard < 30) {
        guard++;
        if (!m[0]) {
          re.lastIndex++;
          continue;
        }
        const captured =
          editingRule.captureGroup > 0 && m[editingRule.captureGroup]
            ? m[editingRule.captureGroup]
            : m[0];
        list.push({ full: m[0], captured });
      }
      return list;
    } catch {
      return [];
    }
  }, [editingRule, editorValidation.valid, testText]);

  const handleSaveRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    if (!editingRule.name.trim()) {
      onToast('请填写规则名称', 'warning');
      return;
    }
    if (!editorValidation.valid) {
      onToast('正则表达式语法有误，请先修正', 'warning');
      return;
    }
    onSaveCustomRule({
      ...editingRule,
      isCustom: true,
      name: editingRule.name.trim(),
      labelCn: editingRule.labelCn.trim() || '自定义',
      labelEn: (editingRule.labelEn.trim() || 'CUSTOM').toUpperCase(),
    });
    setEditorOpen(false);
    setEditingRule(null);
  };

  const handleImportRulesFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed) ? parsed : parsed.rules;
        if (!Array.isArray(list)) throw new Error('invalid');
        const validRules: MaskRule[] = list
          .filter((r: Partial<MaskRule>) => r && typeof r.pattern === 'string' && typeof r.name === 'string')
          .map((r: Partial<MaskRule>, idx: number) => ({
            id: r.id || `imp_${Date.now()}_${idx}`,
            name: r.name || '导入规则',
            description: r.description || '',
            category: r.category || 'custom',
            labelCn: r.labelCn || '自定义',
            labelEn: r.labelEn || 'CUSTOM',
            pattern: r.pattern || '',
            flags: r.flags || 'g',
            captureGroup: Number(r.captureGroup) || 0,
            priority: Number(r.priority) || 90,
            enabled: true,
            isCustom: true,
            sample: r.sample || '',
          }));
        onImportCustomRules(validRules);
        onToast(`已导入 ${validRules.length} 条自定义正则规则`, 'success');
      } catch {
        onToast('导入失败：JSON 规则文件格式不正确', 'warning');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleAddBulkTerms = () => {
    const lines = termInput
      .split(/[\r\n,，;；]+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const newItems: CustomTerm[] = lines.map((term, idx) => ({
      id: `term_${Date.now()}_${idx}`,
      term,
      category: termCategory,
      labelCn: termLabelCn.trim() || CATEGORY_META[termCategory].short,
      labelEn: CATEGORY_META[termCategory].short === '自定义' ? 'CUSTOM' : termCategory.toUpperCase(),
      caseSensitive: false,
      source: 'manual',
    }));
    onAddCustomTerms(newItems);
    setTermInput('');
    onToast(`已添加 ${newItems.length} 个敏感词条（优先级高于正则规则）`, 'success');
  };

  const handleAddAllowTerm = () => {
    const items = allowInput
      .split(/[\r\n,，;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    const next = Array.from(new Set([...allowlist, ...items]));
    onUpdateAllowlist(next);
    setAllowInput('');
    onToast(`已新增 ${items.length} 个白名单忽略项`, 'success');
  };

  const handleImportNerJson = () => {
    try {
      const parsed = JSON.parse(nerJson);
      if (!Array.isArray(parsed)) {
        onToast('请粘贴 JSON 数组，如 [{"text":"张三","label":"人员"}]', 'warning');
        return;
      }
      const labelToCat = (label: string): EntityCategory => {
        if (/人|姓|医|客|name|per/i.test(label)) return 'person';
        if (/机|公|司|院|org|comp/i.test(label)) return 'organization';
        if (/地|址|城|loc|addr/i.test(label)) return 'location';
        if (/电|邮|phone|email/i.test(label)) return 'contact';
        if (/金|钱|额|money|amount/i.test(label)) return 'financial';
        if (/时|日|date|time/i.test(label)) return 'date';
        if (/证|号|id|card/i.test(label)) return 'credential';
        if (/密|钥|token|key/i.test(label)) return 'secret';
        return 'custom';
      };

      const terms: CustomTerm[] = parsed
        .filter((item) => item && typeof item.text === 'string' && item.text.trim())
        .map((item, idx) => {
          const lbl = String(item.label || item.type || '实体').trim();
          const cat = labelToCat(lbl);
          return {
            id: `ner_${Date.now()}_${idx}`,
            term: item.text.trim(),
            category: cat,
            labelCn: lbl,
            labelEn: cat.toUpperCase(),
            caseSensitive: false,
            source: 'ner_import',
          };
        });

      if (terms.length === 0) {
        onToast('未解析到有效的 text 字段', 'warning');
        return;
      }
      onAddCustomTerms(terms);
      onToast(`已从内部小模型结果导入 ${terms.length} 个实体词条`, 'success');
    } catch {
      onToast('JSON 解析失败，请检查括号与引号格式', 'warning');
    }
  };

  const handleCreateProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    onCreateProfile(
      newProfileName.trim(),
      newProfileDesc.trim() || '自定义专业脱敏模式',
      activeProfile.id
    );
    setNewProfileName('');
    setNewProfileDesc('');
    setNewProfileOpen(false);
  };

  const customRulesOnly = allRules.filter((r) => r.isCustom);

  return (
    <div className="space-y-5">
      {/* Sub-navigation & Profile Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center rounded-lg bg-slate-100 p-1 dark:bg-slate-800 w-fit">
            <button
              type="button"
              onClick={() => setSubTab('regex')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'regex'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              正则规则（{allRules.length}）
            </button>
            <button
              type="button"
              onClick={() => setSubTab('dictionary')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'dictionary'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              词库与白名单（{customTerms.length}/{allowlist.length}）
            </button>
            <button
              type="button"
              onClick={() => setSubTab('ner')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'ner'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              小模型实体导入
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importRulesRef}
              type="file"
              accept=".json"
              onChange={handleImportRulesFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importRulesRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileUp className="w-3.5 h-3.5" />
              导入规则
            </button>
            <button
              type="button"
              onClick={() => {
                exportRulesJson(customRulesOnly.length > 0 ? customRulesOnly : allRules);
                onToast('已导出规则集 JSON', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              导出规则
            </button>
            <button
              type="button"
              onClick={openNewRuleEditor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              <Plus className="w-3.5 h-3.5" />
              新建正则规则
            </button>
          </div>
        </div>
      </div>

      {subTab === 'regex' && (
        <div className="space-y-4">
          {/* Profile Selector Row */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  当前配置模式：{activeProfile.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {activeProfile.description}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onResetProfileRules}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  恢复默认勾选
                </button>
                <button
                  type="button"
                  onClick={() => setNewProfileOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  另存为新模式
                </button>
                {!activeProfile.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(activeProfile.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    删除模式
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectProfile(p.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    p.id === activeProfile.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {p.name}
                  {!p.isBuiltIn && ' *'}
                </button>
              ))}
            </div>
          </div>

          {/* Rules Table */}
          <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="py-2.5 px-4 w-14">启用</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">规则名称</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">占位符代词</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">匹配表达式预览</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">优先级</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                  {allRules.map((rule) => {
                    const meta = CATEGORY_META[rule.category] || CATEGORY_META.custom;
                    const enabled = activeProfile.enabledRuleIds.includes(rule.id);
                    return (
                      <tr
                        key={rule.id}
                        className="hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-4">
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={() => onToggleRuleForProfile(rule.id)}
                            aria-label={`启用规则 ${rule.name}`}
                            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {rule.name}
                            {rule.isCustom && (
                              <span className="ml-2 text-[11px] font-normal text-orange-600 dark:text-orange-400">
                                自定义
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 max-w-xs truncate">
                            {rule.description}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className={`font-medium ${meta.textClass}`}>
                            {meta.short} · {rule.labelCn}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {rule.captureGroup > 0 ? `捕获组 ${rule.captureGroup}` : '全量匹配'}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 max-w-[280px]">
                          <code className="block truncate rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300" title={rule.pattern}>
                            /{rule.pattern}/{rule.flags}
                          </code>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {rule.priority}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditRule(rule)}
                              className="px-2 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              {rule.isCustom ? '编辑' : '测试/复制'}
                            </button>
                            {rule.isCustom && (
                              <button
                                type="button"
                                onClick={() => onDeleteCustomRule(rule.id)}
                                className="p-1.5 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 cursor-pointer"
                                title="删除自定义规则"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subTab === 'dictionary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Custom Blacklist / Sensitive Dictionary */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826] flex flex-col">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              自定义敏感词库（强制脱敏，优先级最高）
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              适合填入内部项目代号、未按常规命名的高管姓名、专属产品名等正则难以穷举的词条。
            </p>

            <div className="mt-3 space-y-2.5">
              <textarea
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                rows={3}
                placeholder="支持换行或逗号分隔批量添加，例如：&#10;星海协同项目&#10;北斗二号方案"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={termCategory}
                  onChange={(e) => {
                    const cat = e.target.value as EntityCategory;
                    setTermCategory(cat);
                    setTermLabelCn(CATEGORY_META[cat].short);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {CATEGORY_OPTIONS.map(([val, meta]) => (
                    <option key={val} value={val}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={termLabelCn}
                  onChange={(e) => setTermLabelCn(e.target.value)}
                  placeholder="占位符前缀，如：项目"
                  className="h-8 w-32 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddBulkTerms}
                  className="h-8 px-3 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
                >
                  加入词库
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex-1 overflow-auto max-h-72 space-y-1.5 workbench-scroll">
              {customTerms.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
                  暂无自定义敏感词条
                </p>
              ) : (
                customTerms.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {item.term}
                      </span>
                      <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                      <span className={CATEGORY_META[item.category].textClass}>
                        {item.labelCn}
                      </span>
                      {item.source === 'ner_import' && (
                        <span className="ml-2 text-[11px] text-slate-400">小模型导入</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomTerm(item.id)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Allowlist */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826] flex flex-col">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              白名单（永不脱敏，用于消除误报）
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              对于公开示例域名、本地回环 IP、公司公开客服号或被误识别的通用词语，加入白名单即可跳过。
            </p>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={allowInput}
                onChange={(e) => setAllowInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddAllowTerm();
                  }
                }}
                placeholder="输入需忽略的词条，逗号分隔…"
                className="flex-1 h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddAllowTerm}
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                添加
              </button>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex-1 overflow-auto max-h-72 space-y-1.5 workbench-scroll">
              {allowlist.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
                  白名单为空
                </p>
              ) : (
                allowlist.map((word) => (
                  <div
                    key={word}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-900/60"
                  >
                    <span className="font-mono text-slate-800 dark:text-slate-200">{word}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateAllowlist(allowlist.filter((w) => w !== word))}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {subTab === 'ner' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121826]">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            内部小模型（NER）实体结果快捷导入
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            实际落地时，正则擅长处理格式固定的数字与密钥，而内部轻量级小模型（如本地 Qwen/BERT/GLiNER）擅长识别上下文人名、项目代号与机构简称。
            将小模型抽取的 JSON 实体粘贴到下方，即可一键合并至本地敏感词库，与正则引擎协同生成统一的「代词+数字」双向映射表。
          </p>

          <textarea
            value={nerJson}
            onChange={(e) => setNerJson(e.target.value)}
            rows={8}
            spellCheck={false}
            className="mt-4 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-6 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400 dark:text-slate-500">
              支持格式：<code className="font-mono">{'[{"text": "实体名", "label": "类别"}]'}</code>（也兼容 <code className="font-mono">type</code> 字段）
            </span>
            <button
              type="button"
              onClick={handleImportNerJson}
              className="px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              解析并导入词库
            </button>
          </div>
        </section>
      )}

      {/* Regex Rule Editor Modal with Live Sandbox */}
      {editorOpen && editingRule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setEditorOpen(false)}
        >
          <form
            onSubmit={handleSaveRuleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto workbench-scroll rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {editingRule.isCustom ? '编辑自定义正则规则' : '测试或另存为自定义规则'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  支持通过「捕获组 1」保留字段前缀（例如仅替换 <code className="font-mono">password=</code> 后的值）。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  规则名称
                </label>
                <input
                  type="text"
                  required
                  value={editingRule.name}
                  onChange={(e) => setEditingRule({ ...editingRule, name: e.target.value })}
                  placeholder="例如：内部项目编号"
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  实体类别
                </label>
                <select
                  value={editingRule.category}
                  onChange={(e) =>
                    setEditingRule({ ...editingRule, category: e.target.value as EntityCategory })
                  }
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {CATEGORY_OPTIONS.map(([val, meta]) => (
                    <option key={val} value={val}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  中文代词前缀
                </label>
                <input
                  type="text"
                  value={editingRule.labelCn}
                  onChange={(e) => setEditingRule({ ...editingRule, labelCn: e.target.value })}
                  placeholder="如：项目号"
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  英文代词前缀
                </label>
                <input
                  type="text"
                  value={editingRule.labelEn}
                  onChange={(e) => setEditingRule({ ...editingRule, labelEn: e.target.value })}
                  placeholder="如：PROJECT_ID"
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  正则表达式（不含首尾斜杠）
                </label>
                <input
                  type="text"
                  value={editingRule.pattern}
                  onChange={(e) => setEditingRule({ ...editingRule, pattern: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                  {editorValidation.valid ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      语法有效
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                      <XCircle className="w-3.5 h-3.5" />
                      {editorValidation.error}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    标志位 Flags
                  </label>
                  <input
                    type="text"
                    value={editingRule.flags}
                    onChange={(e) => setEditingRule({ ...editingRule, flags: e.target.value })}
                    placeholder="gi"
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    替换捕获组
                  </label>
                  <select
                    value={editingRule.captureGroup}
                    onChange={(e) =>
                      setEditingRule({ ...editingRule, captureGroup: Number(e.target.value) })
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value={0}>0（全量匹配）</option>
                    <option value={1}>1（仅第 1 组）</option>
                    <option value={2}>2（仅第 2 组）</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    冲突优先级
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={editingRule.priority}
                    onChange={(e) =>
                      setEditingRule({ ...editingRule, priority: Number(e.target.value) || 50 })
                    }
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  实时测试沙盒
                </label>
                <textarea
                  rows={2}
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  命中结果（{editorTestMatches.length}）：
                  {editorTestMatches.length === 0 ? (
                    <span className="ml-1 text-slate-400">无匹配</span>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {editorTestMatches.map((m, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] text-blue-800 dark:bg-blue-500/20 dark:text-blue-200"
                        >
                          {m.captured}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
              >
                {editingRule.isCustom ? '保存规则' : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    另存为我的规则
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Custom Profile Modal */}
      {newProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={() => setNewProfileOpen(false)}
        >
          <form
            onSubmit={handleCreateProfileSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              新建自定义脱敏模式
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              基于当前「{activeProfile.name}」的已启用规则克隆一份新配置。
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  模式名称
                </label>
                <input
                  type="text"
                  required
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="例如：供应链采购专审"
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  适用说明
                </label>
                <input
                  type="text"
                  value={newProfileDesc}
                  onChange={(e) => setNewProfileDesc(e.target.value)}
                  placeholder="简要描述适用团队与脱敏重点"
                  className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewProfileOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
              >
                创建模式
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
