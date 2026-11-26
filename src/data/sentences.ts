// Curated sentences for the Sentence Builder. Every accepted word order is listed explicitly,
// so the game never assumes there is only one right answer, and never accepts a wrong one.
import type { Sentence, SentenceCategory } from '../types';

export const CATEGORY_META: Record<SentenceCategory, { label: string; zh: string; level: number }> = {
  svo: { label: 'Subject–verb–object', zh: '主谓宾', level: 1 },
  'time-place': { label: 'Time & place', zh: '时间地点', level: 2 },
  measure: { label: 'Measure words', zh: '量词', level: 2 },
  negation: { label: 'Negation', zh: '否定', level: 2 },
  question: { label: 'Questions', zh: '疑问句', level: 3 },
  adverb: { label: 'Adverbs', zh: '副词', level: 3 },
  aspect: { label: 'Aspect: 了 过 着', zh: '动态助词', level: 4 },
  'ba-bei': { label: '把 and 被', zh: '把字句 被字句', level: 5 },
  complex: { label: 'Complex sentences', zh: '复句', level: 5 },
};

const S = (
  id: string,
  category: SentenceCategory,
  tokens: string[],
  display: string,
  pinyin: string,
  english: string,
  grammar: string,
  pitfall?: string,
  alternatives?: string[][],
  altNote?: string,
): Sentence => ({ id, category, level: CATEGORY_META[category].level, tokens, display, pinyin, english, grammar, pitfall, alternatives, altNote });

export const SENTENCES: Sentence[] = [
  // Subject-verb-object
  S('svo1', 'svo', ['我', '喝', '咖啡'], '我喝咖啡。', 'Wǒ hē kāfēi.', 'I drink coffee.', 'Basic order is Subject + Verb + Object, just like English.'),
  S('svo2', 'svo', ['她', '学习', '中文'], '她学习中文。', 'Tā xuéxí Zhōngwén.', 'She studies Chinese.', 'Subject + Verb + Object. Chinese verbs never change form for he/she/they.'),
  S('svo3', 'svo', ['他', '是', '我的', '老师'], '他是我的老师。', 'Tā shì wǒ de lǎoshī.', 'He is my teacher.', 'A 是 B links two nouns. 的 shows possession: 我的老师 = my teacher.', 'Don\'t put 是 before an adjective (他是忙 is wrong; say 他很忙).', [['我的', '老师', '是', '他']], '我的老师是他 is also correct: "My teacher is him", emphasising who the teacher is.'),
  S('svo4', 'svo', ['我妈妈', '喜欢', '喝', '茶'], '我妈妈喜欢喝茶。', 'Wǒ māma xǐhuan hē chá.', 'My mom likes drinking tea.', '喜欢 can take a whole verb phrase as its object: 喜欢 + 喝茶.', 'The verb 喝 stays right before its object 茶.'),

  // Time and place
  S('tp1', 'time-place', ['我', '昨天', '去了', '学校'], '我昨天去了学校。', 'Wǒ zuótiān qù le xuéxiào.', 'I went to school yesterday.', 'Time words come before the verb. They can go right before or right after the subject.', 'Unlike English, the time word never goes at the end of the sentence.', [['昨天', '我', '去了', '学校']], '昨天我去了学校 puts a little more focus on "yesterday".'),
  S('tp2', 'time-place', ['他', '在', '图书馆', '看书'], '他在图书馆看书。', 'Tā zài túshūguǎn kàn shū.', 'He reads in the library.', 'Where something happens (在 + place) comes before the verb.', 'English says "reads in the library"; Chinese says "in the library reads".'),
  S('tp3', 'time-place', ['我', '明天', '在家', '学习'], '我明天在家学习。', 'Wǒ míngtiān zài jiā xuéxí.', "I'll study at home tomorrow.", 'Order is Subject + Time + Place + Verb. Time comes before place.', 'Put the time word before 在 + place, not after it.', [['明天', '我', '在家', '学习']]),
  S('tp4', 'time-place', ['我们', '每天', '早上', '七点', '起床'], '我们每天早上七点起床。', 'Wǒmen měitiān zǎoshang qī diǎn qǐchuáng.', 'We get up at seven every morning.', 'Time phrases go from the biggest unit to the smallest: every day → morning → 7 o\'clock.', 'Keep the time units in big-to-small order.', [['每天', '早上', '七点', '我们', '起床']]),

  // Measure words
  S('mw1', 'measure', ['我', '买了', '三', '本', '书'], '我买了三本书。', 'Wǒ mǎi le sān běn shū.', 'I bought three books.', 'Number + measure word + noun. 本 is the measure word for books.', 'A number can\'t go directly before a noun: 三书 is wrong.'),
  S('mw2', 'measure', ['桌子上', '有', '一', '杯', '咖啡'], '桌子上有一杯咖啡。', 'Zhuōzi shang yǒu yì bēi kāfēi.', 'There is a cup of coffee on the table.', 'Place + 有 + number + measure + noun says "there is ... somewhere". 杯 = cup of.', 'The place comes first, not last like English "on the table".'),
  S('mw3', 'measure', ['这', '件', '衣服', '很', '漂亮'], '这件衣服很漂亮。', 'Zhè jiàn yīfu hěn piàoliang.', 'This piece of clothing is beautiful.', '这/那 + measure word + noun. 件 is used for clothes on the upper body and for matters.', '很 goes before the adjective; you usually need it in a plain adjective sentence.'),
  S('mw4', 'measure', ['我家', '有', '四', '口', '人'], '我家有四口人。', 'Wǒ jiā yǒu sì kǒu rén.', 'There are four people in my family.', '口 is the special measure word for counting family members.'),

  // Negation
  S('neg1', 'negation', ['我', '不', '喜欢', '喝', '咖啡'], '我不喜欢喝咖啡。', 'Wǒ bù xǐhuan hē kāfēi.', "I don't like drinking coffee.", '不 goes right before the verb to negate habits, preferences, the present and the future.', '不 never goes after the verb.'),
  S('neg2', 'negation', ['他', '昨天', '没', '去', '上班'], '他昨天没去上班。', 'Tā zuótiān méi qù shàngbān.', "He didn't go to work yesterday.", '没 negates past actions (something that did not happen). Don\'t add 了 after a 没 verb.', 'Use 没, not 不, for things that didn\'t happen in the past.', [['昨天', '他', '没', '去', '上班']]),
  S('neg3', 'negation', ['我', '没有', '哥哥'], '我没有哥哥。', 'Wǒ méiyǒu gēge.', "I don't have an older brother.", '有 is always negated with 没: 没有. 不有 does not exist.'),
  S('neg4', 'negation', ['这个', '菜', '不', '太', '辣'], '这个菜不太辣。', 'Zhège cài bú tài là.', "This dish isn't too spicy.", '不太 + adjective softens it: "not very ...".', '太不辣 would mean "extremely not spicy", a different and odd meaning.'),

  // Questions
  S('q1', 'question', ['你', '是', '学生', '吗'], '你是学生吗？', 'Nǐ shì xuésheng ma?', 'Are you a student?', 'Add 吗 to the end of a statement to make a yes/no question. Word order does not change.'),
  S('q2', 'question', ['你', '想', '去', '哪儿'], '你想去哪儿？', 'Nǐ xiǎng qù nǎr?', 'Where do you want to go?', 'Question words (哪儿, 什么, 谁) sit where the answer would sit. Answer: 我想去北京。', 'Don\'t move the question word to the front like English "Where...".'),
  S('q3', 'question', ['你', '喝', '茶', '还是', '喝', '咖啡'], '你喝茶还是喝咖啡？', 'Nǐ hē chá háishi hē kāfēi?', 'Do you drink tea or coffee?', 'A 还是 B asks someone to choose: "A or B?". In questions use 还是, not 或者.'),
  S('q4', 'question', ['你', '明天', '来', '不来'], '你明天来不来？', 'Nǐ míngtiān lái bu lái?', 'Are you coming tomorrow or not?', 'Verb + 不 + verb makes a yes/no question without 吗.', 'Don\'t add 吗 to a verb-不-verb question.', [['明天', '你', '来', '不来']]),

  // Adverbs
  S('adv1', 'adverb', ['我们', '都', '是', '学生'], '我们都是学生。', 'Wǒmen dōu shì xuésheng.', 'We are all students.', '都 (all/both) goes after the subject and before the verb.', '都 never goes before the subject: 都我们 is wrong.'),
  S('adv2', 'adverb', ['他', '也', '很', '喜欢', '唱歌'], '他也很喜欢唱歌。', 'Tā yě hěn xǐhuan chàng gē.', 'He also really likes singing.', 'Adverbs go before the verb. When stacked, 也 comes before 很.', '也 must come after the subject, never at the start or end.'),
  S('adv3', 'adverb', ['我', '已经', '吃', '饭', '了'], '我已经吃饭了。', 'Wǒ yǐjīng chī fàn le.', "I've already eaten.", '已经 ... 了 together say something has already happened.', '已经 goes before the verb, and 了 closes the sentence.'),
  S('adv4', 'adverb', ['他', '每天', '都', '跑步'], '他每天都跑步。', 'Tā měitiān dōu pǎobù.', 'He runs every day.', '每天 is usually followed by 都 before the verb: "every day, without exception".', '都 comes after 每天, not before it.', [['每天', '他', '都', '跑步']]),

  // Aspect particles
  S('asp1', 'aspect', ['我', '去过', '北京', '两次'], '我去过北京两次。', 'Wǒ qù guo Běijīng liǎng cì.', "I've been to Beijing twice.", 'Verb + 过 = have ever done something (past experience).', '过 attaches directly to the verb.', [['我', '去过', '两次', '北京']], '我去过两次北京 is also natural.'),
  S('asp2', 'aspect', ['他', '吃了', '三个', '包子'], '他吃了三个包子。', 'Tā chī le sān ge bāozi.', 'He ate three buns.', 'Verb + 了 + a quantified object shows a completed action.'),
  S('asp3', 'aspect', ['墙上', '挂', '着', '一张', '地图'], '墙上挂着一张地图。', 'Qiáng shang guà zhe yì zhāng dìtú.', "There's a map hanging on the wall.", 'Place + verb + 着 + object describes a continuing state.', '着 comes straight after the verb it describes.'),
  S('asp4', 'aspect', ['你', '吃过', '北京烤鸭', '吗'], '你吃过北京烤鸭吗？', 'Nǐ chī guo Běijīng kǎoyā ma?', 'Have you ever eaten Peking duck?', 'Verb + 过 + 吗 asks whether someone has ever done something.'),

  // 把 and 被
  S('ba1', 'ba-bei', ['请', '把', '门', '关上'], '请把门关上。', 'Qǐng bǎ mén guān shang.', 'Please close the door.', '把 + object + verb + result: the object moves before the verb, focusing on what happens to it.', 'The verb after 把 needs something after it (关上, not just 关).'),
  S('ba2', 'ba-bei', ['我', '把', '作业', '做完了'], '我把作业做完了。', 'Wǒ bǎ zuòyè zuò wán le.', "I've finished my homework.", 'Subject + 把 + object + verb + result complement (做完 = finish doing).'),
  S('bei1', 'ba-bei', ['我的', '手机', '被', '弟弟', '拿走了'], '我的手机被弟弟拿走了。', 'Wǒ de shǒujī bèi dìdi ná zǒu le.', 'My phone was taken by my little brother.', 'Receiver + 被 + doer + verb + result: the passive voice.', 'The doer comes right after 被, before the verb.'),
  S('bei2', 'ba-bei', ['蛋糕', '被', '他', '吃完了'], '蛋糕被他吃完了。', 'Dàngāo bèi tā chī wán le.', 'The cake was eaten up by him.', '被 sentences often describe something unwelcome that happened to the subject.'),

  // Complex sentences
  S('cx1', 'complex', ['因为', '下雨', '所以', '我们', '没去', '公园'], '因为下雨，所以我们没去公园。', 'Yīnwèi xià yǔ, suǒyǐ wǒmen méi qù gōngyuán.', "Because it rained, we didn't go to the park.", '因为 (because) ... 所以 (so) ... are used as a pair. The reason comes first.', 'Chinese happily uses both 因为 and 所以 in one sentence, unlike English.'),
  S('cx2', 'complex', ['虽然', '中文', '很难', '但是', '很', '有意思'], '虽然中文很难，但是很有意思。', 'Suīrán Zhōngwén hěn nán, dànshì hěn yǒu yìsi.', 'Although Chinese is hard, it is very interesting.', '虽然 (although) ... 但是 (but) ... are used as a pair.', undefined, [['中文', '虽然', '很难', '但是', '很', '有意思']], 'The subject can also come before 虽然: 中文虽然很难，但是很有意思。'),
  S('cx3', 'complex', ['如果', '你', '有时间', '就', '来', '我家', '吧'], '如果你有时间，就来我家吧。', 'Rúguǒ nǐ yǒu shíjiān, jiù lái wǒ jiā ba.', 'If you have time, come over to my place.', '如果 (if) ... 就 (then) ... 就 goes before the verb in the second half.', '吧 at the end makes it a friendly suggestion.', [['你', '如果', '有时间', '就', '来', '我家', '吧']]),
  S('cx4', 'complex', ['他', '一边', '听音乐', '一边', '做作业'], '他一边听音乐，一边做作业。', 'Tā yìbiān tīng yīnyuè, yìbiān zuò zuòyè.', 'He does homework while listening to music.', '一边 A 一边 B = doing A and B at the same time. Each 一边 goes right before its verb.', undefined, [['他', '一边', '做作业', '一边', '听音乐']], 'Swapping the two actions is also correct.'),
];

export function acceptedOrders(s: Sentence): string[][] {
  return [s.tokens, ...(s.alternatives ?? [])];
}

export function checkOrder(s: Sentence, answer: string[]): { correct: boolean; closest: string[]; wrongIdx: number[] } {
  const orders = acceptedOrders(s);
  for (const o of orders) if (o.length === answer.length && o.every((t, i) => t === answer[i])) return { correct: true, closest: o, wrongIdx: [] };
  // closest accepted order = most tokens in the right slot
  let best = orders[0];
  let bestScore = -1;
  for (const o of orders) {
    const score = o.reduce((n, t, i) => n + (answer[i] === t ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = o;
    }
  }
  const wrongIdx = answer.map((t, i) => (best[i] === t ? -1 : i)).filter((i) => i >= 0);
  return { correct: false, closest: best, wrongIdx };
}
