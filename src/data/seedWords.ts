// Starter vocabulary: 130 words, HSK 1-4, with example sentences.
// Example-sentence pinyin follows textbook convention for 一 and 不 tone changes (yí ge, bú shì).
// All of these are flagged isSample so they can be removed in one click from the Library or Settings.

type Row = [hanzi: string, trad: string, pinyin: string, definition: string, pos: string, exZh: string, exPy: string, exEn: string, hsk: number, topic: string];

const R: Row[] = [
  // Everyday conversation
  ['你好', '你好', 'nǐhǎo', 'hello', 'Phrase', '你好，我叫李明。', 'Nǐhǎo, wǒ jiào Lǐ Míng.', 'Hello, my name is Li Ming.', 1, 'Everyday'],
  ['谢谢', '謝謝', 'xièxie', 'thank you; to thank', 'Verb', '谢谢你的礼物。', 'Xièxie nǐ de lǐwù.', 'Thank you for your gift.', 1, 'Everyday'],
  ['对不起', '對不起', 'duìbuqǐ', 'sorry; excuse me', 'Phrase', '对不起，我来晚了。', 'Duìbuqǐ, wǒ lái wǎn le.', "Sorry, I'm late.", 1, 'Everyday'],
  ['没关系', '沒關係', 'méi guānxi', "it doesn't matter; never mind", 'Phrase', '没关系，下次注意就好。', 'Méi guānxi, xià cì zhùyì jiù hǎo.', "It's okay, just be careful next time.", 1, 'Everyday'],
  ['再见', '再見', 'zàijiàn', 'goodbye', 'Phrase', '老师，再见！', 'Lǎoshī, zàijiàn!', 'Goodbye, teacher!', 1, 'Everyday'],
  ['请', '請', 'qǐng', 'please; to invite', 'Verb', '请进，请坐。', 'Qǐng jìn, qǐng zuò.', 'Please come in and sit down.', 1, 'Everyday'],
  ['名字', '名字', 'míngzi', 'name', 'Noun', '你叫什么名字？', 'Nǐ jiào shénme míngzi?', 'What is your name?', 1, 'Everyday'],
  ['朋友', '朋友', 'péngyou', 'friend', 'Noun', '他是我的好朋友。', 'Tā shì wǒ de hǎo péngyou.', 'He is my good friend.', 1, 'Everyday'],
  ['认识', '認識', 'rènshi', 'to know (someone); to recognize', 'Verb', '认识你很高兴。', 'Rènshi nǐ hěn gāoxìng.', 'Nice to meet you.', 1, 'Everyday'],
  ['帮助', '幫助', 'bāngzhù', 'to help; help', 'Verb', '他经常帮助别人。', 'Tā jīngcháng bāngzhù biérén.', 'He often helps others.', 2, 'Everyday'],
  ['问题', '問題', 'wèntí', 'question; problem', 'Noun', '我可以问一个问题吗？', 'Wǒ kěyǐ wèn yí ge wèntí ma?', 'May I ask a question?', 2, 'Everyday'],
  ['电话', '電話', 'diànhuà', 'telephone; phone call', 'Noun', '晚上给我打电话吧。', 'Wǎnshang gěi wǒ dǎ diànhuà ba.', 'Give me a call in the evening.', 1, 'Everyday'],

  // School
  ['学习', '學習', 'xuéxí', 'to study; to learn', 'Verb', '我每天学习中文。', 'Wǒ měitiān xuéxí Zhōngwén.', 'I study Chinese every day.', 1, 'School'],
  ['老师', '老師', 'lǎoshī', 'teacher', 'Noun', '我们的老师很有意思。', 'Wǒmen de lǎoshī hěn yǒu yìsi.', 'Our teacher is very interesting.', 1, 'School'],
  ['学生', '學生', 'xuésheng', 'student', 'Noun', '这个班有二十个学生。', 'Zhège bān yǒu èrshí ge xuésheng.', 'There are twenty students in this class.', 1, 'School'],
  ['学校', '學校', 'xuéxiào', 'school', 'Noun', '我昨天去了学校。', 'Wǒ zuótiān qù le xuéxiào.', 'I went to school yesterday.', 1, 'School'],
  ['考试', '考試', 'kǎoshì', 'exam; to take an exam', 'Noun', '下个星期我们有考试。', 'Xià ge xīngqī wǒmen yǒu kǎoshì.', 'We have an exam next week.', 2, 'School'],
  ['作业', '作業', 'zuòyè', 'homework', 'Noun', '你做完作业了吗？', 'Nǐ zuò wán zuòyè le ma?', 'Have you finished your homework?', 3, 'School'],
  ['汉字', '漢字', 'Hànzì', 'Chinese character', 'Noun', '汉字很难写，但是很有意思。', 'Hànzì hěn nán xiě, dànshì hěn yǒu yìsi.', 'Chinese characters are hard to write, but very interesting.', 1, 'School'],
  ['认真', '認真', 'rènzhēn', 'serious; conscientious', 'Adjective', '他学习很认真。', 'Tā xuéxí hěn rènzhēn.', 'He studies very seriously.', 3, 'School'],
  ['明白', '明白', 'míngbai', 'to understand; clear', 'Verb', '你明白我的意思吗？', 'Nǐ míngbai wǒ de yìsi ma?', 'Do you understand what I mean?', 3, 'School'],
  ['练习', '練習', 'liànxí', 'to practice; exercise', 'Verb', '我每天练习说中文。', 'Wǒ měitiān liànxí shuō Zhōngwén.', 'I practice speaking Chinese every day.', 3, 'School'],
  ['复习', '複習', 'fùxí', 'to review (lessons)', 'Verb', '考试以前要好好复习。', 'Kǎoshì yǐqián yào hǎohǎo fùxí.', 'You should review well before the exam.', 3, 'School'],
  ['书', '書', 'shū', 'book', 'Noun', '这本书很有意思。', 'Zhè běn shū hěn yǒu yìsi.', 'This book is very interesting.', 1, 'School'],
  ['词典', '詞典', 'cídiǎn', 'dictionary', 'Noun', '我可以用一下你的词典吗？', 'Wǒ kěyǐ yòng yíxià nǐ de cídiǎn ma?', 'Could I use your dictionary for a moment?', 3, 'School'],
  ['水平', '水平', 'shuǐpíng', 'level; standard', 'Noun', '她的中文水平提高了很多。', 'Tā de Zhōngwén shuǐpíng tígāo le hěn duō.', 'Her Chinese level has improved a lot.', 3, 'School'],

  // Family
  ['家', '家', 'jiā', 'home; family', 'Noun', '我家有四口人。', 'Wǒ jiā yǒu sì kǒu rén.', 'There are four people in my family.', 1, 'Family'],
  ['爸爸', '爸爸', 'bàba', 'dad; father', 'Noun', '我爸爸在医院工作。', 'Wǒ bàba zài yīyuàn gōngzuò.', 'My dad works at a hospital.', 1, 'Family'],
  ['妈妈', '媽媽', 'māma', 'mom; mother', 'Noun', '妈妈做的菜很好吃。', 'Māma zuò de cài hěn hǎochī.', 'The food Mom makes is delicious.', 1, 'Family'],
  ['儿子', '兒子', 'érzi', 'son', 'Noun', '她的儿子今年十岁。', 'Tā de érzi jīnnián shí suì.', 'Her son is ten this year.', 1, 'Family'],
  ['女儿', '女兒', "nǚ'ér", 'daughter', 'Noun', '他女儿在大学学习。', "Tā nǚ'ér zài dàxué xuéxí.", 'His daughter studies at university.', 1, 'Family'],
  ['哥哥', '哥哥', 'gēge', 'older brother', 'Noun', '我哥哥比我大三岁。', 'Wǒ gēge bǐ wǒ dà sān suì.', 'My older brother is three years older than me.', 2, 'Family'],
  ['妹妹', '妹妹', 'mèimei', 'younger sister', 'Noun', '我妹妹喜欢唱歌。', 'Wǒ mèimei xǐhuan chàng gē.', 'My younger sister likes singing.', 2, 'Family'],
  ['丈夫', '丈夫', 'zhàngfu', 'husband', 'Noun', '她丈夫是医生。', 'Tā zhàngfu shì yīshēng.', 'Her husband is a doctor.', 2, 'Family'],
  ['孩子', '孩子', 'háizi', 'child', 'Noun', '孩子们在公园里玩。', 'Háizimen zài gōngyuán li wán.', 'The children are playing in the park.', 2, 'Family'],
  ['爷爷', '爺爺', 'yéye', "grandpa (father's father)", 'Noun', '爷爷每天早上去公园。', 'Yéye měitiān zǎoshang qù gōngyuán.', 'Grandpa goes to the park every morning.', 3, 'Family'],
  ['结婚', '結婚', 'jiéhūn', 'to get married', 'Verb', '他们去年结婚了。', 'Tāmen qùnián jiéhūn le.', 'They got married last year.', 3, 'Family'],

  // Food
  ['吃', '吃', 'chī', 'to eat', 'Verb', '你吃饭了吗？', 'Nǐ chī fàn le ma?', 'Have you eaten?', 1, 'Food'],
  ['喝', '喝', 'hē', 'to drink', 'Verb', '我想喝一杯咖啡。', 'Wǒ xiǎng hē yì bēi kāfēi.', "I'd like to drink a cup of coffee.", 1, 'Food'],
  ['米饭', '米飯', 'mǐfàn', 'cooked rice', 'Noun', '我要一碗米饭。', 'Wǒ yào yì wǎn mǐfàn.', 'I want a bowl of rice.', 1, 'Food'],
  ['水果', '水果', 'shuǐguǒ', 'fruit', 'Noun', '多吃水果对身体好。', 'Duō chī shuǐguǒ duì shēntǐ hǎo.', 'Eating more fruit is good for your health.', 1, 'Food'],
  ['茶', '茶', 'chá', 'tea', 'Noun', '中国人很喜欢喝茶。', 'Zhōngguórén hěn xǐhuan hē chá.', 'Chinese people really like drinking tea.', 1, 'Food'],
  ['好吃', '好吃', 'hǎochī', 'delicious', 'Adjective', '这家饭馆的菜很好吃。', 'Zhè jiā fànguǎn de cài hěn hǎochī.', 'The food at this restaurant is delicious.', 2, 'Food'],
  ['饭馆', '飯館', 'fànguǎn', 'restaurant', 'Noun', '学校旁边有一家饭馆。', 'Xuéxiào pángbiān yǒu yì jiā fànguǎn.', "There's a restaurant next to the school.", 1, 'Food'],
  ['菜单', '菜單', 'càidān', 'menu', 'Noun', '服务员，请给我们菜单。', 'Fúwùyuán, qǐng gěi wǒmen càidān.', 'Waiter, please give us the menu.', 3, 'Food'],
  ['饿', '餓', 'è', 'hungry', 'Adjective', '我饿了，我们去吃饭吧。', 'Wǒ è le, wǒmen qù chī fàn ba.', "I'm hungry, let's go eat.", 3, 'Food'],
  ['鸡蛋', '雞蛋', 'jīdàn', 'egg', 'Noun', '我早饭吃了两个鸡蛋。', 'Wǒ zǎofàn chī le liǎng ge jīdàn.', 'I ate two eggs for breakfast.', 2, 'Food'],
  ['甜', '甜', 'tián', 'sweet', 'Adjective', '这个蛋糕太甜了。', 'Zhège dàngāo tài tián le.', 'This cake is too sweet.', 3, 'Food'],
  ['辣', '辣', 'là', 'spicy; hot', 'Adjective', '四川菜很辣。', 'Sìchuān cài hěn là.', 'Sichuan food is very spicy.', 4, 'Food'],
  ['点菜', '點菜', 'diǎn cài', 'to order food', 'Verb', '你来点菜吧。', 'Nǐ lái diǎn cài ba.', 'You go ahead and order.', 3, 'Food'],

  // Travel
  ['飞机', '飛機', 'fēijī', 'airplane', 'Noun', '我们坐飞机去北京。', 'Wǒmen zuò fēijī qù Běijīng.', "We're flying to Beijing.", 1, 'Travel'],
  ['火车站', '火車站', 'huǒchēzhàn', 'train station', 'Noun', '请问，火车站怎么走？', 'Qǐngwèn, huǒchēzhàn zěnme zǒu?', 'Excuse me, how do I get to the train station?', 2, 'Travel'],
  ['旅游', '旅遊', 'lǚyóu', 'to travel; tourism', 'Verb', '我打算明年去中国旅游。', 'Wǒ dǎsuàn míngnián qù Zhōngguó lǚyóu.', 'I plan to travel to China next year.', 2, 'Travel'],
  ['宾馆', '賓館', 'bīnguǎn', 'hotel', 'Noun', '这家宾馆离机场很近。', 'Zhè jiā bīnguǎn lí jīchǎng hěn jìn.', 'This hotel is very close to the airport.', 2, 'Travel'],
  ['地图', '地圖', 'dìtú', 'map', 'Noun', '我们看一下地图吧。', 'Wǒmen kàn yíxià dìtú ba.', "Let's take a look at the map.", 3, 'Travel'],
  ['护照', '護照', 'hùzhào', 'passport', 'Noun', '别忘了带护照。', 'Bié wàng le dài hùzhào.', "Don't forget to bring your passport.", 3, 'Travel'],
  ['远', '遠', 'yuǎn', 'far', 'Adjective', '你家离这儿远吗？', 'Nǐ jiā lí zhèr yuǎn ma?', 'Is your home far from here?', 2, 'Travel'],
  ['左边', '左邊', 'zuǒbian', 'left side', 'Noun', '银行在超市的左边。', 'Yínháng zài chāoshì de zuǒbian.', 'The bank is to the left of the supermarket.', 2, 'Travel'],
  ['出租车', '出租車', 'chūzūchē', 'taxi', 'Noun', '我们坐出租车去吧。', 'Wǒmen zuò chūzūchē qù ba.', "Let's take a taxi.", 1, 'Travel'],
  ['行李箱', '行李箱', 'xínglixiāng', 'suitcase', 'Noun', '你的行李箱太重了。', 'Nǐ de xínglixiāng tài zhòng le.', 'Your suitcase is too heavy.', 3, 'Travel'],
  ['机场', '機場', 'jīchǎng', 'airport', 'Noun', '我们两点到机场。', 'Wǒmen liǎng diǎn dào jīchǎng.', "We arrive at the airport at two o'clock.", 2, 'Travel'],

  // Emotions
  ['高兴', '高興', 'gāoxìng', 'happy; glad', 'Adjective', '今天我很高兴。', 'Jīntiān wǒ hěn gāoxìng.', "I'm very happy today.", 1, 'Emotions'],
  ['难过', '難過', 'nánguò', 'sad; upset', 'Adjective', '听到这个消息，她很难过。', 'Tīng dào zhège xiāoxi, tā hěn nánguò.', 'She was very sad to hear the news.', 3, 'Emotions'],
  ['生气', '生氣', 'shēngqì', 'angry; to get angry', 'Adjective', '别生气了，我错了。', 'Bié shēngqì le, wǒ cuò le.', "Don't be angry, I was wrong.", 3, 'Emotions'],
  ['担心', '擔心', 'dānxīn', 'to worry', 'Verb', '别担心，一切都会好的。', 'Bié dānxīn, yíqiè dōu huì hǎo de.', "Don't worry, everything will be fine.", 3, 'Emotions'],
  ['害怕', '害怕', 'hàipà', 'to be afraid', 'Verb', '我妹妹害怕狗。', 'Wǒ mèimei hàipà gǒu.', 'My younger sister is afraid of dogs.', 3, 'Emotions'],
  ['喜欢', '喜歡', 'xǐhuan', 'to like', 'Verb', '我喜欢听音乐。', 'Wǒ xǐhuan tīng yīnyuè.', 'I like listening to music.', 1, 'Emotions'],
  ['累', '累', 'lèi', 'tired', 'Adjective', '工作了一天，我很累。', 'Gōngzuò le yì tiān, wǒ hěn lèi.', "After working all day, I'm very tired.", 2, 'Emotions'],
  ['着急', '著急', 'zháojí', 'anxious; in a hurry', 'Adjective', '别着急，慢慢说。', 'Bié zháojí, mànmàn shuō.', "Don't rush, speak slowly.", 3, 'Emotions'],
  ['满意', '滿意', 'mǎnyì', 'satisfied', 'Adjective', '我对这次考试很满意。', 'Wǒ duì zhè cì kǎoshì hěn mǎnyì.', "I'm very satisfied with this exam.", 3, 'Emotions'],
  ['感动', '感動', 'gǎndòng', 'moved; touched', 'Adjective', '这个故事让我很感动。', 'Zhège gùshi ràng wǒ hěn gǎndòng.', 'This story really moved me.', 4, 'Emotions'],
  ['紧张', '緊張', 'jǐnzhāng', 'nervous', 'Adjective', '说中文的时候，我常常很紧张。', 'Shuō Zhōngwén de shíhou, wǒ chángcháng hěn jǐnzhāng.', "I'm often nervous when speaking Chinese.", 4, 'Emotions'],

  // Time
  ['今天', '今天', 'jīntiān', 'today', 'Noun', '今天天气很好。', 'Jīntiān tiānqì hěn hǎo.', 'The weather is nice today.', 1, 'Time'],
  ['明天', '明天', 'míngtiān', 'tomorrow', 'Noun', '明天我要去上班。', 'Míngtiān wǒ yào qù shàngbān.', 'I have to go to work tomorrow.', 1, 'Time'],
  ['昨天', '昨天', 'zuótiān', 'yesterday', 'Noun', '昨天晚上我看了一个电影。', 'Zuótiān wǎnshang wǒ kàn le yí ge diànyǐng.', 'I watched a movie last night.', 1, 'Time'],
  ['现在', '現在', 'xiànzài', 'now', 'Noun', '现在几点？', 'Xiànzài jǐ diǎn?', 'What time is it now?', 1, 'Time'],
  ['时间', '時間', 'shíjiān', 'time', 'Noun', '你明天有时间吗？', 'Nǐ míngtiān yǒu shíjiān ma?', 'Do you have time tomorrow?', 2, 'Time'],
  ['早上', '早上', 'zǎoshang', 'morning', 'Noun', '我早上七点起床。', 'Wǒ zǎoshang qī diǎn qǐchuáng.', 'I get up at seven in the morning.', 2, 'Time'],
  ['星期', '星期', 'xīngqī', 'week', 'Noun', '一个星期有七天。', 'Yí ge xīngqī yǒu qī tiān.', 'There are seven days in a week.', 1, 'Time'],
  ['小时', '小時', 'xiǎoshí', 'hour', 'Noun', '我每天学习一个小时中文。', 'Wǒ měitiān xuéxí yí ge xiǎoshí Zhōngwén.', 'I study Chinese for an hour every day.', 2, 'Time'],
  ['以前', '以前', 'yǐqián', 'before; previously', 'Noun', '我以前不会说中文。', 'Wǒ yǐqián bú huì shuō Zhōngwén.', "I couldn't speak Chinese before.", 3, 'Time'],
  ['最近', '最近', 'zuìjìn', 'recently; lately', 'Noun', '你最近忙吗？', 'Nǐ zuìjìn máng ma?', 'Have you been busy lately?', 3, 'Time'],
  ['周末', '週末', 'zhōumò', 'weekend', 'Noun', '周末你打算做什么？', 'Zhōumò nǐ dǎsuàn zuò shénme?', 'What are you planning to do this weekend?', 3, 'Time'],
  ['马上', '馬上', 'mǎshàng', 'immediately; right away', 'Adverb', '我马上就来。', 'Wǒ mǎshàng jiù lái.', "I'll be right there.", 3, 'Time'],

  // Common verbs
  ['去', '去', 'qù', 'to go', 'Verb', '你想去哪儿？', 'Nǐ xiǎng qù nǎr?', 'Where do you want to go?', 1, 'Verbs'],
  ['来', '來', 'lái', 'to come', 'Verb', '请你明天来我家。', 'Qǐng nǐ míngtiān lái wǒ jiā.', 'Please come to my home tomorrow.', 1, 'Verbs'],
  ['看', '看', 'kàn', 'to look; to watch; to read', 'Verb', '我喜欢看中国电影。', 'Wǒ xǐhuan kàn Zhōngguó diànyǐng.', 'I like watching Chinese movies.', 1, 'Verbs'],
  ['听', '聽', 'tīng', 'to listen; to hear', 'Verb', '我在听老师说话。', 'Wǒ zài tīng lǎoshī shuōhuà.', "I'm listening to the teacher speak.", 1, 'Verbs'],
  ['说', '說', 'shuō', 'to speak; to say', 'Verb', '你会说中文吗？', 'Nǐ huì shuō Zhōngwén ma?', 'Can you speak Chinese?', 1, 'Verbs'],
  ['买', '買', 'mǎi', 'to buy', 'Verb', '我想买一件新衣服。', 'Wǒ xiǎng mǎi yí jiàn xīn yīfu.', 'I want to buy a new piece of clothing.', 1, 'Verbs'],
  ['工作', '工作', 'gōngzuò', 'to work; job', 'Verb', '她在一家银行工作。', 'Tā zài yì jiā yínháng gōngzuò.', 'She works at a bank.', 1, 'Verbs'],
  ['觉得', '覺得', 'juéde', 'to think; to feel', 'Verb', '我觉得这个主意很好。', 'Wǒ juéde zhège zhǔyi hěn hǎo.', 'I think this idea is great.', 2, 'Verbs'],
  ['知道', '知道', 'zhīdao', 'to know (a fact)', 'Verb', '你知道他住在哪儿吗？', 'Nǐ zhīdao tā zhù zài nǎr ma?', 'Do you know where he lives?', 2, 'Verbs'],
  ['准备', '準備', 'zhǔnbèi', 'to prepare', 'Verb', '我在准备明天的考试。', 'Wǒ zài zhǔnbèi míngtiān de kǎoshì.', "I'm preparing for tomorrow's exam.", 2, 'Verbs'],
  ['开始', '開始', 'kāishǐ', 'to begin; to start', 'Verb', '电影八点开始。', 'Diànyǐng bā diǎn kāishǐ.', 'The movie starts at eight.', 2, 'Verbs'],
  ['回答', '回答', 'huídá', 'to answer; answer', 'Verb', '请回答我的问题。', 'Qǐng huídá wǒ de wèntí.', 'Please answer my question.', 2, 'Verbs'],
  ['忘记', '忘記', 'wàngjì', 'to forget', 'Verb', '我忘记带钥匙了。', 'Wǒ wàngjì dài yàoshi le.', 'I forgot to bring my keys.', 3, 'Verbs'],
  ['决定', '決定', 'juédìng', 'to decide; decision', 'Verb', '我决定每天早上学习中文。', 'Wǒ juédìng měitiān zǎoshang xuéxí Zhōngwén.', 'I decided to study Chinese every morning.', 3, 'Verbs'],
  ['打算', '打算', 'dǎsuàn', 'to plan; plan', 'Verb', '你打算什么时候回家？', 'Nǐ dǎsuàn shénme shíhou huí jiā?', 'When do you plan to go home?', 3, 'Verbs'],
  ['解决', '解決', 'jiějué', 'to solve; to resolve', 'Verb', '这个问题很容易解决。', 'Zhège wèntí hěn róngyì jiějué.', 'This problem is easy to solve.', 3, 'Verbs'],

  // Common adjectives
  ['大', '大', 'dà', 'big; large', 'Adjective', '这个房间很大。', 'Zhège fángjiān hěn dà.', 'This room is very big.', 1, 'Adjectives'],
  ['小', '小', 'xiǎo', 'small; little', 'Adjective', '我的房间比你的小。', 'Wǒ de fángjiān bǐ nǐ de xiǎo.', 'My room is smaller than yours.', 1, 'Adjectives'],
  ['漂亮', '漂亮', 'piàoliang', 'pretty; beautiful', 'Adjective', '你的衣服真漂亮！', 'Nǐ de yīfu zhēn piàoliang!', 'Your clothes are really pretty!', 1, 'Adjectives'],
  ['便宜', '便宜', 'piányi', 'cheap; inexpensive', 'Adjective', '这里的水果很便宜。', 'Zhèlǐ de shuǐguǒ hěn piányi.', 'The fruit here is very cheap.', 2, 'Adjectives'],
  ['贵', '貴', 'guì', 'expensive', 'Adjective', '这件衣服太贵了。', 'Zhè jiàn yīfu tài guì le.', 'This piece of clothing is too expensive.', 2, 'Adjectives'],
  ['容易', '容易', 'róngyì', 'easy', 'Adjective', '学中文不容易，但是很有意思。', 'Xué Zhōngwén bù róngyì, dànshì hěn yǒu yìsi.', "Learning Chinese isn't easy, but it's very interesting.", 3, 'Adjectives'],
  ['难', '難', 'nán', 'difficult; hard', 'Adjective', '这个问题很难。', 'Zhège wèntí hěn nán.', 'This question is very difficult.', 2, 'Adjectives'],
  ['忙', '忙', 'máng', 'busy', 'Adjective', '我这个星期很忙。', 'Wǒ zhège xīngqī hěn máng.', "I'm very busy this week.", 2, 'Adjectives'],
  ['重要', '重要', 'zhòngyào', 'important', 'Adjective', '健康是最重要的。', 'Jiànkāng shì zuì zhòngyào de.', 'Health is the most important thing.', 3, 'Adjectives'],
  ['舒服', '舒服', 'shūfu', 'comfortable', 'Adjective', '这把椅子很舒服。', 'Zhè bǎ yǐzi hěn shūfu.', 'This chair is very comfortable.', 3, 'Adjectives'],
  ['干净', '乾淨', 'gānjìng', 'clean', 'Adjective', '房间打扫得很干净。', 'Fángjiān dǎsǎo de hěn gānjìng.', 'The room has been cleaned very well.', 3, 'Adjectives'],
  ['安静', '安靜', 'ānjìng', 'quiet', 'Adjective', '图书馆里很安静。', 'Túshūguǎn li hěn ānjìng.', "It's very quiet in the library.", 3, 'Adjectives'],

  // Grammar words
  ['了', '了', 'le', 'particle: completed action or change of state', 'Particle', '我已经吃了早饭。', 'Wǒ yǐjīng chī le zǎofàn.', "I've already eaten breakfast.", 1, 'Grammar'],
  ['过', '過', 'guo', 'particle: past experience (have ever done)', 'Particle', '我去过上海。', 'Wǒ qù guo Shànghǎi.', 'I have been to Shanghai.', 2, 'Grammar'],
  ['着', '著', 'zhe', 'particle: ongoing state', 'Particle', '他笑着说：“没问题。”', 'Tā xiào zhe shuō: "Méi wèntí."', 'He said with a smile, "No problem."', 2, 'Grammar'],
  ['把', '把', 'bǎ', 'marks the object before the verb (disposal)', 'Preposition', '请把门关上。', 'Qǐng bǎ mén guān shang.', 'Please close the door.', 3, 'Grammar'],
  ['被', '被', 'bèi', 'passive marker: by', 'Preposition', '我的自行车被人借走了。', 'Wǒ de zìxíngchē bèi rén jiè zǒu le.', 'My bike was borrowed by someone.', 3, 'Grammar'],
  ['因为', '因為', 'yīnwèi', 'because', 'Conjunction', '因为下雨，所以我们没去公园。', 'Yīnwèi xià yǔ, suǒyǐ wǒmen méi qù gōngyuán.', "Because it rained, we didn't go to the park.", 2, 'Grammar'],
  ['所以', '所以', 'suǒyǐ', 'so; therefore', 'Conjunction', '他病了，所以没来上课。', 'Tā bìng le, suǒyǐ méi lái shàngkè.', "He was sick, so he didn't come to class.", 2, 'Grammar'],
  ['但是', '但是', 'dànshì', 'but; however', 'Conjunction', '我想去，但是没有时间。', 'Wǒ xiǎng qù, dànshì méiyǒu shíjiān.', "I want to go, but I don't have time.", 2, 'Grammar'],
  ['虽然', '雖然', 'suīrán', 'although', 'Conjunction', '虽然很累，但是我很开心。', 'Suīrán hěn lèi, dànshì wǒ hěn kāixīn.', "Although I'm tired, I'm very happy.", 2, 'Grammar'],
  ['如果', '如果', 'rúguǒ', 'if', 'Conjunction', '如果明天下雨，我们就不去了。', 'Rúguǒ míngtiān xià yǔ, wǒmen jiù bú qù le.', "If it rains tomorrow, we won't go.", 3, 'Grammar'],
  ['比', '比', 'bǐ', 'than (comparison)', 'Preposition', '今天比昨天冷。', 'Jīntiān bǐ zuótiān lěng.', 'Today is colder than yesterday.', 2, 'Grammar'],
  ['已经', '已經', 'yǐjīng', 'already', 'Adverb', '他已经回家了。', 'Tā yǐjīng huí jiā le.', 'He has already gone home.', 2, 'Grammar'],
  ['一边', '一邊', 'yìbiān', 'while; at the same time (一边…一边…)', 'Adverb', '他一边吃饭，一边看手机。', 'Tā yìbiān chī fàn, yìbiān kàn shǒujī.', 'He looks at his phone while eating.', 3, 'Grammar'],
  ['还是', '還是', 'háishi', 'or (in questions); still', 'Conjunction', '你喝茶还是喝咖啡？', 'Nǐ hē chá háishi hē kāfēi?', 'Do you drink tea or coffee?', 3, 'Grammar'],
  ['越来越', '越來越', 'yuè lái yuè', 'more and more', 'Adverb', '你的中文越来越好了。', 'Nǐ de Zhōngwén yuè lái yuè hǎo le.', 'Your Chinese is getting better and better.', 3, 'Grammar'],
  ['个', '個', 'gè', 'general measure word', 'Measure word', '我有一个问题。', 'Wǒ yǒu yí ge wèntí.', 'I have a question.', 1, 'Grammar'],
  ['本', '本', 'běn', 'measure word for books', 'Measure word', '我买了三本书。', 'Wǒ mǎi le sān běn shū.', 'I bought three books.', 1, 'Grammar'],
  ['件', '件', 'jiàn', 'measure word for clothes and matters', 'Measure word', '这件事我知道了。', 'Zhè jiàn shì wǒ zhīdao le.', 'I know about this matter now.', 2, 'Grammar'],
];

export interface SeedWord {
  hanzi: string;
  traditional: string;
  pinyin: string;
  definition: string;
  pos: string;
  exampleZh: string;
  examplePinyin: string;
  exampleEn: string;
  hsk: number;
  topic: string;
  difficulty: number;
  lesson: string;
}

export const SEED_WORDS: SeedWord[] = R.map(([hanzi, traditional, pinyin, definition, pos, exampleZh, examplePinyin, exampleEn, hsk, topic]) => ({
  hanzi,
  traditional,
  pinyin,
  definition,
  pos,
  exampleZh,
  examplePinyin,
  exampleEn,
  hsk,
  topic,
  difficulty: Math.min(5, hsk),
  lesson: `HSK ${hsk}`,
}));
