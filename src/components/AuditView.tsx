import React, { useMemo, useState } from 'react';
import { Download, KeyRound, Search, Trash2 } from 'lucide-react';
import { AppSettings, AuditAction, AuditEntry, MappingScope } from '../types/masking';
import { exportAuditCsv } from '../utils/export';

interface AuditViewProps {
  logs: AuditEntry[];
  taskId: string;
  sessionKeyFingerprint: string;
  onRotateKey: () => void;
  onNewTask: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearLogs: () => void;
  onToast: (message: string, tone?: 'default' | 'success' | 'warning') => void;
}

const ACTION_LABELS: Record<AuditAction, string> = {
  mask: '执行脱敏',
  restore: '还原结果',
  export_masked: '导出安全文本',
  export_mapping: '导出映射表',
  import_mapping: '导入映射表',
  export_audit: '导出审计',
  profile_change: '切换模式',
  rule_update: '规则变更',
  new_task: '新建隔离任务',
  rotate_key: '轮换密钥',
  clear_session: '清空会话',
};

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch {
    return iso;
  }
}

export const AuditView: React.FC<AuditViewProps> = ({
  logs,
  taskId,
  sessionKeyFingerprint,
  onRotateKey,
  onNewTask,
  settings,
  onUpdateSettings,
  onClearLogs,
  onToast,
}) => {
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | AuditAction>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.profileName.toLowerCase().includes(q) ||
        (l.taskId || '').toLowerCase().includes(q) ||
        l.payloadHash.toLowerCase().includes(q)
      );
    });
  }, [logs, query, actionFilter]);

  const totalMaskedOps = logs.filter((l) => l.action === 'export_masked' || l.action === 'mask').length;
  const totalRestores = logs.filter((l) => l.action === 'restore').length;
  const totalExportMappings = logs.filter((l) => l.action === 'export_mapping').length;

  return (
    <div className="space-y-5">
      {/* Privacy Preferences & Key Management Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121826]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              隐私保护、作用域与 HMAC 密钥管理
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              审计日志仅保存操作时间、任务ID、实体计数与带密钥 HMAC-SHA256 指纹，绝不落盘原始敏感明文。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-200">
            <select
              aria-label="映射作用域"
              value={settings.mappingScope}
              onChange={(e) =>
                onUpdateSettings({ mappingScope: e.target.value as MappingScope })
              }
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="task">作用域：当前任务复用编号</option>
              <option value="single">作用域：单次文本独立编号</option>
            </select>
            <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={settings.persistMappingLocally}
                onChange={(e) => {
                  onUpdateSettings({ persistMappingLocally: e.target.checked });
                  onToast(
                    e.target.checked
                      ? '已开启映射表本地缓存（仅存于此浏览器）'
                      : '已切换为纯内存模式，刷新页面后映射立即清除',
                    e.target.checked ? 'warning' : 'success'
                  );
                }}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              刷新后保留映射表
            </label>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
            <span>
              当前任务：<span className="font-mono font-medium text-slate-800 dark:text-slate-100 tabular-nums">{taskId}</span>
            </span>
            <span>
              HMAC 密钥指纹：<span className="font-mono font-medium text-slate-800 dark:text-slate-100 tabular-nums">{sessionKeyFingerprint}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRotateKey}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <KeyRound className="w-3.5 h-3.5" />
              轮换会话密钥
            </button>
            <button
              type="button"
              onClick={onNewTask}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              新建隔离任务
            </button>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-slate-400 dark:text-slate-500">累计审计记录</div>
            <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
              {logs.length}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-slate-500">脱敏 / 安全导出</div>
            <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
              {totalMaskedOps}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-slate-500">大模型结果还原</div>
            <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
              {totalRestores}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-slate-500">映射表导出次数</div>
            <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
              {totalExportMappings}
            </div>
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121826] overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索摘要、任务ID或指纹…"
                className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value as 'all' | AuditAction)}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">全部操作</option>
              {(Object.entries(ACTION_LABELS) as Array<[AuditAction, string]>).map(
                ([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={() => {
                exportAuditCsv(logs);
                onToast('已导出审计日志 CSV', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              导出审计 CSV
            </button>
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={onClearLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              清空记录
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              暂无审计记录
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              在工作台中执行复制安全文本、导出加密映射或还原大模型回复时，将自动记录于此。
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                  <th className="py-2.5 px-4 whitespace-nowrap">操作时间</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">任务ID</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">操作类型</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">使用模式</th>
                  <th className="py-2.5 px-4">摘要说明</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">替换 / 词条</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">HMAC 指纹</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                {filtered.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 transition-colors dark:hover:bg-slate-800/40"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatTime(log.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {log.taskId || '-'}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {ACTION_LABELS[log.action]}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {log.profileName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {log.summary}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {log.totalEntities} / {log.uniqueEntities}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      {log.payloadHash}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
