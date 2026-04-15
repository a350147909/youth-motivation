const { Question, Admin, AuthCode } = require('../src/models');
const { hashPassword, generateAuthCode } = require('../src/utils/helpers');

async function seedDatabase() {
  console.log('Starting database seeding...');
  
  // 初始化题目数据
  const childQuestions = [
    {
      version: 'child',
      questionNo: 1,
      content: '登岛后看到三条路径，你会选择：',
      options: [
        { label: 'A', text: '那条平坦、有清晰脚印的大路', score: 1 },
        { label: 'B', text: '那条指向远处神秘闪光的小径', score: 2 },
        { label: 'C', text: '那条沿着河流、能获取水源的路径', score: 3 }
      ],
      illustration: '1-1 登岛后看到三条路径，你会选择.webp'
    },
    {
      version: 'child',
      questionNo: 2,
      content: '你的探险背包，哪种物品会让你最安心？',
      options: [
        { label: 'A', text: '一张详细的、标记了危险区域的地图', score: 1 },
        { label: 'B', text: '一本空白的笔记本，用于记录所见所闻', score: 2 },
        { label: 'C', text: '一套多功能工具，能应对各种情况', score: 3 }
      ],
      illustration: '1-2 你的探险背包，哪种物品会让你最安心？.webp'
    },
    {
      version: 'child',
      questionNo: 3,
      content: '在森林里发现一种从未见过的发光果实，你会：',
      options: [
        { label: 'A', text: '谨慎观察，记录它的位置和特征，但不轻易触碰', score: 1 },
        { label: 'B', text: '兴奋地摘下一个，想看看它能否作为夜光标记', score: 2 },
        { label: 'C', text: '采集样本，打算带回营地研究它的特性', score: 3 }
      ],
      illustration: '1-3在森林里发现一种从未见过的发光果实，你会.webp'
    },
    {
      version: 'child',
      questionNo: 4,
      content: '前方有一座摇摇晃晃的吊桥，但它是到达对岸的必经之路。你会：',
      options: [
        { label: 'A', text: '仔细观察桥的结构，测试牢固度，然后缓慢通过', score: 3 },
        { label: 'B', text: '觉得很有趣，快步跑过去，体验那种摇晃的感觉', score: 2 },
        { label: 'C', text: '寻找藤蔓等材料加固它，或者寻找可能的替代路线', score: 1 }
      ],
      illustration: '1-4 前方有一座摇摇晃晃的吊桥，但它是到达对岸的必经之路。你会：.webp'
    },
    {
      version: 'child',
      questionNo: 5,
      content: '你发现了一个古老的石刻谜题，解开后可能打开一扇门。你会：',
      options: [
        { label: 'A', text: '尝试几种常见解法，若不行就放弃，不浪费时间', score: 1 },
        { label: 'B', text: '沉迷其中，不解开绝不离开，享受破解的乐趣', score: 3 },
        { label: 'C', text: '将它拓印或画下来，路上继续思考，或与同伴讨论', score: 2 }
      ],
      illustration: '1-5 你发现了一个古老的石刻谜题，解开后可能打开一扇门。你会：.webp'
    },
    {
      version: 'child',
      questionNo: 6,
      content: '你更愿意和哪种特质的同伴组队？',
      options: [
        { label: 'A', text: '经验丰富、能做出稳妥决策的队长', score: 1 },
        { label: 'B', text: '充满活力、总能发现有趣事物的伙伴', score: 2 },
        { label: 'C', text: '知识渊博、能解释各种自然现象的学者', score: 3 }
      ],
      illustration: '1-6 你更愿意和哪种特质的同伴组队？.webp'
    },
    {
      version: 'child',
      questionNo: 7,
      content: '探险中，什么让你感到最满足？',
      options: [
        { label: 'A', text: '每天都能按计划安全抵达预定的营地', score: 1 },
        { label: 'B', text: '遇到了意想不到的美丽景色或奇特生物', score: 2 },
        { label: 'C', text: '通过自己的观察，弄懂了一种动植物的习性', score: 3 }
      ],
      illustration: '1-7 探险中，什么让你感到最满足？.webp'
    },
    {
      version: 'child',
      questionNo: 8,
      content: '面对一个陡峭的岩壁，你会如何行动？',
      options: [
        { label: 'A', text: '使用专业的攀岩装备，确保安全后攀登', score: 1 },
        { label: 'B', text: '寻找天然的抓手和踩点，享受徒手攀登的刺激', score: 2 },
        { label: 'C', text: '先绕行一圈，寻找更容易上山的路', score: 3 }
      ],
      illustration: '1-8 面对一个陡峭的岩壁，你会如何行动？.webp'
    },
    {
      version: 'child',
      questionNo: 9,
      content: '你如何规划你一天的探险路线？',
      options: [
        { label: 'A', text: '严格按照地图上的标志性地点推进', score: 1 },
        { label: 'B', text: '随心所欲，被哪里吸引就去哪里', score: 2 },
        { label: 'C', text: '有一个大致方向，但会为意外发现留出充足时间', score: 3 }
      ],
      illustration: '1-9 你如何规划你一天的探险路线？.webp'
    },
    {
      version: 'child',
      questionNo: 10,
      content: '发现一个隐蔽的山洞，洞口被藤蔓遮住，你会：',
      options: [
        { label: 'A', text: '在洞口做上标记，然后继续完成今天的原定路线', score: 1 },
        { label: 'B', text: '立即钻进去，看看里面藏着什么宝藏或秘密', score: 2 },
        { label: 'C', text: '评估洞内的安全和氧气情况，再做决定', score: 3 }
      ],
      illustration: '1-10 发现一个隐蔽的山洞，洞口被藤蔓遮住，你会.webp'
    },
    {
      version: 'child',
      questionNo: 11,
      content: '你记录探险日志的方式，最接近：',
      options: [
        { label: 'A', text: '简洁地记录时间、地点和重要事件', score: 1 },
        { label: 'B', text: '生动地描绘感受和画面，像写故事一样', score: 2 },
        { label: 'C', text: '详细地绘制动植物草图并标注特征', score: 3 }
      ],
      illustration: '1-11 你记录探险日志的方式，最接近.webp'
    },
    {
      version: 'child',
      questionNo: 12,
      content: '一场突如其来的暴雨打乱了你的计划，你会：',
      options: [
        { label: 'A', text: '寻找避难所，等雨停后严格执行备用计划', score: 1 },
        { label: 'B', text: '在雨中继续前进，觉得这也是种独特的体验', score: 2 },
        { label: 'C', text: '调整计划，研究雨水带来的新线索（如水流方向）', score: 3 }
      ],
      illustration: '1-12 一场突如其来的暴雨打乱了你的计划，你会.webp'
    },
    {
      version: 'child',
      questionNo: 13,
      content: '这次探险结束后，你希望带回去什么？',
      options: [
        { label: 'A', text: '一张自己绘制的、精准的岛屿地图', score: 1 },
        { label: 'B', text: '一段充满了惊奇与冒险的难忘回忆', score: 2 },
        { label: 'C', text: '一套关于岛上独特生态系统的完整研究笔记', score: 3 }
      ],
      illustration: '1-13 这次探险结束后，你希望带回去什么？  .webp'
    },
    {
      version: 'child',
      questionNo: 14,
      content: '岛上原住民教你一种古老的捕鱼方法，但你用现代渔具效率更高。你会：',
      options: [
        { label: 'A', text: '表示感谢，但继续使用自己的高效渔具', score: 1 },
        { label: 'B', text: '觉得古老方法很有趣，会花时间学会它', score: 2 },
        { label: 'C', text: '研究两种方法的原理，思考能否结合改进', score: 3 }
      ],
      illustration: '1-14 岛上原住民教你一种古老的捕鱼方法，但你用现代渔具效率更高。你会：.webp'
    },
    {
      version: 'child',
      questionNo: 15,
      content: '你认为一次成功的探险，最重要的因素是：',
      options: [
        { label: 'A', text: '充分的准备和可靠的装备', score: 1 },
        { label: 'B', text: '一颗勇于冒险和好奇的心', score: 2 },
        { label: 'C', text: '细致的观察力和学习能力', score: 3 }
      ],
      illustration: '1-15 你认为一次成功的探险，最重要的因素是：  .webp'
    }
  ];

  const teenQuestions = [
    {
      version: 'teen',
      questionNo: 1,
      content: '游戏的第一章，提供了三种难度，你会选择：',
      options: [
        { label: 'A', text: '轻松模式：规则简单，旨在熟悉操作，确保能顺利通过', score: 1 },
        { label: 'B', text: '故事模式：难度适中，重点在于体验完整精彩的游戏剧情', score: 2 },
        { label: 'C', text: '挑战模式：从第一关开始就需要思考策略，通关后会有巨大成就感', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 2,
      content: '游戏中有一个非常复杂的"装备合成"系统，你的态度是：',
      options: [
        { label: 'A', text: '除非主线任务强制要求，否则不会花时间去研究', score: 1 },
        { label: 'B', text: '会去合成一些外观炫酷或者在当前关卡中特别有用的装备', score: 2 },
        { label: 'C', text: '愿意花费时间收集材料，尝试合成所有顶级装备，享受集齐与优化的过程', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 3,
      content: '面对一个需要多次尝试才能通过的BOSS，连续失败后你通常会：',
      options: [
        { label: 'A', text: '感到烦躁，可能会暂时退出游戏去玩点别的', score: 1 },
        { label: 'B', text: '上网查找攻略，或者换一种推荐的打法再试试', score: 2 },
        { label: 'C', text: '反复挑战，仔细研究BOSS的攻击模式，相信自己一定能找到规律', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 4,
      content: '游戏中的"收藏品"（如纪念物、书籍）分散在各个角落，你会：',
      options: [
        { label: 'A', text: '随缘收集，遇到就捡，不会特意去寻找', score: 1 },
        { label: 'B', text: '只收集那些与主线剧情强相关，或者能解锁特殊奖励的藏品', score: 2 },
        { label: 'C', text: '制定计划，跑遍地图的每个角落，力求达成100%的收藏率', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 5,
      content: '游戏中最让你享受的时刻通常是：',
      options: [
        { label: 'A', text: '完成一个章节后，看到进度条前进的时刻', score: 1 },
        { label: 'B', text: '触发了一段意想不到的隐藏剧情或彩蛋的时刻', score: 2 },
        { label: 'C', text: '通过自己的思考和操作，解决了一个困扰已久的谜题的时刻', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 6,
      content: '对于游戏中的"支线任务"，你的做法是：',
      options: [
        { label: 'A', text: '基本不做，专注于推进主线剧情', score: 1 },
        { label: 'B', text: '会做一些奖励丰厚或者看起来有趣的支线任务', score: 2 },
        { label: 'C', text: '清空所有能接到的支线任务，全面探索游戏世界', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 7,
      content: '一个新上手的游戏，你首先会关注：',
      options: [
        { label: 'A', text: '它的操作指南和通关条件', score: 1 },
        { label: 'B', text: '它的画面、音乐和角色设定', score: 2 },
        { label: 'C', text: '它的技能树、装备系统和各种复杂的数值设定', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 8,
      content: '在游戏论坛里，你更倾向于：',
      options: [
        { label: 'A', text: '浏览一下，了解游戏的大致风评', score: 1 },
        { label: 'B', text: '分享你遇到的趣事或展示你获得的稀有装备', score: 2 },
        { label: 'C', text: '发布你总结的攻略心得，或与他人深入探讨游戏机制', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 9,
      content: '一个你擅长的游戏推出了新的高难度资料片，你的想法是：',
      options: [
        { label: 'A', text: '观望一下，如果太难就不玩了', score: 1 },
        { label: 'B', text: '会去体验一下新剧情和新角色', score: 2 },
        { label: 'C', text: '立刻投入其中，将攻克最高难度作为新的目标', score: 3 }
      ]
    },
    {
      version: 'teen',
      questionNo: 10,
      content: '你如何对待游戏中的"失败"？',
      options: [
        { label: 'A', text: '尽量避免，失败会打击游玩的兴致', score: 1 },
        { label: 'B', text: '是游戏过程的一部分，有时还能看到有趣的失败动画', score: 2 },
        { label: 'C', text: '是学习和改进策略的必要过程，每一次失败都更有把握', score: 3 }
      ]
    }
  ];

  const parentQuestions = [
    {
      version: 'parent',
      questionNo: 1,
      content: '您与孩子的关系是：',
      options: [
        { label: 'A', text: '父亲' },
        { label: 'B', text: '母亲' },
        { label: 'C', text: '其他监护人' }
      ],
      isBaseInfo: true
    },
    {
      version: 'parent',
      questionNo: 2,
      content: '孩子目前的学段是：',
      options: [
        { label: 'A', text: '小学高年级（5-6）' },
        { label: 'B', text: '初中（7-9）' }
      ],
      isBaseInfo: true
    },
    {
      version: 'parent',
      questionNo: 3,
      content: '您认为自己平时与孩子的沟通频率如何？',
      options: [
        { label: 'A', text: '频繁且深入' },
        { label: 'B', text: '频率一般，多聊生活琐事' },
        { label: 'C', text: '沟通较少，各有空间' }
      ],
      isBaseInfo: true
    },
    {
      version: 'parent',
      questionNo: 4,
      content: '当孩子一次重要考试考砸了，拿回成绩单时，您的第一反应通常是：',
      options: [
        { label: 'A', text: '立刻询问："怎么回事？哪里丢分了？排名掉到哪里了？"', type: 'supervisor' },
        { label: 'B', text: '表现得很失望，可能会说："我们又给你付出了这么多，太让我们伤心了。"', type: 'emotional' },
        { label: 'C', text: '先安抚孩子情绪："看起来你也不太开心。没关系，我们一起来看看问题出在哪。"', type: 'coach' },
        { label: 'D', text: '觉得是孩子没努力，警告他："下次必须考好，否则会有惩罚。"', type: 'supervisor' }
      ]
    },
    {
      version: 'parent',
      questionNo: 5,
      content: '关于孩子的周末时间安排，您更倾向于：',
      options: [
        { label: 'A', text: '为他报满辅导班和兴趣班，时间精确到小时，不能浪费。', type: 'supervisor' },
        { label: 'B', text: '大致规定他要完成的学习任务，完成后时间由他自由支配。', type: 'coach' },
        { label: 'C', text: '完全由孩子自己决定，很少干涉。', type: 'laissez_faire' },
        { label: 'D', text: '和他一起商量，平衡学习、休息和娱乐的时间。', type: 'coach' }
      ]
    },
    {
      version: 'parent',
      questionNo: 6,
      content: '当孩子在学习上遇到难题向您求助时，您通常会：',
      options: [
        { label: 'A', text: '直接告诉他解题步骤和答案，让他尽快完成。', type: 'laissez_faire' },
        { label: 'B', text: '批评他："上课肯定没认真听，自己翻书去！"', type: 'supervisor' },
        { label: 'C', text: '引导他回忆相关知识，和他一起查阅资料、寻找方法。', type: 'coach' },
        { label: 'D', text: '让他去问老师或同学，觉得自己帮不上忙。', type: 'laissez_faire' }
      ]
    },
    {
      version: 'parent',
      questionNo: 7,
      content: '您最常用来激励孩子学习的话语是：',
      options: [
        { label: 'A', text: '"你看隔壁家的XX，多用功，成绩多好！"', type: 'supervisor' },
        { label: 'B', text: '"现在不好好学习，将来就只能去扫大街。"', type: 'emotional' },
        { label: 'C', text: '"学习是你自己的事，将来过得好不好都是你自己的选择。"', type: 'laissez_faire' },
        { label: 'D', text: '"我发现你在解决这个问题时特别有办法，这种探索精神真棒！"', type: 'coach' }
      ]
    },
    {
      version: 'parent',
      questionNo: 8,
      content: '当孩子提出一个与学习无关的"异想天开"的想法时，您会：',
      options: [
        { label: 'A', text: '直接否定："别想那些没用的，先把功课搞好。"', type: 'supervisor' },
        { label: 'B', text: '敷衍了事："嗯嗯，知道了，快去写作业吧。"', type: 'laissez_faire' },
        { label: 'C', text: '表现出兴趣，和他聊一聊这个想法，甚至鼓励他去查资料验证。', type: 'coach' },
        { label: 'D', text: '认为这是不务正业，会分散精力，明确禁止。', type: 'supervisor' }
      ]
    },
    {
      version: 'parent',
      questionNo: 9,
      content: '在孩子面前，您如何看待"失败"（比如您自己工作中的不顺利）？',
      options: [
        { label: 'A', text: '尽量避免在孩子面前表露，维持"全能"的形象。', type: 'emotional' },
        { label: 'B', text: '会表现出焦虑和抱怨，让孩子感受到生活的艰难。', type: 'emotional' },
        { label: 'C', text: '坦然告诉孩子，并和他分享自己是如何面对和解决的。', type: 'coach' },
        { label: 'D', text: '归咎于外部原因，很少从自身找问题。', type: 'laissez_faire' }
      ]
    },
    {
      version: 'parent',
      questionNo: 10,
      content: '除了学习成绩，您平时夸奖孩子最多的是：',
      options: [
        { label: 'A', text: '很乖，很听话。', type: 'supervisor' },
        { label: 'B', text: '聪明，脑子转得快。', type: 'supervisor' },
        { label: 'C', text: '有毅力、善良、有创意、会帮忙等品质和行为。', type: 'coach' },
        { label: 'D', text: '很少夸奖，怕他骄傲。', type: 'laissez_faire' }
      ]
    },
    {
      version: 'parent',
      questionNo: 11,
      content: '您认为您当前的教育方式，给孩子带来的最大压力是什么？',
      options: [
        { label: 'A', text: '过高的成绩期望和排名压力。', type: 'supervisor' },
        { label: 'B', text: '情感上的绑架（如"都是为了你"）。', type: 'emotional' },
        { label: 'C', text: '无处不在的控制感和缺乏自主空间。', type: 'supervisor' },
        { label: 'D', text: '感觉不被理解，缺乏情感支持。', type: 'emotional' }
      ]
    }
  ];

  // 插入题目数据
  console.log('Inserting child questions...');
  for (const q of childQuestions) {
    await Question.findOrCreate({
      where: { version: q.version, questionNo: q.questionNo },
      defaults: q
    });
  }

  console.log('Inserting teen questions...');
  for (const q of teenQuestions) {
    await Question.findOrCreate({
      where: { version: q.version, questionNo: q.questionNo },
      defaults: q
    });
  }

  console.log('Inserting parent questions...');
  for (const q of parentQuestions) {
    await Question.findOrCreate({
      where: { version: q.version, questionNo: q.questionNo },
      defaults: q
    });
  }

  // 创建默认管理员账号
  console.log('Creating default admin...');
  const hashedPassword = await hashPassword('admin123');
  await Admin.findOrCreate({
    where: { username: 'admin' },
    defaults: {
      username: 'admin',
      passwordHash: hashedPassword,
      isActive: true
    }
  });

  // 生成示例授权码
  console.log('Generating sample auth codes...');
  const sampleCodes = [
    { version: 'E', code: 'E' + generateAuthCode('E').substring(1) },
    { version: 'T', code: 'T' + generateAuthCode('T').substring(1) },
    { version: 'P', code: 'P' + generateAuthCode('P').substring(1) },
    { version: 'C', code: 'C' + generateAuthCode('C').substring(1) }
  ];
  
  for (const code of sampleCodes) {
    await AuthCode.findOrCreate({
      where: { code: code.code },
      defaults: code
    });
  }

  console.log('Database seeding completed!');
}

module.exports = seedDatabase;

if (require.main === module) {
  // 加载环境变量
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
  
  // 连接数据库后再运行seed
  const { sequelize } = require('../src/models');
  
  sequelize.authenticate()
    .then(() => {
      console.log('Database connection established.');
      return seedDatabase();
    })
    .then(() => {
      console.log('Seeding finished. Exiting.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Unable to connect to database:', err);
      process.exit(1);
    });
}