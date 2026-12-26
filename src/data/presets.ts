import { EntityCategory, MaskProfile, MaskRule } from '../types/masking';

export const CATEGORY_META: Record<
  EntityCategory,
  {
    label: string;
    short: string;
    /** Inline highlight classes for light/dark text spans */
    highlightClass: string;
    /** Active highlight when hovered/selected */
    activeClass: string;
    /** Subtle text accent for table labels & indicators */
    textClass: string;
    /** Soft square swatch color */
    swatchClass: string;
  }
> = {
  person: {
    label: '人员姓名',
    short: '人员',
    highlightClass:
      'bg-indigo-50 text-indigo-800 border-b border-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-400/60',
    activeClass:
      'bg-indigo-200/80 text-indigo-950 ring-1 ring-indigo-500 dark:bg-indigo-500/40 dark:text-white dark:ring-indigo-300',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    swatchClass: 'bg-indigo-500',
  },
  contact: {
    label: '联系方式',
    short: '通讯',
    highlightClass:
      'bg-sky-50 text-sky-800 border-b border-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/60',
    activeClass:
      'bg-sky-200/80 text-sky-950 ring-1 ring-sky-500 dark:bg-sky-500/40 dark:text-white dark:ring-sky-300',
    textClass: 'text-sky-700 dark:text-sky-300',
    swatchClass: 'bg-sky-500',
  },
  credential: {
    label: '证件号码',
    short: '证件',
    highlightClass:
      'bg-rose-50 text-rose-800 border-b border-rose-300 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-400/60',
    activeClass:
      'bg-rose-200/80 text-rose-950 ring-1 ring-rose-500 dark:bg-rose-500/40 dark:text-white dark:ring-rose-300',
    textClass: 'text-rose-700 dark:text-rose-300',
    swatchClass: 'bg-rose-500',
  },
  organization: {
    label: '机构单位',
    short: '机构',
    highlightClass:
      'bg-emerald-50 text-emerald-800 border-b border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/60',
    activeClass:
      'bg-emerald-200/80 text-emerald-950 ring-1 ring-emerald-500 dark:bg-emerald-500/40 dark:text-white dark:ring-emerald-300',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    swatchClass: 'bg-emerald-500',
  },
  location: {
    label: '地址位置',
    short: '地址',
    highlightClass:
      'bg-teal-50 text-teal-800 border-b border-teal-300 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/60',
    activeClass:
      'bg-teal-200/80 text-teal-950 ring-1 ring-teal-500 dark:bg-teal-500/40 dark:text-white dark:ring-teal-300',
    textClass: 'text-teal-700 dark:text-teal-300',
    swatchClass: 'bg-teal-500',
  },
  network: {
    label: '网络标识',
    short: '网络',
    highlightClass:
      'bg-cyan-50 text-cyan-800 border-b border-cyan-300 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/60',
    activeClass:
      'bg-cyan-200/80 text-cyan-950 ring-1 ring-cyan-500 dark:bg-cyan-500/40 dark:text-white dark:ring-cyan-300',
    textClass: 'text-cyan-700 dark:text-cyan-300',
    swatchClass: 'bg-cyan-500',
  },
  secret: {
    label: '密钥凭证',
    short: '密钥',
    highlightClass:
      'bg-violet-50 text-violet-800 border-b border-violet-300 dark:bg-violet-500/20 dark:text-violet-200 dark:border-violet-400/60',
    activeClass:
      'bg-violet-200/80 text-violet-950 ring-1 ring-violet-500 dark:bg-violet-500/40 dark:text-white dark:ring-violet-300',
    textClass: 'text-violet-700 dark:text-violet-300',
    swatchClass: 'bg-violet-500',
  },
  financial: {
    label: '金融金额',
    short: '金融',
    highlightClass:
      'bg-amber-50 text-amber-800 border-b border-amber-300 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/60',
    activeClass:
      'bg-amber-200/80 text-amber-950 ring-1 ring-amber-500 dark:bg-amber-500/40 dark:text-white dark:ring-amber-300',
    textClass: 'text-amber-700 dark:text-amber-300',
    swatchClass: 'bg-amber-500',
  },
  date: {
    label: '日期时间',
    short: '日期',
    highlightClass:
      'bg-slate-100 text-slate-800 border-b border-slate-300 dark:bg-slate-500/25 dark:text-slate-200 dark:border-slate-400/50',
    activeClass:
      'bg-slate-300/80 text-slate-950 ring-1 ring-slate-500 dark:bg-slate-500/45 dark:text-white dark:ring-slate-300',
    textClass: 'text-slate-700 dark:text-slate-300',
    swatchClass: 'bg-slate-500',
  },
  medical: {
    label: '医疗标识',
    short: '医疗',
    highlightClass:
      'bg-fuchsia-50 text-fuchsia-800 border-b border-fuchsia-300 dark:bg-fuchsia-500/20 dark:text-fuchsia-200 dark:border-fuchsia-400/60',
    activeClass:
      'bg-fuchsia-200/80 text-fuchsia-950 ring-1 ring-fuchsia-500 dark:bg-fuchsia-500/40 dark:text-white dark:ring-fuchsia-300',
    textClass: 'text-fuchsia-700 dark:text-fuchsia-300',
    swatchClass: 'bg-fuchsia-500',
  },
  custom: {
    label: '自定义项',
    short: '自定义',
    highlightClass:
      'bg-orange-50 text-orange-800 border-b border-orange-300 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400/60',
    activeClass:
      'bg-orange-200/80 text-orange-950 ring-1 ring-orange-500 dark:bg-orange-500/40 dark:text-white dark:ring-orange-300',
    textClass: 'text-orange-700 dark:text-orange-300',
    swatchClass: 'bg-orange-500',
  },
};

export const BUILT_IN_RULES: MaskRule[] = [
  // ---- Secrets & Credentials (Highest Priority) ----
  {
    id: 'private_key_block',
    name: '私钥文本块',
    description: '识别 PEM 格式的 RSA/EC/OPENSSH 私钥整段内容',
    category: 'secret',
    labelCn: '私钥',
    labelEn: 'PRIVATE_KEY',
    pattern: '-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\\s\\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----',
    flags: 'g',
    captureGroup: 0,
    priority: 100,
    enabled: true,
    sample: '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQ...\n-----END PRIVATE KEY-----',
  },
  {
    id: 'jwt_token',
    name: 'JWT 令牌',
    description: '匹配三段式 Base64URL JSON Web Token',
    category: 'secret',
    labelCn: '令牌',
    labelEn: 'JWT',
    pattern: '\\beyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\b',
    flags: 'g',
    captureGroup: 0,
    priority: 98,
    enabled: true,
    sample: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
  },
  {
    id: 'db_dsn_secret',
    name: '数据库连接串密码',
    description: '仅替换连接串中的用户名:密码凭据段（支持密码含 @ 符号），保留协议和主机',
    category: 'secret',
    labelCn: '连接凭据',
    labelEn: 'DB_AUTH',
    pattern: '(?:postgres(?:ql)?|mysql|redis|mongodb(?:\\+srv)?|sqlserver):\\/\\/([^\\s/]+)@(?=[A-Za-z0-9._-]+(?::\\d+)?(?:[/?#\\s]|$))',
    flags: 'gi',
    captureGroup: 1,
    priority: 97,
    enabled: true,
    sample: 'postgres://admin_user:P@ssw0rd_9921@10.0.12.8:5432/prod_db',
  },
  {
    id: 'cloud_ak_sk',
    name: '云厂商 API Key / AK',
    description: '匹配 OpenAI、GitHub、AWS、阿里云、腾讯云常见密钥前缀',
    category: 'secret',
    labelCn: '密钥',
    labelEn: 'API_KEY',
    pattern: '\\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|LTAI[A-Za-z0-9]{12,24}|AKID[A-Za-z0-9]{16,36})\\b',
    flags: 'g',
    captureGroup: 0,
    priority: 96,
    enabled: true,
    sample: 'sk-proj-9A8b7C6d5E4f3G2h1I0jKLMN',
  },
  {
    id: 'kv_password',
    name: '键值型密码/Secret 字段',
    description: '匹配 password/secret/token/口令 后紧跟的值，仅遮蔽捕获组1',
    category: 'secret',
    labelCn: '口令',
    labelEn: 'SECRET',
    pattern: '(?:password|passwd|pwd|secret|access_token|api_key|apiKey|client_secret|bearer|密码|口令|密钥)[\\s]*[:=：]+[\\s]*["\']?([^\\s"\',;，；。}]+)',
    flags: 'gi',
    captureGroup: 1,
    priority: 94,
    enabled: true,
    sample: 'password: "MyProdPassword#2026"',
  },
  {
    id: 'bearer_header',
    name: 'Bearer 授权头令牌',
    description: '保留 Bearer 前缀，仅替换令牌主体',
    category: 'secret',
    labelCn: '授权令牌',
    labelEn: 'BEARER',
    pattern: 'Bearer\\s+([A-Za-z0-9._~+/-]{16,}=*)',
    flags: 'gi',
    captureGroup: 1,
    priority: 95,
    enabled: true,
    sample: 'Authorization: Bearer xoxb-1234567890abcdef1234',
  },

  // ---- Identity & Financial Numbers ----
  {
    id: 'cn_id_card',
    name: '中国居民身份证号',
    description: '识别 18 位标准身份证号（含末位 X）',
    category: 'credential',
    labelCn: '身份证',
    labelEn: 'ID_CARD',
    pattern: '(?<![0-9A-Za-z])[1-9]\\d{5}(?:18|19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[0-9Xx](?![0-9A-Za-z])',
    flags: 'g',
    captureGroup: 0,
    priority: 92,
    enabled: true,
    sample: '31010419900315241X',
  },
  {
    id: 'cn_uscc',
    name: '统一社会信用代码',
    description: '匹配企业 18 位统一社会信用代码/税号',
    category: 'credential',
    labelCn: '信用代码',
    labelEn: 'USCC',
    pattern: '(?<![0-9A-Za-z])[0-9A-HJ-NPQRTUWXY]{2}\\d{6}[0-9A-HJ-NPQRTUWXY]{10}(?![0-9A-Za-z])',
    flags: 'g',
    captureGroup: 0,
    priority: 90,
    enabled: true,
    sample: '91310000MA1FL8AB2X',
  },
  {
    id: 'cn_passport',
    name: '护照与港澳通行证',
    description: '匹配常见因私护照、港澳/台湾通行证编号',
    category: 'credential',
    labelCn: '证件号',
    labelEn: 'PASSPORT',
    pattern: '(?:护照|通行证|证件号|Passport)[\\s]*[:：号]*[\\s]*([EGCHTWMS]\\d{7,8}|[A-Z]{2}\\d{7})',
    flags: 'gi',
    captureGroup: 1,
    priority: 89,
    enabled: true,
    sample: '护照号：E48291034',
  },
  {
    id: 'bank_card',
    name: '银行卡 / 对公账号',
    description: '识别 15 至 19 位连续或 4 位分组的银行账号（兼容 19 位卡号）',
    category: 'financial',
    labelCn: '银行账号',
    labelEn: 'BANK_ACCT',
    pattern: '(?<!\\d)(?:\\d{4}[\\s-]){3,4}\\d{1,4}(?!\\d)|(?<!\\d)[3-6]\\d{14,18}(?!\\d)|(?:账号|卡号|对公账户|收款账户)[\\s]*[:：]*[\\s]*(\\d{12,22})',
    flags: 'g',
    captureGroup: 0,
    priority: 88,
    enabled: true,
    sample: '6222 0210 0112 3456 789',
  },
  {
    id: 'contract_no',
    name: '合同与单据编号',
    description: '匹配合同编号、项目编号（如 HT-2026-0891）',
    category: 'financial',
    labelCn: '合同号',
    labelEn: 'CONTRACT_ID',
    pattern: '(?:合同编号|合同号|协议编号|项目编号|单号)[\\s]*[:：]*[\\s]*([A-Za-z0-9][A-Za-z0-9_-]{5,24})',
    flags: 'gi',
    captureGroup: 1,
    priority: 84,
    enabled: true,
    sample: '合同编号：HT-2026-SH-0891',
  },
  {
    id: 'money_amount',
    name: '金额数值',
    description: '匹配人民币/美元等货币金额（支持千分位及万/亿元单位，保留字段前缀）',
    category: 'financial',
    labelCn: '金额',
    labelEn: 'AMOUNT',
    pattern: '(?:¥|￥|\\$|RMB|CNY|USD)\\s?\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?(?:\\s?(?:万|亿|千)?元?)?|(?<![A-Za-z0-9.])\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?\\s?(?:万元|亿元|元|美金|美元)|(?<!\\d)\\d+(?:\\.\\d+)?(?:万元|亿元|美金|美元)',
    flags: 'gi',
    captureGroup: 0,
    priority: 72,
    enabled: true,
    sample: '¥1,280,500.00',
  },

  // ---- Medical Identifiers ----
  {
    id: 'medical_record_no',
    name: '病历号 / 住院号 / 医保卡',
    description: '匹配医疗场景的住院号、门诊号、病案号、医保卡号',
    category: 'medical',
    labelCn: '病历号',
    labelEn: 'MRN',
    pattern: '(?:住院号|病历号|病案号|门诊号|就诊卡号|医保卡号|床号)[\\s]*[:：]*[\\s]*([A-Za-z0-9-]{3,20})',
    flags: 'gi',
    captureGroup: 1,
    priority: 91,
    enabled: true,
    sample: '住院号：ZY2026089142',
  },
  {
    id: 'medical_hospital',
    name: '医院与科室名称',
    description: '识别常见医院机构及临床科室表述',
    category: 'medical',
    labelCn: '医疗机构',
    labelEn: 'HOSPITAL',
    pattern: '[\\u4e00-\\u9fa5]{2,14}(?:人民医院|中心医院|第一医院|第二医院|第三医院|附属医院|中医院|专科医院|医院|卫生院|诊所)',
    flags: 'g',
    captureGroup: 0,
    priority: 76,
    enabled: true,
    sample: '上海市第六人民医院',
  },

  // ---- Contact & Network ----
  {
    id: 'cn_mobile',
    name: '中国大陆手机号',
    description: '识别 +86 可选前缀的 11 位手机号码（支持空格/横杠分隔）',
    category: 'contact',
    labelCn: '手机',
    labelEn: 'PHONE',
    pattern: '(?<!\\d)(?:\\+?86[-\\s]?)?1[3-9]\\d[-\\s]?\\d{4}[-\\s]?\\d{4}(?!\\d)',
    flags: 'g',
    captureGroup: 0,
    priority: 86,
    enabled: true,
    sample: '138-1234-5678',
  },
  {
    id: 'cn_landline',
    name: '固定电话 / 座机',
    description: '匹配带区号的座机号码（如 021-64829100）',
    category: 'contact',
    labelCn: '座机',
    labelEn: 'TEL',
    pattern: '(?<!\\d)0\\d{2,3}[-\\s]\\d{7,8}(?:[-转]\\d{1,5})?(?!\\d)',
    flags: 'g',
    captureGroup: 0,
    priority: 82,
    enabled: true,
    sample: '021-64829100',
  },
  {
    id: 'email_addr',
    name: '电子邮箱',
    description: '识别标准 RFC 常见电子邮箱地址',
    category: 'contact',
    labelCn: '邮箱',
    labelEn: 'EMAIL',
    pattern: '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b',
    flags: 'g',
    captureGroup: 0,
    priority: 87,
    enabled: true,
    sample: 'zhang.wei@company-group.cn',
  },
  {
    id: 'social_account',
    name: '微信号 / QQ 号',
    description: '识别明确标注的微信号、QQ号字段值',
    category: 'contact',
    labelCn: '社交账号',
    labelEn: 'SOCIAL_ID',
    pattern: '(?:微信(?:号)?|WeChat|QQ(?:号)?)[\\s]*[:：为]*[\\s]*([A-Za-z0-9_-]{5,22})',
    flags: 'gi',
    captureGroup: 1,
    priority: 80,
    enabled: true,
    sample: '微信号：wxid_k92jd81m2',
  },
  {
    id: 'order_tracking',
    name: '订单号 / 快递单号',
    description: '识别客服场景常见的订单编号、运单号、工单号',
    category: 'credential',
    labelCn: '订单号',
    labelEn: 'ORDER_ID',
    pattern: '(?:订单号|订单编号|运单号|快递单号|工单号|物流单号|流水号)[\\s]*[:：]*[\\s]*([A-Za-z0-9_-]{8,28})',
    flags: 'gi',
    captureGroup: 1,
    priority: 83,
    enabled: true,
    sample: '快递单号：SF1492837465012',
  },
  {
    id: 'cn_plate',
    name: '机动车车牌号',
    description: '识别中国大陆普通蓝牌及新能源绿牌车牌',
    category: 'credential',
    labelCn: '车牌',
    labelEn: 'PLATE',
    pattern: '[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-HJ-NP-Z][·\\s-]?[A-HJ-NP-Z0-9]{4,5}[A-HJ-NP-Z0-9挂学警港澳]',
    flags: 'g',
    captureGroup: 0,
    priority: 85,
    enabled: true,
    sample: '沪AD12345',
  },
  {
    id: 'ipv4_addr',
    name: 'IPv4 地址',
    description: '匹配内网与公网 IPv4 地址（含可选端口）',
    category: 'network',
    labelCn: 'IP地址',
    labelEn: 'IPV4',
    pattern: '(?<!\\d)(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)(?::\\d{1,5})?(?!\\d)',
    flags: 'g',
    captureGroup: 0,
    priority: 79,
    enabled: true,
    sample: '10.24.108.45:8080',
  },
  {
    id: 'internal_hostname',
    name: '内网主机与域名',
    description: '匹配 .internal/.local/.corp/.lan 等内网主机名',
    category: 'network',
    labelCn: '主机名',
    labelEn: 'HOST',
    pattern: '\\b[a-zA-Z0-9-]+(?:\\.[a-zA-Z0-9-]+)*\\.(?:internal|local|corp|lan|intranet|priv)(?![A-Za-z0-9-])',
    flags: 'gi',
    captureGroup: 0,
    priority: 78,
    enabled: true,
    sample: 'db-master-01.prod.internal',
  },
  {
    id: 'url_link',
    name: 'URL 链接',
    description: '匹配 HTTP/HTTPS 网址（避免破坏敏感参数，可按需开启）',
    category: 'network',
    labelCn: '链接',
    labelEn: 'URL',
    pattern: 'https?:\\/\\/[A-Za-z0-9.-]+(?::\\d{1,5})?(?:\\/[^\\s"\'<>，。；（）]*)?',
    flags: 'g',
    captureGroup: 0,
    priority: 83,
    enabled: false,
    sample: 'https://oa.internal-corp.com/approval/99281',
  },
  {
    id: 'uuid_val',
    name: 'UUID 唯一标识',
    description: '匹配标准 8-4-4-4-12 UUID',
    category: 'network',
    labelCn: 'UUID',
    labelEn: 'UUID',
    pattern: '\\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\b',
    flags: 'g',
    captureGroup: 0,
    priority: 77,
    enabled: false,
    sample: '550e8400-e29b-41d4-a716-446655440000',
  },

  // ---- Names, Orgs, Addresses, Dates ----
  {
    id: 'labeled_person',
    name: '角色标注姓名（精准）',
    description: '识别 姓名/联系人/患者/医生/收款人/甲方/负责人 等前缀后的中文姓名',
    category: 'person',
    labelCn: '人员',
    labelEn: 'PERSON',
    pattern: '(?:姓名|甲方联系人|乙方联系人|家属联系人|联系人|财务收款人|收款人|付款人|开户人|持卡人|患者|病人|家属|主治医生|主治医师|医生|医师|代理律师|律师|法定代表人|法人|签署人|客户|负责人|经办人|申请人|员工|用户|司机|收件人|寄件人|投诉人|当事人|原告|被告|顾问|对接人|审批人|复核人)[\\s]*[:：为叫是]*[\\s]*([\\u4e00-\\u9fa5]{2,4})(?=[\\s，。；、,.;）)】（(\\n]|$|先生|女士|同志|老师)',
    flags: 'g',
    captureGroup: 1,
    priority: 93,
    enabled: true,
    sample: '联系人：林致远，主治医生：陈晓梅',
  },
  {
    id: 'cn_title_person',
    name: '称谓姓名（先生/女士/总）',
    description: '识别紧跟 先生/女士/经理/总监/律师/教授 等称谓的姓名（内置常见职业前缀过滤）',
    category: 'person',
    labelCn: '人员',
    labelEn: 'PERSON',
    pattern: '(?<![\\u4e00-\\u9fa5]|^)([\\u4e00-\\u9fa5]{2,3})(?=先生|女士|小姐|经理|总监|主任|教授|医生|律师|工程师|总经理|董事长)',
    flags: 'g',
    captureGroup: 1,
    priority: 74,
    enabled: true,
    sample: '周明远总监与赵晴女士',
  },
  {
    id: 'cn_company',
    name: '企业 / 公司全称',
    description: '识别包含 有限公司/集团/股份/事务所/银行 等后缀的机构名称',
    category: 'organization',
    labelCn: '机构',
    labelEn: 'ORG',
    pattern: '(?:甲方|乙方|丙方|公司|单位|客户名称|供应商|签约方)?[:：]?\\s?([\\u4e00-\\u9fa5A-Za-z0-9()（）]{2,22}(?:股份有限公司|有限责任公司|集团有限公司|有限公司|合伙企业|律师事务所|会计师事务所|科技公司|网络科技|信息科技|投资基金|分行|支行))',
    flags: 'g',
    captureGroup: 1,
    priority: 81,
    enabled: true,
    sample: '上海华辰智能科技有限公司',
  },
  {
    id: 'cn_address',
    name: '详细物理地址',
    description: '识别省市区+街道/路/小区/大厦/号/室的完整中文地址',
    category: 'location',
    labelCn: '地址',
    labelEn: 'ADDRESS',
    pattern: '(?:[\\u4e00-\\u9fa5]{2,6}(?:省|自治区|特别行政区))?(?:[\\u4e00-\\u9fa5]{2,6}(?:市|自治州|地区))(?:[\\u4e00-\\u9fa5]{1,6}(?:区|县|旗|市))?[\\u4e00-\\u9fa5A-Za-z0-9]{2,30}(?:路|街|大道|巷|弄|号|栋|单元|室|层|楼|广场|大厦|中心|园区|小区)[\\u4e00-\\u9fa5A-Za-z0-9-]{0,18}',
    flags: 'g',
    captureGroup: 0,
    priority: 73,
    enabled: true,
    sample: '上海市浦东新区张江高科园区碧波路690号4号楼502室',
  },
  {
    id: 'cn_date',
    name: '日期与出生年月',
    description: '匹配 2026年05月12日 或 2026-05-12 格式日期',
    category: 'date',
    labelCn: '日期',
    labelEn: 'DATE',
    pattern: '(?<!\\d)(?:19|20)\\d{2}(?:年(?:0?[1-9]|1[0-2])月(?:0?[1-9]|[12]\\d|3[01])日|[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\\d|3[01]))(?!\\d)',
    flags: 'g',
    captureGroup: 0,
    priority: 65,
    enabled: false,
    sample: '1990年03月15日',
  },
];

export const BUILT_IN_PROFILES: MaskProfile[] = [
  {
    id: 'general',
    name: '通用全面模式',
    shortName: '通用全面',
    description: '默认推荐。覆盖姓名、证件、通讯、企业机构、地址、银行账号、金额、网络及常见密钥字段，适合日常办公文档与通用大模型问答。',
    audience: '通用办公 · 企业协作 · 综合审计',
    isBuiltIn: true,
    enabledRuleIds: [
      'private_key_block',
      'jwt_token',
      'db_dsn_secret',
      'cloud_ak_sk',
      'kv_password',
      'bearer_header',
      'cn_id_card',
      'cn_uscc',
      'cn_passport',
      'bank_card',
      'contract_no',
      'money_amount',
      'cn_mobile',
      'cn_landline',
      'email_addr',
      'social_account',
      'order_tracking',
      'cn_plate',
      'ipv4_addr',
      'internal_hostname',
      'labeled_person',
      'cn_title_person',
      'cn_company',
      'cn_address',
      'cn_date',
    ],
    sampleText: `关于「星海协同项目」采购补充说明：

甲方：上海华辰智能科技有限公司（统一社会信用代码：91310000MA1FL8AB2X）
甲方联系人：周明远，手机：138-1234-5678，邮箱：zhou.my@huachen-tech.cn
合同编号：HT-2026-SH-0891，总金额：¥1,280,500.00，签署日期：2026年08月15日。

乙方财务收款人：林致远（身份证号：31010419900315241X），银行账号：6222 0210 0112 3456 789。
设备交付地址：上海市浦东新区张江高科园区碧波路690号4号楼502室，联系座机：021-64829100。
测试环境内网地址：10.24.108.45:8080，对接密钥：sk-proj-9A8b7C6d5E4f3G2h1I0jKLMN，请周明远总监和林致远在周五前确认，并将回执抄送 zhou.my@huachen-tech.cn。

备注：如需安排现场调试，请允许车牌 沪AD12345 进园。`,
  },
  {
    id: 'medical',
    name: '医疗健康模式',
    shortName: '医疗健康',
    description: '针对电子病历、随访记录、影像报告与临床研究脱敏。重点保护患者与医生姓名、病历号/住院号、身份证、医院科室、住址与就诊日期。',
    audience: '医院临床 · 医药研发 · 保险核保',
    isBuiltIn: true,
    enabledRuleIds: [
      'cn_id_card',
      'medical_record_no',
      'medical_hospital',
      'cn_mobile',
      'cn_landline',
      'email_addr',
      'labeled_person',
      'cn_title_person',
      'cn_address',
      'cn_date',
      'social_account',
      'bank_card',
    ],
    sampleText: `出院随访摘要（供内部病例分析使用）：

患者：沈书瑶，女，36岁，身份证号：330106199005124821，住院号：ZY2026089142，医保卡号：YB8820193401。
就诊机构：上海市第六人民医院，主治医生：陈晓梅，联系电话：139-8765-4321，家属联系人：陆子轩（137-0011-2233）。
现住址：杭州市西湖区文三路259号昌地火炬大厦2号楼904室。

入院日期：2026年06月03日，出院日期：2026年06月11日。
目前沈书瑶女士术后恢复良好，请陈晓梅医生在下次复诊时核对化验单并邮件通知 shen.sy@example-mail.cn。`,
  },
  {
    id: 'legal_finance',
    name: '金融法务模式',
    shortName: '金融法务',
    description: '适用于合同审阅、尽职调查、诉讼文书与财务报表脱敏。重点覆盖甲乙方机构、信用代码、自然人证件、银行账号、合同编号与金额数值。',
    audience: '律所法务 · 财务审计 · 投研风控',
    isBuiltIn: true,
    enabledRuleIds: [
      'cn_id_card',
      'cn_uscc',
      'cn_passport',
      'bank_card',
      'contract_no',
      'money_amount',
      'cn_mobile',
      'cn_landline',
      'email_addr',
      'labeled_person',
      'cn_title_person',
      'cn_company',
      'cn_address',
      'cn_date',
    ],
    sampleText: `法律审查意见书摘要：

委托方（甲方）：北京锐思资本投资基金（统一社会信用代码：91110105MA01K9XY7T）
交易对手（乙方）：深圳市鼎科微电子股份有限公司，法定代表人：顾承安，身份证号：440304198207195118，护照号：E48291034。
涉案协议：合同编号：HT-2026-FIN-0319，约定首期并购款金额：¥48,500,000.00，违约赔偿金：500万元。
托管银行账号：6214 8302 9912 4481 023，交割日期：2026年11月30日。

请联系顾承安董事长或代理律师赵晴律师（邮箱：zhao.qing@ruisi-law.cn，手机：186-0102-3344）确认补充条款。注册地址：深圳市南山区科技园南区科苑路18号研发中心12层。`,
  },
  {
    id: 'devops',
    name: '研发运维模式',
    shortName: '研发运维',
    description: '针对报错日志、配置文件、SQL/接口抓包与代码片段脱敏。重点遮蔽 API Key、AK/SK、JWT、数据库连接串密码、私钥块、IP 与内网主机名。',
    audience: '后端研发 · SRE运维 · 安全响应',
    isBuiltIn: true,
    enabledRuleIds: [
      'private_key_block',
      'jwt_token',
      'db_dsn_secret',
      'cloud_ak_sk',
      'kv_password',
      'bearer_header',
      'ipv4_addr',
      'internal_hostname',
      'email_addr',
      'url_link',
      'uuid_val',
      'cn_mobile',
    ],
    sampleText: `[ERROR] 2026-12-24 14:32:09 Payment gateway handshake failed
host: db-master-01.prod.internal (10.24.108.45:5432)
dsn: postgres://billing_rw:P@ssw0rd_9921@10.24.108.45:5432/ledger_prod
trace_id: 550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbl8wMSJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
aliyun_ak: LTAI5t9Kx2mNpQrStUvWxYz
callback_url: https://webhook.internal-corp.com/pay/callback?token=abc98231
alert_owner: ops-lead@corp-cloud.cn
db_password: "Prod#Db$Secret2026"
-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7
-----END PRIVATE KEY-----`,
  },
  {
    id: 'customer_service',
    name: '客服政务模式',
    shortName: '客服政务',
    description: '适用于工单记录、市民热线、投诉反馈与物流售后文本。重点保护客户姓名、手机号、社交账号、订单/快递单号、车牌号与家庭地址。',
    audience: '客户服务 · 政务热线 · 电商运营',
    isBuiltIn: true,
    enabledRuleIds: [
      'cn_id_card',
      'cn_mobile',
      'cn_landline',
      'social_account',
      'email_addr',
      'order_tracking',
      'cn_plate',
      'bank_card',
      'labeled_person',
      'cn_title_person',
      'cn_address',
      'money_amount',
    ],
    sampleText: `投诉工单汇总：

客户：王思哲，手机号：150-2198-7766，微信号：wxid_wangsz992。
订单号：ORD2026120988412，快递单号：SF1492837465012，涉及退款金额：¥3,299.00。
收件地址：成都市高新区天府大道中段666号希顿国际广场B座1408室。
客户补充说明：物业车辆（川A·88G2K）配送时被拦在南门，且身份证号：510107199310081125 的实名核验未通过，请专员回电 150-2198-7766 并联系王思哲先生处理。`,
  },
];

export const DEFAULT_ALLOWLIST = [
  'example.com',
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
];
