import { AuditEntry, MappingEntry, MaskRule } from '../types/masking';
import { encryptMappingBundle } from './crypto';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMappingCsv(entries: MappingEntry[], taskId?: string): void {
  const header = ['任务ID', '占位符/替换值', '策略', '实体类别', '原始明文', '命中次数', '来源类型', '命中规则', '首次记录时间'];
  const rows = entries.map((e) =>
    [
      e.taskId || taskId || '',
      e.token,
      e.strategyUsed,
      e.labelCn,
      e.original,
      e.count,
      e.source === 'dictionary' ? '词库/导入' : '正则规则',
      e.ruleName,
      e.firstSeenAt,
    ]
      .map(csvCell)
      .join(',')
  );
  const csv = '\uFEFF' + [header.map(csvCell).join(','), ...rows].join('\r\n');
  downloadTextFile(`脱敏映射表_${taskId || stamp()}.csv`, csv, 'text/csv;charset=utf-8');
}

export function exportMappingJson(
  entries: MappingEntry[],
  profileName: string,
  taskId: string,
  maskedText?: string
): void {
  const forward: Record<string, string> = {};
  const reverse: Record<string, string> = {};
  for (const e of entries) {
    forward[e.original] = e.token;
    reverse[e.token] = e.original;
  }
  const bundle = {
    schema: 'maskforge-mapping-v2',
    exportedAt: new Date().toISOString(),
    profileName,
    taskId,
    entries,
    forward,
    reverse,
    ...(maskedText !== undefined ? { maskedText } : {}),
  };
  downloadTextFile(
    `脱敏双向映射_${taskId}_${stamp()}.json`,
    JSON.stringify(bundle, null, 2),
    'application/json;charset=utf-8'
  );
}

/** Export mapping bundle encrypted with PBKDF2-SHA256 + AES-256-GCM */
export async function exportEncryptedMappingJson(
  entries: MappingEntry[],
  profileName: string,
  taskId: string,
  passphrase: string,
  maskedText?: string
): Promise<void> {
  const forward: Record<string, string> = {};
  const reverse: Record<string, string> = {};
  for (const e of entries) {
    forward[e.original] = e.token;
    reverse[e.token] = e.original;
  }
  const payload = {
    schema: 'maskforge-mapping-v2',
    profileName,
    taskId,
    entries,
    forward,
    reverse,
    ...(maskedText !== undefined ? { maskedText } : {}),
  };
  const envelope = await encryptMappingBundle(payload, passphrase, {
    profileName,
    taskId,
    entryCount: entries.length,
  });
  downloadTextFile(
    `脱敏加密映射_${taskId}_${stamp()}.maskenc.json`,
    JSON.stringify(envelope, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportAuditCsv(logs: AuditEntry[]): void {
  const header = ['时间', '任务ID', '操作类型', '脱敏模式', '摘要', '替换总数', '独立词条', 'HMAC指纹'];
  const rows = logs.map((l) =>
    [l.timestamp, l.taskId || '', l.action, l.profileName, l.summary, l.totalEntities, l.uniqueEntities, l.payloadHash]
      .map(csvCell)
      .join(',')
  );
  const csv = '\uFEFF' + [header.map(csvCell).join(','), ...rows].join('\r\n');
  downloadTextFile(`脱敏审计日志_${stamp()}.csv`, csv, 'text/csv;charset=utf-8');
}

export function exportRulesJson(rules: MaskRule[]): void {
  const payload = {
    schema: 'maskforge-rules-v1',
    exportedAt: new Date().toISOString(),
    rules,
  };
  downloadTextFile(`自定义脱敏规则_${stamp()}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

function stamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}
