// 自动维护的周期总课文数据镜像（供 周期总课文.html 与 工具/build-audio.py 直接加载，无需联网/无需服务器）
// 唯一 Markdown 档案真源：周期总课文/CycleXX-Lxx-Lyy总课文.md
// 每次周期满额触发 R1 时新增本周期总课文，改完必跑：node --check 四级备考学习档案/cycle-stories.js

window.CYCLE_STORIES = {
  updatedAt: "2026-12-15",
  cycles: [
    {
      id: "Cycle 01",
      slug: "Cycle01",
      lessons: "L16–L20",
      title: "A Weekend That Changed My Plan",
      titleZh: "改变我计划的一个周末",
      subtitle: "Cycle 01 终极总课文 · 五幕连贯故事 · 100% 覆盖全部 155 个周期词 + L16–L20 全部核心语法与原书难点 · 程序校验 0 超纲",
      wordCount: 1260,
      targetWordCount: 155,
      decksIncluded: ["Day001-L16", "Day002-L17", "Day003-L18", "Day004-L19", "Day005-L20"],
      fullAudioId: "Cycle01-full",
      grammarOverview: [
        "L16：第一类真实条件句（主将从现 / 主祈从现）、police 集合名词复数、pay attention to / look after、reminder / remember、泛指代词 you",
        "L17：must 义务与肯定推测、had to / will have to 时态替代、as 四义（身份/时间/原因/方式）、dress/suit/costume、grow/grow up、in spite of",
        "L18：have 三重角色（had had 过去完成时 / 动作短语不可加 got / have got 表拥有）、give 短语动词（back/up/in/away）、beside vs besides、宠物 he/she",
        "L19：can/could/may/might 委婉请求、may + 原形 vs may have done 过去推测、might as well + 原形、缩略与 's 还原、What a pity! 感叹句",
        "L20：动名词（主语单数谓语 / 动词宾语 / 介词宾语 / 完成式 having spent / 否定式 not ignoring）、-ing/-ed 形容词、it's vs its、realize vs understand"
      ],
      acts: [
        {
          act: 1,
          audioId: "Cycle01-act1",
          lesson: "L16 A polite request",
          deckId: "Day001-L16",
          title: "Act 1: The Plan and the Street Sign",
          titleZh: "第一幕：计划与路标",
          grammarTag: "L16 第一类条件句 · police 集合名词 · pay attention to / look after · 泛指 you",
          targetWords: [
            "improve", "achieve", "progress", "focus", "method", "review", "effective", "habit", "effort", "confidence",
            "schedule", "available", "prepare", "manage", "balance", "opportunity", "avoid", "delay", "regular", "strict",
            "require", "allow", "forbid", "notice", "warn", "respect", "behavior", "responsible", "suggest", "support",
            "goal", "rule", "result", "plan", "follow"
          ],
          paragraphs: [
            {
              en: "You must never forget why you set a goal. Last winter, I made a plan to improve my English and achieve a great result in the CET-4 exam. My sister Susan wanted to support me, so we sat down to prepare a schedule with one easy rule: always follow a regular habit of reading and review. \"If you focus on an effective method and do not delay your lessons, you will soon see great progress,\" Susan said. \"Every small effort will give you more confidence, if you manage your available hours well and balance work with sleep.\"",
              zh: "人永远不能忘记自己为什么设定目标。去年冬天，我制定了一份计划来提高英语，并在四级考试中取得好成绩。姐姐苏珊想支持我，于是我们坐下来准备了一份时间表，定了一条简单的规则：始终保持阅读与复习的规律习惯。「如果你专注于有效的方法、不拖延课程，你很快就会看到巨大的进步，」苏珊说，「只要你管理好可用的时间、平衡学习与睡眠，每一次小小的努力都会带给你更多信心。」"
            },
            {
              en: "That Friday morning, Aunt Jennifer invited us to her town for a weekend visit—a great opportunity to have a short holiday. Before we left, Susan put a reminder on my desk to look after my bag, and I remembered to bring my notes. In the town centre, city signs require every driver to pay attention to street rules. If a public notice says \"No Parking\", the town rules forbid cars there and do not allow wrong stops. Still, traffic police are very polite here. When I nearly stopped in the wrong place, they did not give me a ticket; instead, they smiled to warn me and suggest moving to another street. I really respect such polite behavior. If you are strict with yourself and stay a responsible driver, you will avoid problems everywhere.",
              zh: "那个周五早上，珍妮弗姨妈邀请我们去她住的小镇过周末——这是短暂度假的绝佳机会。出发前，苏珊在我书桌上放了一张提醒便条，叮嘱我照看好包，我也记得带上了笔记。在镇中心，城市标志要求每位司机注意街道规则。如果公共告示写着「禁止停车」，镇上的规定就会禁止车辆停在那里，不允许违规停车。不过，这里的交警非常有礼貌。当我差点停错地方时，他们没有给我开罚单，反而微笑着提醒我并建议我把车挪到另一条街。我真的很尊重这种礼貌的行为。如果你对自己严格要求、做一个负责任的司机，无论走到哪里都能避免麻烦。"
            }
          ],
          grammarNotes: [
            {
              title: "L16 核心①｜第一类真实条件句「主将从现」",
              quote: "If you focus on an effective method and do not delay your lessons, you will soon see great progress. / If you are strict with yourself ..., you will avoid problems everywhere.",
              explain: "谈论非常可能发生的结果时，if 条件从句用一般现在时（绝不能用 will），主句用 will + 动词原形。"
            },
            {
              title: "L16 核心②｜泛指代词 you + 宾语从句陈述语序",
              quote: "You must never forget why you set a goal.",
              explain: "句首 You 泛指「任何人、每个人」；forget 后的 why you set a goal 用陈述语序（主语在前，动词在后）。"
            },
            {
              title: "L16 难点①｜police 集合名词永远配复数",
              quote: "Still, traffic police are very polite here. ... they did not give me a ticket.",
              explain: "police 虽然没有 -s，但指警察群体，谓语必须用复数 are，后文回指也必须用 they。"
            },
            {
              title: "L16 难点②｜pay attention to / look after / reminder vs remember",
              quote: "Susan put a reminder on my desk to look after my bag, and I remembered to bring my notes. / require every driver to pay attention to street rules.",
              explain: "look after = 照看（区别于 pay attention to 注意）；reminder = 提醒物，remember to do = 自己记得要做某事；顺带巩固 suggest moving（动名词）。"
            }
          ]
        },
        {
          act: 2,
          audioId: "Cycle01-act2",
          lesson: "L17 Always young",
          deckId: "Day002-L17",
          title: "Act 2: Always Young on the Stage",
          titleZh: "第二幕：舞台上的青春常驻",
          grammarTag: "L17 must/have to 义务与推测 · as 四义 · dress/suit/costume · grow/grow up · in spite of",
          targetWords: [
            "appearance", "attract", "audience", "perform", "role", "elderly", "handsome", "height", "weight", "costume",
            "necessary", "duty", "permit", "attitude", "courage", "brave", "serious", "patient", "honest", "promise",
            "admit", "refuse", "pretend", "imagine", "memory", "opinion", "express", "explain", "adult", "mature"
          ],
          paragraphs: [
            {
              en: "Aunt Jennifer is an elderly actress, yet she must be the youngest person in mind I know! In spite of her age, she keeps a bright appearance, and her height and weight never stop her from working hard. Last year, she had to wear a bright red costume instead of a usual dress or a dark suit, and she will have to perform on the stage again next week as a girl of seventeen! As we walked into her garden, she was reading her lines in a loud voice, doing as the play asked her to do.",
              zh: "珍妮弗姨妈是一位上了年纪的女演员，但她心态上一定是我认识的人里最年轻的！尽管年事已高，她依然保持着光彩照人的外表，身高和体重从未阻止她努力工作。去年，她不得不穿上鲜红的戏装，而不是普通的连衣裙或深色西装；下周她又得在舞台上扮演一名十七岁少女！当我们走进她的花园时，她正大声念着台词，照着剧本的要求去做。"
            },
            {
              en: "\"It is necessary to keep a good attitude,\" she said with a smile. \"In my opinion, every actor has a duty to be serious about every role, because a good show can attract the whole audience.\" A handsome young actor stood beside her and listened carefully. He had a great memory, so he could express every feeling well and explain the story to everyone. \"At first I did not have the courage to walk on to the stage,\" he told us, \"and I wanted to refuse the part. But Aunt Jennifer was always patient and honest with me. She made me promise to be brave and admit my mistakes.\" My little brother has grown tall, yet he still has not grown up—he still likes to pretend to be a king! Can you imagine how hard it is to be a mature adult? \"Still,\" Aunt Jennifer laughed, \"as I love the stage so much, the theatre will always permit me to stay young!\"",
              zh: "「保持良好态度很有必要，」她笑着说，「在我看来，每位演员都有责任认真对待每一个角色，因为一场好戏能吸引全场观众。」一位英俊的年轻男演员站在她身旁认真倾听。他记性极好，能把每种情感都表达得很到位，并向大家把故事讲明白。「起初我没勇气走上舞台，」他告诉我们，「我还想拒绝这个角色。但珍妮弗姨妈总是对我耐心又坦诚。她让我承诺要勇敢并承认错误。」我小弟已经长高了不少，却依然没长大——他还总喜欢假装自己是个国王！你能想象成为一名成熟的成年人有多难吗？「不过，」珍妮弗姨妈大笑着说，「因为我如此热爱舞台，剧院永远会允许我保持年轻！」"
            }
          ],
          grammarNotes: [
            {
              title: "L17 核心①｜must 肯定推测 + had to / will have to 替代过去与将来",
              quote: "she must be the youngest person in mind I know! / Last year, she had to wear ... and she will have to perform ... next week.",
              explain: "must be 表很有把握的肯定推测（形容词/名词表语前必加 be）；must 无过去式与将来式，故过去用 had to、将来用 will have to。"
            },
            {
              title: "L17 难点①｜as 的全部 4 种高频含义一幕集齐！",
              quote: "① perform as a girl（身份）｜② As we walked into her garden（时间）｜③ doing as the play asked（方式）｜④ as I love the stage so much（原因）",
              explain: "四义同框对比：作为……（身份）、当……时（时间）、照……那样（方式）、因为（原因），阅读长难句不再一律死译「作为」。"
            },
            {
              title: "L17 难点②｜costume / dress / suit 与 in spite of",
              quote: "In spite of her age ... wear a bright red costume instead of a usual dress or a dark suit.",
              explain: "in spite of 为介词短语，后接名词（her age）不接从句；costume 专指戏装、dress 连衣裙、suit 西装套装。"
            },
            {
              title: "L17 难点③｜grow（长高）vs grow up（长大成人）+ 动词接法",
              quote: "My little brother has grown tall, yet he still has not grown up—he still likes to pretend to be a king!",
              explain: "grow 指身高增长，grow up 指心智成熟；同步复现 refuse to do / pretend to be / explain sth. to sb. / permit sb. to do。"
            }
          ]
        },
        {
          act: 3,
          audioId: "Cycle01-act3",
          lesson: "L18 He often does this!",
          deckId: "Day003-L18",
          title: "Act 3: The Missing Wallet and the Naughty Dog",
          titleZh: "第三幕：失踪的钱包与淘气狗",
          grammarTag: "L18 have 三重用法（had had / have got 禁区）· give 短语动词 · beside vs besides · 宠物 he",
          targetWords: [
            "menu", "delicious", "hungry", "soup", "salad", "dessert", "juice", "taste", "salt", "cash",
            "lose", "missing", "search", "owner", "wallet", "purse", "reward", "grateful", "relief", "luggage",
            "pet", "feed", "bite", "chase", "hide", "dig", "hole", "trick", "naughty", "smell"
          ],
          paragraphs: [
            {
              en: "By noon, we were very hungry, so we went to a small village restaurant beside the park. The waiter gave us the menu, and I asked for some hot soup, a fresh salad, sweet dessert, and a glass of orange juice. The food was delicious, and the taste of the soup was so good that I did not need any salt. Besides eating lunch, we talked and smiled about our trip. After we had had lunch, I looked for my wallet to pay the bill in cash, while Susan looked in her purse and our luggage. \"Did you have a good meal?\" the owner of the restaurant asked. \"Yes, thank you,\" I answered sadly, \"but I haven't got my wallet! I had left it beside the door, and now it is missing! I must not lose it!\"",
              zh: "到了中午，我们饿极了，于是去了公园旁一家乡村小餐馆。服务员递来菜单，我要了些热汤、一份新鲜沙拉、香甜的甜点和一杯橙汁。饭菜非常美味，汤的味道好极了，我一点盐都没加。除了吃午饭，我们还笑着聊了聊这次旅行。吃过午饭后，我翻找钱包打算用现金付账，苏珊则检查她的女式钱包和我们的行李。「你们吃得还满意吗？」餐馆老板问。「满意，谢谢，」我沮丧地回答，「可我的钱包不见了！我刚才落在了门边，现在找不到了！我可不能弄丢它！」"
            },
            {
              en: "We began to search under every chair and did not give up. Suddenly, Aunt Jennifer's pet dog ran in from the garden! He is a very naughty dog: he loves to chase birds, dig a big hole near the trees, and play a trick on visitors. He had taken my wallet out to hide it in the hole, but he did not bite it! Aunt Jennifer had to feed him some meat before he gave the wallet back to me. I could still smell the meat on it, yet it was a great relief! I was so grateful to the kind owner for helping us that I offered him a reward, but he smiled and said he would never give in to taking money from a friend, and he even tried to give away cups of hot tea to us. \"He often does this!\" Aunt Jennifer laughed.",
              zh: "我们开始在每张椅子底下寻找，没有放弃。突然，珍妮弗姨妈的宠物狗从花园冲了进来！他可是一只特别淘气的狗：爱追鸟、在树旁挖大洞，还爱捉弄客人。他早就叼走我的钱包想藏进洞里，好在没咬坏！珍妮弗姨妈得先喂他吃些肉，他才肯把钱包还给我。我还能闻到钱包上的肉味，但真是大大松了一口气！我非常感激热心的老板帮忙，想给他一点报酬，他却笑着说绝不会向收朋友钱这事屈服，甚至还要免费赠送热茶给我们喝。「他经常干这种事！」珍妮弗姨妈哈哈大笑。"
            }
          ],
          grammarNotes: [
            {
              title: "L18 核心①｜过去完成时双 had（had had lunch）与 had taken / had left",
              quote: "After we had had lunch, I looked for my wallet ... He had taken my wallet out to hide it in the hole.",
              explain: "前一个 had 是过去完成时助动词，后一个 had 是实义动词「吃」的过去分词；强调动作发生在过去动作 looked for 之前。"
            },
            {
              title: "L18 核心②｜have 动作短语（绝不加 got）vs have got（表拥有）",
              quote: "Did you have a good meal?（动作，禁加 got） vs I haven't got my wallet!（拥有，可加 got）",
              explain: "have a meal 表日常动作，疑问用 Did + 主语 + have，绝不能写 *Did you have got；只有表拥有/病痛/特征时才用 have got。"
            },
            {
              title: "L18 难点①｜beside（旁边）vs besides（除……之外还有）",
              quote: "a small village restaurant beside the park / beside the door（无 s = 旁边） vs Besides eating lunch（带 s = 除……之外还）",
              explain: "多一个 s 就多加一项！且介词 besides 后接动词必须用动名词（Besides eating）。"
            },
            {
              title: "L18 难点②｜give 短语动词 4 连击 + 宠物用 he 指代",
              quote: "give up（放弃）｜gave the wallet back to me（归还）｜give in（屈服）｜give away（赠送）｜He often does this!",
              explain: "一次串联四组 give 高频短语动词；英语口语中对熟悉的宠物亲切地用 he / she 指代，一般现在时表惯常习惯。"
            }
          ]
        },
        {
          act: 4,
          audioId: "Cycle01-act4",
          lesson: "L19 Sold out",
          deckId: "Day004-L19",
          title: "Act 4: Sold Out at the Theatre",
          titleZh: "第四幕：剧院售罄风波",
          grammarTag: "L19 can/may 委婉请求 · may have done 过去推测 · might as well · 缩略与 's 还原 · What 感叹句",
          targetWords: [
            "event", "program", "popular", "character", "praise", "impress", "applause", "silent", "arrange", "announce",
            "discount", "reserve", "cancel", "refund", "exchange", "purchase", "bargain", "choose", "option", "prefer",
            "probably", "common", "special", "possible", "consider", "mention", "compare", "provide", "therefore", "especially"
          ],
          paragraphs: [
            {
              en: "That evening, there was a special event at the city theatre—a very popular new program where Aunt Jennifer's friend played the main character. \"Hurry! The play may begin at any moment!\" Susan said. \"It may have begun already,\" I answered as we ran to the ticket office. \"May I purchase two tickets, please?\" I asked. \"I'm sorry, we've sold out for tonight,\" the girl said, \"and it's a common rule here that late visitors can't enter once the hall is silent.\" \"What a pity!\" Susan exclaimed. \"Could I reserve two seats for next Wednesday's performance instead? Are there any seats at a discount?\"",
              zh: "那天晚上，市剧院有一场特别活动——一个很受欢迎的新节目，珍妮弗姨妈的朋友在里面演主角。「快点！戏随时都可能开演了！」苏珊说。「可能已经开始了，」我一边答着一边跑向售票处。「请问我可以买两张票吗？」我问。「很抱歉，今晚的票卖光了，」售票员女孩说，「而且大厅安静下来后迟到观众不能入场，这是这里的常见规定。」「真可惜！」苏珊惊呼道，「那我能改为预订下周三演出的两个座位吗？有打折的座位吗？」"
            },
            {
              en: "We stopped to compare two days and consider every option. \"I prefer Wednesday to Friday,\" Susan said, \"so let's choose front seats if possible.\" Just then, a young man hurried up and asked, \"Can I cancel my seats for tonight? My friend probably missed the train, and therefore we won't come.\" The girl said the theatre could refund his money or exchange the tickets, and she kindly offered to provide us with those two seats at a good bargain! \"We might as well take them right now!\" I smiled. \"Remember to mention this kind girl to Aunt Jennifer, especially since the play's already begun!\" When we entered later, the actor did so well that he could impress everyone, winning warm applause and high praise. After the play, the manager came out to announce that they would arrange one more night next week!",
              zh: "我们停下来比较了两天并权衡每一个选择。「比起周五，我更喜欢周三，」苏珊说，「所以如果可能的话，咱们选前排座位吧。」就在这时，一位年轻人匆匆走来问道：「我能取消今晚的座位吗？我朋友很可能错过了火车，因此我们不会来了。」女孩说剧院可以给他退款或换票，还热心地提出按划算的价格把这两张票提供给我们！「我们还是马上拿下吧！」我笑着说，「记得跟珍妮弗姨妈提一下这位善良的女孩，尤其是现在戏都已经开演了！」稍后入场后，那位演员演得太精彩了，打动了全场每个人，赢得热烈掌声和高度赞扬。演出结束后，经理走出来宣布下周会再加演一晚！"
            }
          ],
          grammarNotes: [
            {
              title: "L19 核心①｜may + 原形（现在/将来推测）vs may have done（过去推测）",
              quote: "The play may begin at any moment! vs It may have begun already.",
              explain: "前者推测当下/即将发生（接原形 begin），后者推测过去已经发生（may + have + 过去分词 begun，切勿误写 *began）。"
            },
            {
              title: "L19 核心②｜Can / Could / May I ...? 委婉请求 + might as well + 原形",
              quote: "May I purchase ...? / Could I reserve ...? / Can I cancel ...? / We might as well take them right now!",
              explain: "请求中的 Could 不是过去时，只是更客气委婉；might as well 表「不妨、还是……好」，后必接动词原形（take）。"
            },
            {
              title: "L19 难点①｜缩略形式与三种 's 精准辨析",
              quote: "it's a common rule（= it is）｜the play's already begun（= play has）｜next Wednesday's performance（所有格）｜we've / can't / won't",
              explain: "一幕同时演练 's 的全部三种身份：后接名词/形容词是 is，后接过去分词 begun 是 has，名词后表所属是所有格；并强化 will not = won't。"
            },
            {
              title: "L19 难点②｜What a pity! 感叹句 + prefer A to B + and therefore",
              quote: "What a pity! / I prefer Wednesday to Friday. / My friend probably missed the train, and therefore we won't come.",
              explain: "What + a/an + 单数名词构成感叹；prefer A to B 用介词 to 不用 than；副词 therefore 前加并列连词 and 避免逗号拼接错句。"
            }
          ]
        },
        {
          act: 5,
          audioId: "Cycle01-act5",
          lesson: "L20 One man in a boat",
          deckId: "Day005-L20",
          title: "Act 5: One Man in a Boat, and Everything Makes Sense",
          titleZh: "第五幕：独坐小舟，豁然开朗",
          grammarTag: "L20 动名词全家桶（主语/宾语/介词宾语/完成式/否定式）· -ing/-ed · it's vs its · realize vs understand",
          targetWords: [
            "relax", "leisure", "peaceful", "stress", "energy", "nature", "mental", "health", "activity", "pleasure",
            "practice", "quit", "challenge", "ability", "skill", "purpose", "maintain", "routine", "reduce", "complete",
            "benefit", "influence", "involve", "recommend", "deny", "ignore", "aware", "sense", "detail", "otherwise"
          ],
          paragraphs: [
            {
              en: "On Sunday morning, Aunt Jennifer's neighbour invited me to sit in his boat on a peaceful river. \"Fishing is my favourite activity during leisure hours,\" he said. \"Sitting quietly in nature helps me relax when I feel tired under heavy stress. It brings great pleasure, and it is good for my mental health.\" After having spent two hours on the water without catching anything, I was not tired at all; instead of worrying about fish, I felt interested in the quiet sky and returned full of energy!",
              zh: "周日早上，珍妮弗姨妈的邻居邀我去宁静的河上坐他的小船。「钓鱼是我在闲暇时光里最喜欢的活动，」他说，「当我在沉重压力下感到疲惫时，安安静静待在大自然里能帮我放松。它带来极大乐趣，也有益于我的心理健康。」在水上待了两个小时却什么也没钓到之后，我一点也不累；不再担心鱼获，反而对安静的天空饶有兴致，回来时精力充沛！"
            },
            {
              en: "Walking back with Susan, I began to think about my English lessons. Trying a new skill is always a big challenge, and I cannot deny feeling tired sometimes. Yet I must not quit practicing! Improving my ability must involve reading and listening every day. The main purpose of my morning routine is to maintain a good habit, reduce small mistakes, and complete every lesson well. I now recommend paying attention to every small detail and not ignoring wrong words; otherwise, old mistakes will return. Before this weekend, I could understand many single words, yet I did not realize how much a quiet mind could influence my work, and I was not aware of how much we can benefit from balancing hard work with leisure. Now it makes sense to me: its rules are easy to follow, and it's truly exciting to walk to my CET-4 goal one peaceful day at a time!",
              zh: "和苏珊往回走时，我开始思考自己的英语课。尝试一项新技能总是一大挑战，我也无法否认有时会觉得累。但我绝不能放弃练习！提升能力必然包含每天听和读。晨间惯例的主要目的是保持好习惯、减少小错误，并把每课扎实完成。我现在建议关注每一个小细节、不要忽视错词；否则老错误还会卷土重来。在这个周末以前，我能读懂很多单个单词，却没意识到平静的心态对学习影响有多大，也没察觉劳逸结合能让我们受益多少。现在我彻底想通了：它的规则简单好执行，踏踏实实过好每一个宁静的日子、迈向四级目标，真令人振奋！"
            }
          ],
          grammarNotes: [
            {
              title: "L20 核心①｜动名词作主语（单数谓语）& 动词宾语全家桶",
              quote: "Fishing is ... / Sitting quietly ... helps ... / Trying a new skill is ... / deny feeling / quit practicing / involve reading / recommend paying",
              explain: "单个动名词（短语）作主语谓语一律用单数（is / helps）；同时一次集齐 deny / quit / involve / recommend + doing 必考动名词宾语！"
            },
            {
              title: "L20 核心②｜动名词完成式（After having spent）+ 否定式（not ignoring）+ 介词后 V-ing",
              quote: "After having spent two hours ... without catching anything / instead of worrying / not ignoring wrong words / benefit from balancing",
              explain: "动名词动作先于主句发生用完成式 having spent；变否定直接在动名词前加 not（绝不加 don't）；凡介词（without / instead of / from）后动词全变 -ing。"
            },
            {
              title: "L20 难点①｜-ing vs -ed 形容词 + it's vs its",
              quote: "I felt interested in the quiet sky ... its rules are easy to follow, and it's truly exciting to walk to my CET-4 goal.",
              explain: "人感到有兴趣用 interested，事情令人兴奋用 exciting；无撇号 its = 它的（its rules），有撇号 it's = it is（it's truly exciting）。"
            },
            {
              title: "L20 难点②｜understand（听/读懂字面）vs realize（意识到事实）& be aware of",
              quote: "I could understand many single words, yet I did not realize how much a quiet mind could influence my work, and I was not aware of ...",
              explain: "understand 对语言文字，realize 与 be aware of 对事实真相；并巩固 without catching anything（含否定词配 anything 避免双重否定）。"
            }
          ]
        }
      ]
    }
  ]
};
