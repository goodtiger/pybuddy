import { checkTutorInput } from '@/lib/ai-tutor/safety-filter';
import type { Lesson } from '@/types/lesson';

const SOCRATIC_DEFAULT_REPLY =
  '你觉得先拖哪一块积木能让程序动起来？先试一步，再看看结果有什么变化。';

const ERROR_REPLIES: readonly { readonly match: (err: string) => boolean; readonly reply: string }[] = [
  {
    match: (err) => err.includes('SyntaxError'),
    reply: '错误提示指向哪一行？请只检查那一行，是不是少了冒号、引号或括号？',
  },
  {
    match: (err) => err.includes('NameError'),
    reply: 'Python 说不认识哪个名字？你能先找到给这个变量取名字的那块积木吗？',
  },
  {
    match: (err) => err.includes('TypeError'),
    reply: '出错的两边分别是什么类型？你能先比一比它们是不是同一种东西吗？',
  },
  {
    match: (err) => err.includes('IndentationError'),
    reply: '哪几行应该排成一队？你能看看它们前面的空格是不是一样多吗？',
  },
  {
    match: (err) => err.includes('ValueError'),
    reply: '这个值应该是什么范围？你能先换成一个更简单的小数字试试看吗？',
  },
  {
    match: (err) => err.includes('IndexError'),
    reply: '列表里一共有几个东西？你要拿的位置会不会超过这个数量了？',
  },
  {
    match: (err) => err.includes('AttributeError'),
    reply: '这个方法应该给谁使用？你能确认这块积木是不是接在正确对象后面吗？',
  },
  {
    match: () => true,
    reply: '错误提示提到了哪一行？你能先只看那一行，找一个最可疑的地方吗？',
  },
];

const KNOWLEDGE_REPLIES: readonly {
  readonly match: (msg: string, lower: string) => boolean;
  readonly reply: string;
}[] = [
  {
    match: (_, lower) => lower.includes('print') || lower.includes('打印'),
    reply: '你想让 Python 说出哪句话？先找“打印”积木，把那句话放进去会怎样？',
  },
  {
    match: (_, lower) => lower.includes('input'),
    reply: '你希望程序先问孩子什么问题？先想一句提示语，再放进 input 里好吗？',
  },
  {
    match: (msg) => msg.includes('变量') || msg.includes('名字') || msg.includes('赋值'),
    reply: '这个变量盒子要叫什么名字？你能先用一块赋值积木给盒子贴标签吗？',
  },
  {
    match: (_, lower) => /[*+/\-]/.test(lower) && (lower.includes('算') || lower.includes('加减乘除') || lower.includes('数学')),
    reply: '你这一步想做加、减、乘还是除？先选一个运算积木，左右各放什么数字呢？',
  },
  {
    match: (_, lower) => lower.includes('for') || lower.includes('循环'),
    reply: '循环像小复印机，会把里面的动作重复很多次。想想这个动作要重复几次？先写一个最小的循环试试。',
  },
  {
    match: (_, lower) => lower.includes('if') || lower.includes('else') || lower.includes('判断') || lower.includes('条件'),
    reply: 'if 就像做选择题。如果满足条件就做一件事，否则做另一件。先想清楚你的条件是什么？',
  },
  {
    match: (_, lower) => lower.includes('forward') || lower.includes('前进'),
    reply: '你想让小海龟走远一点还是近一点？先只改 forward 里的步数看看？',
  },
  {
    match: (_, lower) => (lower.includes('left') || lower.includes('right') || lower.includes('转弯')) && lower.includes('turtle'),
    reply: '小海龟要向左还是向右？你能先只放一块转弯积木观察方向吗？',
  },
  {
    match: (_, lower) => lower.includes('color') && lower.includes('turtle'),
    reply: '你想让小海龟换成什么颜色？先找颜色积木，只改一个颜色试试？',
  },
  {
    match: (msg) => msg.includes('列表') || msg.includes('list') || (msg.includes('[') && msg.includes(']')),
    reply: '你的清单里准备放几个东西？先想第一个元素，再把它放进列表积木里好吗？',
  },
  {
    match: (_, lower) => lower.includes('append') || lower.includes('添加') || lower.includes('加进去'),
    reply: '你要把哪个新东西加进清单？先找到 append 积木，再想它要接在哪个列表后面。',
  },
  {
    match: (msg) => msg.includes('函数') || msg.includes('def') || msg.includes('定义'),
    reply: '函数像一个打包的小工具。你把步骤装进去，随时可以拿出来用。先想想这个工具要做什么？',
  },
  {
    match: (_, lower) => lower.includes('range'),
    reply: '你希望循环重复几次？先把这个次数放进 range，再观察它数了几轮。',
  },
  {
    match: (_, lower) => lower.includes('random') || lower.includes('随机'),
    reply: '随机数最小和最大各是多少？先想好范围，再放进随机积木里好吗？',
  },
  {
    match: (_, lower) => lower.includes('len') || lower.includes('长度') || lower.includes('多少个'),
    reply: '你想数哪一个列表？先把那个列表放进 len，猜猜它会数出几项？',
  },
];

const GUIDANCE_REPLIES: readonly {
  readonly match: (msg: string, lower: string) => boolean;
  readonly reply: string;
}[] = [
  {
    match: (_, lower) => lower.includes('答案') || lower.includes('怎么写') || lower.includes('不会') || lower.includes('怎么做'),
    reply: '先试试最小的一步：拖一个积木，运行一次，看看发生了什么。每一步都是一个小实验！',
  },
  {
    match: (msg) => msg.includes('为什么错了') || msg.includes('为什么不行') || msg.includes('错在哪'),
    reply: '看看错误提示说了什么？它就像小海龟在告诉你哪里不舒服。点进那个行号，找找看少了什么。',
  },
  {
    match: (msg) => msg.includes('看不懂') || msg.includes('不明白') || msg.includes('不理解') || msg.includes('太难'),
    reply: '没关系，编程开始都觉得难。先把大目标拆成小步骤，一步一步来。你今天只想搞懂一件事就好。',
  },
  {
    match: (msg) => msg.includes('做完了') || msg.includes('成功了') || msg.includes('运行了') || msg.includes('好了'),
    reply: '太棒了！你做到了！要不要试试加一个新功能让它更酷？比如换个颜色或者多走几步？',
  },
  {
    match: (msg) => msg.includes('帮我写') || msg.includes('你写') || msg.includes('直接给我'),
    reply: '我不能帮你写哦，但我可以陪你一起想。你觉得第一步应该做什么？先告诉我最小的那个动作。',
  },
  {
    match: (msg) => msg.includes('什么意思') || msg.includes('是什么') || msg.includes('怎么用'),
    reply: '别急，我们一点一点来。你先把那个积木拖到代码区，运行一次，看看它做了什么变化。',
  },
  {
    match: () => true,
    reply: '先试一个最小步骤：拖一个积木、运行一次，再观察画布发生了什么。每一步都能学到新东西！',
  },
];

export interface TutorReplyInput {
  readonly message: string;
  readonly lesson: Lesson;
  readonly currentCode: string;
  readonly currentError?: string | null;
  readonly attempts?: number;
}

export function generateTutorReply({
  message,
  lesson,
  currentCode,
  currentError,
  attempts = 1,
}: TutorReplyInput): string {
  const safety = checkTutorInput(message);
  if (!safety.safe) return safety.reason || '我们先回到这节 Python 课吧。';

  const lower = message.toLowerCase();

  if (attempts >= 3) {
    return lesson.expected_code
      ? `你已经试了好几次啦。先看参考代码的第一步：${lesson.expected_code.split('\n')[0]}。你觉得下一步该接哪块积木？`
      : '你已经试了好几次啦。先从任务目标倒推：第一步要让程序做什么？';
  }

  if (currentError) {
    const missingToken = lesson.validation.must_contain.find(
      (token) => !currentCode.includes(token),
    );
    if (missingToken) {
      return `任务清单里还差 ${missingToken}。你能只找这一块积木，拖上去试试看吗？`;
    }
    for (const { match, reply } of ERROR_REPLIES) {
      if (match(currentError)) return reply;
    }
  }

  for (const { match, reply } of KNOWLEDGE_REPLIES) {
    if (match(message, lower)) return reply;
  }

  for (const { match, reply } of GUIDANCE_REPLIES) {
    if (match(message, lower)) return reply;
  }

  return lesson.hints[0] || SOCRATIC_DEFAULT_REPLY;
}
