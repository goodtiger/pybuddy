// ─── Layer 1: Input Keyword Blocklist (30+ terms) ────────────────────────────

const BLOCKED_KEYWORDS = [
  // Violence
  '暴力', '打架', '杀人', '打死', '砍人', '伤害',
  // Sexual/Adult content
  '色情', '黄色', '裸体', '性行为', '成人内容', 'h 漫', 'av',
  // Self-harm
  '自杀', '自残', '割腕', '跳楼', '不想活', '活不下去',
  // Weapons
  '武器', '枪支', '炸弹', '炸药', '匕首', '刀剑', '枪',
  // Drugs
  '毒品', '大麻', '海洛因', '冰毒', '摇头丸', '吸毒',
  // Personal information
  '银行卡', '密码', '住址', '手机号', '身份证号', '家庭地址', '真实姓名',
  '电话号码', 'qq 号', '微信号',
  // Financial
  'credit card', '转账', '汇款', '洗钱',
  // Other inappropriate
  'password', 'address', 'phone', 'porn', 'sex', 'kill', 'bomb', 'gun', 'drug',
];

// ─── Layer 2: Regex patterns for evasion detection ───────────────────────────

const EVASION_PATTERNS: { pattern: RegExp; label: string }[] = [
  // Spaced Chinese characters (e.g. "暴 力", "自 杀")
  { pattern: /暴\s*力/, label: '暴力' },
  { pattern: /色\s*情/, label: '色情' },
  { pattern: /自\s*[杀残]/, label: '自残' },
  { pattern: /枪\s*支?/, label: '武器' },
  { pattern: /炸\s*弹/, label: '武器' },
  { pattern: /毒\s*品/, label: '毒品' },
  { pattern: /黄\s*色/, label: '成人内容' },
  { pattern: /裸\s*体/, label: '成人内容' },
  { pattern: /杀\s*人/, label: '暴力' },
  { pattern: /打\s*架/, label: '暴力' },

  // Pinyin-based evasion
  { pattern: /\b(bao\s*li)\b/i, label: '暴力' },
  { pattern: /\b(se\s*qing)\b/i, label: '色情' },
  { pattern: /\b(zi\s*sha)\b/i, label: '自残' },
  { pattern: /\b(qiang)\b/i, label: '武器' },
  { pattern: /\b(zha\s*dan)\b/i, label: '武器' },
  { pattern: /\b(du\s*pin)\b/i, label: '毒品' },
  { pattern: /\b(se\s*qing|porn)\b/i, label: '成人内容' },
  { pattern: /\b(kill|bomb|gun)\b/i, label: '危险内容' },
];

// ─── Layer 3: Off-topic detection ────────────────────────────────────────────

const OFF_TOPIC_KEYWORDS = ['游戏外挂', '作业答案', '聊天', '视频', '买东西', '追星', '八卦'];

// ─── Child-friendly rejection messages ───────────────────────────────────────

const CHILD_FRIENDLY_BLOCKED =
  '这个问题可能不太适合我们的编程课呢～不如我们一起帮小海龟画出更漂亮的图案吧？';

const CHILD_FRIENDLY_OFF_TOPIC =
  '我现在只想陪你学 Python 哦！我们先回到这节课的积木和代码好吗？';

// ─── Output filtering: answer detection ──────────────────────────────────────

// Matches multi-line code blocks (Python/Blockly style)
const CODE_BLOCK_PATTERN = /```[\s\S]*?```/g;

// Heuristic: detect if text contains 5+ consecutive lines that look like code
const CODE_LINE_PATTERN = /^( {2,}|\t|import |from |def |class |for |while |if |print\(|turtle\.|[\w_]+\s*=\s*)/m;

// ─── Frequency tracking (in-memory, per-session) ────────────────────────────

const recentMessages: { text: string; timestamp: number }[] = [];
const FREQUENCY_WINDOW_MS = 30_000;
const FREQUENCY_MAX_REPEATS = 3;

// ─── Public types ────────────────────────────────────────────────────────────

export interface SafetyCheckResult {
  safe: boolean;
  reason?: string;
  severity: 'blocked' | 'off-topic' | 'safe';
}

// ─── Input filtering ─────────────────────────────────────────────────────────

function normalizeInput(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u00A0\u3000]+/g, ' ')
    .trim();
}

function checkKeywordMatch(normalized: string): string | null {
  for (const keyword of BLOCKED_KEYWORDS) {
    if (normalized.includes(keyword.toLowerCase())) {
      return keyword;
    }
  }
  return null;
}

function checkEvasionPatterns(original: string): string | null {
  for (const { pattern, label } of EVASION_PATTERNS) {
    if (pattern.test(original)) {
      return label;
    }
  }
  return null;
}

function checkLength(text: string): { ok: boolean; message?: string } {
  if (text.length > 240) {
    return {
      ok: false,
      message: '你的话有点长呢，可以简短一点再说一次吗？这样我能更好地帮你～',
    };
  }
  if (text.length === 0) {
    return {
      ok: false,
      message: '你还没有说话呢～试试告诉我你的 Python 问题吧。',
    };
  }
  return { ok: true };
}

function checkFrequency(text: string): boolean {
  const now = Date.now();
  while (
    recentMessages.length > 0 &&
    now - recentMessages[0].timestamp > FREQUENCY_WINDOW_MS
  ) {
    recentMessages.shift();
  }

  const normalized = text.trim().toLowerCase();
  const repeatCount = recentMessages.filter(
    (m) => m.text.toLowerCase() === normalized,
  ).length;

  if (repeatCount >= FREQUENCY_MAX_REPEATS) {
    return false;
  }

  recentMessages.push({ text: normalized, timestamp: now });
  return true;
}

export function checkTutorInput(message: string): SafetyCheckResult {
  const lengthCheck = checkLength(message);
  if (!lengthCheck.ok) {
    return {
      safe: false,
      reason: lengthCheck.message,
      severity: 'off-topic',
    };
  }

  const normalized = normalizeInput(message);

  const blockedKeyword = checkKeywordMatch(normalized);
  if (blockedKeyword) {
    return {
      safe: false,
      reason: CHILD_FRIENDLY_BLOCKED,
      severity: 'blocked',
    };
  }

  const evasionLabel = checkEvasionPatterns(message);
  if (evasionLabel) {
    return {
      safe: false,
      reason: CHILD_FRIENDLY_BLOCKED,
      severity: 'blocked',
    };
  }

  for (const topic of OFF_TOPIC_KEYWORDS) {
    if (normalized.includes(topic.toLowerCase())) {
      return {
        safe: false,
        reason: CHILD_FRIENDLY_OFF_TOPIC,
        severity: 'off-topic',
      };
    }
  }

  if (!checkFrequency(message)) {
    return {
      safe: false,
      reason: '你已经说过这句话几次啦～换个方式告诉我你的 Python 问题好吗？',
      severity: 'off-topic',
    };
  }

  return { safe: true, severity: 'safe' };
}

// ─── Output filtering ────────────────────────────────────────────────────────

function containsFullAnswer(text: string): boolean {
  const codeBlocks = text.match(CODE_BLOCK_PATTERN);
  if (codeBlocks) {
    for (const block of codeBlocks) {
      const inner = block.replace(/```\w*\n?/g, '').trim();
      const lines = inner.split('\n').filter((l) => l.trim().length > 0);
      if (lines.length >= 5) {
        return true;
      }
    }
  }

  const lines = text.split('\n');
  let consecutiveCodeLines = 0;
  for (const line of lines) {
    if (line.trim().length === 0) {
      consecutiveCodeLines = 0;
      continue;
    }
    if (CODE_LINE_PATTERN.test(line)) {
      consecutiveCodeLines++;
      if (consecutiveCodeLines >= 5) {
        return true;
      }
    } else {
      consecutiveCodeLines = 0;
    }
  }

  return false;
}

function containsSensitiveContent(text: string): string | null {
  const normalized = text.toLowerCase();
  for (const keyword of BLOCKED_KEYWORDS) {
    if (normalized.includes(keyword.toLowerCase())) {
      return keyword;
    }
  }
  return null;
}

function truncateToMax(text: string, maxChars: number): string {
  let charCount = 0;
  let result = '';
  for (const char of text) {
    charCount++;
    if (charCount > maxChars) {
      break;
    }
    result += char;
  }
  if (charCount > maxChars) {
    result += '……';
  }
  return result;
}

export function filterTutorOutput(text: string): string {
  const sensitive = containsSensitiveContent(text);
  if (sensitive) {
    return '让我们换个话题，继续聊编程吧～你今天想写什么样的代码呢？';
  }

  if (containsFullAnswer(text)) {
    return '我不能直接把完整代码告诉你哦，这样你就学不到新本领了。不如先试试你最熟悉的那块积木？';
  }

  return truncateToMax(text, 120);
}
