import React from 'react';
import { X } from 'lucide-react';

interface HelpGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  const steps = [
    {
      num: '01',
      title: '双层识别：正则 + 词库 / 小模型 NER',
      desc: '格式稳定的敏感数据交由内置或自定义正则高精匹配；语境强依赖的人名、项目代号、机构简称通过敏感词库或「小模型实体导入」补充，按优先级去重。',
    },
    {
      num: '02',
      title: '分级脱敏与泛化（占位符优先）',
      desc: '默认使用 [人员_01]、[机构_01] 等固定代词便于人工一眼审校；也可按类别切换区间泛化（如金额、日期）、部分掩码、HMAC 密钥摘要、直接删除或可选「拟真别名」。',
    },
    {
      num: '03',
      title: '二次防漏自检 + 任务作用域隔离',
      desc: '脱敏后自动扫描残留明文、高危特征、占位符冲突与组合重识别风险。每个任务拥有独立编号空间与随机 HMAC 密钥，避免跨任务关联泄露。',
    },
    {
      num: '04',
      title: 'AES-256-GCM 加密备份与本地还原',
      desc: '映射表默认仅存于内存；需持久化时可用口令加密导出为 .maskenc.json。外部大模型回复可粘贴至「映射与还原」中无损还原并自动标出异常占位符。',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#121826]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              架构与使用指南
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              坚持「本地优先、人工决策、先审后发、可逆还原」的安全工作流。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {steps.map((s) => (
            <div
              key={s.num}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <div className="font-mono text-xs font-semibold text-[#1E40AF] dark:text-blue-400 tabular-nums">
                {s.num}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {s.title}
              </div>
              <p className="mt-1.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
                {s.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3.5 text-xs leading-5 text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-white">定位说明：</span>
          本工具坚持由人工审校后再外发，不做全自动透明代理。如果你需要针对 API 流量的零改动自动拦截代理，推荐参考开源项目{' '}
          <span className="font-mono text-[#1E40AF] dark:text-blue-400">dataiku/kiji-proxy</span>。
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#1E40AF] text-xs font-medium text-white hover:bg-[#1E3A8A] dark:bg-blue-500 dark:hover:bg-blue-400 cursor-pointer"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
};
