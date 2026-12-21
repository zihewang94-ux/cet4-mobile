// 自动维护的周期总课文数据镜像（供 周期总课文.html 与 工具/build-audio.py 直接加载，无需联网/无需服务器）
// 唯一 Markdown 档案真源：周期总课文/CycleXX-Lxx-Lyy总课文.md
// 每次周期满额触发 R1 时新增本周期总课文，改完必跑：node --check 四级备考学习档案/cycle-stories.js

window.CYCLE_STORIES = {
  updatedAt: "2026-12-21",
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
    },
    {
      id: "Cycle 02",
      slug: "Cycle02",
      lessons: "L21–L25",
      title: "A Journey Across the Channel",
      titleZh: "跨越海峡的旅程",
      subtitle: "Cycle 02 终极总课文 · 五幕连贯故事 · 100% 覆盖全部 100 个四级高频词 + L21–L25 全部核心语法与 Unit 1 结课/Unit 2 开篇要点 · 程序校验 0 超纲",
      wordCount: 1172,
      targetWordCount: 100,
      decksIncluded: ["Day006-L21", "Day007-L22", "Day008-L23", "Day009-L24", "Day010-L25"],
      fullAudioId: "Cycle02-full",
      grammarOverview: [
        "L21：含情态动词与完成时的被动语态（could be heard / must have been driven / have been told / will be replaced / must be taken）、drive 多义、home vs house",
        "L22：动词 + of / from / in / on 四大介词固定搭配（dream/approve/consist of, differ/recover from, believe/participate/invest in, comment/congratulate/concentrate/rely on）、过去进行时背景 + 过去时动作",
        "L23：There is / There will be vs It is（指代 / 距离 / 形式主语）、综合复习 KS12–21（间接引语时态后移、主将从现、过去完成时、一般过去被动、must be 推测）",
        "L24：Unit 1 总复习（过去完成时 + 过去被动省略主语、进行时表抱怨、What 感叹句可数/不可数、等价否定 nothing/no、可分短语动词代词夹中间 taken it off / put it on、单复数所有格、Everybody 配单数）",
        "L25：Unit 2 开篇并列句语序与关联连词（not only...but...as well / neither...nor 忌双重否定 / either...or / both...and）、省略重复主语、the English（复数）vs English（不可数单数）"
      ],
      acts: [
        {
          act: 1,
          audioId: "Cycle02-act1",
          lesson: "L21 Mad or not?",
          deckId: "Day006-L21",
          title: "Act 1: The Airport Near the Old Town",
          titleZh: "第一幕：老镇旁的机场",
          grammarTag: "L21 情态动词与完成时被动 · must have been driven · drive 多义 · home vs house",
          targetWords: [
            "environment", "pollution", "community", "local", "resident", "location", "nearby", "disturb", "affect", "issue",
            "major", "concern", "impact", "policy", "measure", "protect", "prevent", "replace", "quality", "solution"
          ],
          paragraphs: [
            {
              en: "Last autumn, Aunt Jennifer invited me to visit her old town in England. However, a big airport had been built in a nearby location, so passing planes could be heard night and day! The loud noise was slowly driving my aunt mad, and the local environment had been badly affected by heavy air and noise pollution. Over a hundred residents must have been driven away from their homes, because the terrible noise would disturb their sleep every night. This was soon a major issue and a serious concern for the whole community.",
              zh: "去年秋天，珍妮弗姨妈邀我去探访她在英国住的老镇。然而，附近的一处地点建起了一座大机场，日夜都能听见呼啸而过的飞机！刺耳的噪音快把姨妈逼疯了，当地的环境也因严重的空气和噪音污染受到了极大影响。肯定有一百多位居民已经被迫离开家园，因为每晚可怕的噪音都会打扰他们的睡眠。这很快成了整个社区的重大议题和严重担忧。"
            },
            {
              en: "\"Someone has offered me a large sum of money to leave, and I have been told that this old house will be knocked down and replaced by a new road next year,\" Aunt Jennifer said when we walked straight home from the town hall. \"Still, I believe that the impact of the noise can be reduced if a strict new policy is made.\" At the meeting that evening, people decided that effective measures must be taken right away to protect the town and prevent the noise from hurting the quality of every home. At last, the town office promised to find a better solution before winter!",
              zh: "「有人出了一大笔钱让我搬走，而且我被告知这栋老房子明年将被拆毁，被一条新公路取代，」我们从镇公所径直走回家时，珍妮弗姨妈说道，「但我仍然相信，只要制定严格的新政策，噪音的影响是可以降低的。」在当晚的会议上，人们决定必须立刻采取有效措施来保护小镇，并阻止噪音损害每户人家的生活质量。最后，镇公所承诺会在入冬前找到更好的解决办法！"
            }
          ],
          grammarNotes: [
            {
              title: "L21 核心①｜含情态动词的被动语态（情态动词 + be + 过去分词）",
              quote: "passing planes could be heard / will be knocked down and replaced / can be reduced / effective measures must be taken",
              explain: "情态动词后永远接原形 be，绝不能写 *must taken 或 *can are reduced；四级作文高频模板句 measures must be taken。"
            },
            {
              title: "L21 核心②｜完成时被动 & 过去肯定推测被动（must have been + 过去分词）",
              quote: "had been built / had been badly affected / I have been told / Over a hundred residents must have been driven away",
              explain: "推测过去肯定已经被迫发生的事必须用 must + have + been + 过去分词，千万不能漏掉 been！"
            },
            {
              title: "L21 难点①｜drive 多义（逼疯 vs 驱赶）",
              quote: "driving my aunt mad（逼疯）｜driven away from their homes（驱赶、逼离）",
              explain: "drive sb. + 形容词 = 把某人逼成某种状态；drive sb. away/back/out = 驱赶。"
            },
            {
              title: "L21 难点②｜home（情感家园/副词）vs house（物理建筑）",
              quote: "walked straight home / from their homes vs this old house",
              explain: "home 作地点副词时（go/walk home）不加 to 和冠词；house 指具体建筑，是普通可数名词。"
            }
          ]
        },
        {
          act: 2,
          audioId: "Cycle02-act2",
          lesson: "L22 A glass envelope",
          deckId: "Day007-L22",
          title: "Act 2: A Glass Envelope Across the Sea",
          titleZh: "第二幕：飘过海峡的玻璃信封",
          grammarTag: "L22 动词 + of/from/in/on 固定搭配全家桶 · 过去进行时背景 + 过去时动作 · 介词后 V-ing",
          targetWords: [
            "rely", "concentrate", "congratulate", "comment", "consist", "approve", "differ", "recover", "participate", "invest",
            "communicate", "contact", "respond", "deliver", "connection", "culture", "trust", "positive", "explore", "promote"
          ],
          paragraphs: [
            {
              en: "The next morning, my friend Jane received a surprising letter from a girl of her own age in Holland! Last year, we were travelling across the Channel on a quiet ship when Jane put a piece of paper with her name and address on it into a glass bottle and threw it into the sea. She never dreamed of receiving an answer, yet that bottle really helped two strangers communicate! Both girls wrote a warm comment on how exciting this surprising connection felt. Jane's family smiled to congratulate her on making a new friend, and they all began to approve of her plan to stay in contact with the girl by post. \"My new friend's usual days may differ from mine in many ways,\" Jane said, \"and her letters consist of lovely stories about Dutch culture!\"",
              zh: "第二天早上，我的朋友简收到了来自荷兰一位同龄女孩的惊喜来信！去年，我们正乘着一艘安静的船横渡英吉利海峡，简把一张写着自己姓名和地址的纸条塞进玻璃瓶扔进了大海。她做梦也没想到会收到回信，可那只瓶子真的帮两个陌生人沟通了起来！两个女孩都热情地评论了这段意外联系有多令人兴奋。简的家人们微笑着祝贺她交到新朋友，也都开始赞成她通过邮政和女孩保持联系的计划。「我新朋友的日常在很多方面都不同于我，」简说，「而且她的信里全都是关于荷兰文化的可爱故事！」"
            },
            {
              en: "Because the sea post took too long, Jane began to write through the post office so it would deliver every letter on time. \"Writing letters helps me concentrate on English and recover from exam stress,\" she laughed. She wanted to participate in a small school writing club and invest more time in reading letters from abroad. \"When you respond quickly and keep a positive attitude, it is easy to win true trust,\" Jane told me. \"I really believe in honest friends, and you can always rely on a good friend! Letters promote a warm feeling and allow young people to explore a whole new world.\"",
              zh: "因为漂流瓶邮递太慢了，简开始通过邮局寄信，这样邮局就能准时投递每一封信。「写信帮我专注于英语，还能从考试压力中恢复过来，」她笑着说。她还想参加学校的一个小型写作社团，并投入更多时间阅读海外来信。「只要你迅速回应并保持积极的态度，就很容易赢得真正的信任，」简告诉我，「我真心相信诚实的朋友，你也永远可以依靠一位好朋友！书信能促进温暖的情谊，让年轻人去探索一个全新的世界。」"
            }
          ],
          grammarNotes: [
            {
              title: "L22 核心①｜动词 + of / from 固定搭配组",
              quote: "dreamed of receiving / approve of / consist of ｜ received ... from / differ from / recover from",
              explain: "of 常表想到、赞成或构成；from 常表来源、差异、恢复或阻止（prevent/protect from）。"
            },
            {
              title: "L22 核心②｜动词 + in / on 固定搭配组",
              quote: "participate in / invest ... in / believe in ｜ comment on / congratulate her on making / concentrate on / rely on",
              explain: "in 表参与、投入或信任；on 表依靠、专注、评论、祝贺或坚持，四级高频必背词块！"
            },
            {
              title: "L22 联动①｜过去进行时搭背景 + 一般过去时引出瞬间动作",
              quote: "we were travelling across the Channel ... when Jane put ... into a glass bottle and threw it into the sea.",
              explain: "were travelling（be + V-ing，绝不写成 *were travel）表持续背景，put / threw 表瞬间动作，into 表由外向内的动态。"
            },
            {
              title: "L22 联动②｜介词后动词一律变 -ing（联动 L20）",
              quote: "dreamed of receiving / congratulate her on making / invest more time in reading",
              explain: "凡是介词（of / on / in / from）后面接动词，必须变成动名词 V-ing。"
            }
          ]
        },
        {
          act: 3,
          audioId: "Cycle02-act3",
          lesson: "L23 A new house",
          deckId: "Day008-L23",
          title: "Act 3: The Modern House in a Quiet District",
          titleZh: "第三幕：静谧社区的新居",
          grammarTag: "L23 There is vs It is（存在/指代/距离/形式主语）· KS12–21 综合复习",
          targetWords: [
            "construct", "project", "structure", "facility", "region", "urban", "rural", "expand", "feature", "transform",
            "convenient", "advantage", "access", "practical", "suitable", "unique", "style", "demand", "resource", "trend"
          ],
          paragraphs: [
            {
              en: "That afternoon, Aunt Jennifer said, \"I had a letter from my sister yesterday. In her letter, she said that she would come back to England next spring. If she comes, she will get a big surprise!\" She took me to see a new house project five miles away from the airport. Work on the house had begun before her sister left, and the main structure was completed five months ago. \"There is a lovely garden behind the house, and it is the only modern building in this quiet region,\" my aunt smiled. \"It is five miles from the busy urban centre, yet it is still near peaceful rural villages. Look at its unique style—it must be the brightest house on this street! A special feature is its large glass wall, and there will be new sports facilities across the road soon.\"",
              zh: "那天下午，珍妮弗姨妈说：「我昨天收到了妹妹的来信。她在信里说明年春天要回英国。如果她来了，一定会大吃一惊！」她带我去看离机场五英里远的一处新住宅项目。房子在她妹妹离开前就已动工，主体结构在五个月前完工。「房子后面有一个漂亮的花园，它是这个安静区域里唯一的现代建筑，」姨妈笑着说，「这里离繁忙的城市中心有五英里，却依然靠近宁静的乡村村落。看看它独特的风格——这一定是整条街上最明亮的房子！一个特别的特征是它那面宽大的玻璃墙，而且马路对面很快就会建起新的体育设施。」"
            },
            {
              en: "It is convenient to live here because there is easy access to trains and buses. My aunt told me that local workers wanted to construct cleaner houses and transform old streets without wasting important resources. \"There is a growing demand for green houses,\" she explained. \"This new trend brings a great advantage: families can expand their living rooms in a practical way, and every room is suitable for both reading and leisure. It is a pity that my sister could not see it earlier, but she will love it!\"",
              zh: "住在这里很方便，因为乘坐火车和公交都有便捷的通道。姨妈告诉我，当地工人们希望在不浪费重要资源的前提下建造更环保的住宅，并彻底改造老街道。「人们对绿色住宅的需求正在增长，」她解释道，「这一新趋势带来了一个显著优势：家庭可以以实用的方式扩展起居空间，每个房间既适合阅读也适合休闲。真遗憾我妹妹没能早点看到它，不过她一定会爱上这里的！」"
            }
          ],
          grammarNotes: [
            {
              title: "L23 难点①｜There be（存在）vs It is（指代 / 距离）",
              quote: "There is a lovely garden ... and it is the only modern building / It is five miles from the busy urban centre / there will be new sports facilities",
              explain: "某处存在用 There is/are/will be；指代具体事物或谈论天气、时间、距离一律用 It is（绝不说 *There are five miles）！"
            },
            {
              title: "L23 难点②｜It is 形式主语高分句型",
              quote: "It is convenient to live here / It is a pity that my sister could not see it earlier",
              explain: "It is + 形容词 + to do sth. 与 It is a pity that ... 是四级作文最稳妥的高分句型。"
            },
            {
              title: "L23 核心①｜间接引语时态后移 + 主将从现",
              quote: "she said that she would come back ... If she comes, she will get a big surprise!",
              explain: "主句过去时 said 触发 will 后移为 would；真实条件句 if 从句用一般现在时 comes，主句用 will get。"
            },
            {
              title: "L23 核心②｜过去完成时 + 一般过去被动 + have 替代 receive",
              quote: "I had a letter from my sister / Work on the house had begun before her sister left, and the main structure was completed five months ago.",
              explain: "先于过去动作 left 的动工用 had begun；五个月前完工（有明确过去时间点）用一般过去时被动 was completed。"
            }
          ]
        },
        {
          act: 4,
          audioId: "Cycle02-act4",
          lesson: "L24 It could be worse",
          deckId: "Day009-L24",
          title: "Act 4: It Could Be Worse at the Hotel",
          titleZh: "第四幕：旅馆里的不幸中之万幸",
          grammarTag: "L24 Unit 1 总复习 · What 感叹句 · 可分短语代词夹中间 · 等价否定 · 所有格 · Everybody 单数",
          targetWords: [
            "sincere", "moral", "principle", "integrity", "generous", "loyal", "forgive", "innocent", "apologize", "blame",
            "incident", "anxious", "panic", "property", "security", "investigate", "assist", "response", "ensure", "optimistic"
          ],
          paragraphs: [
            {
              en: "That evening, I went back to my hotel, entered the manager's office, and sat down. I had just lost fifty pounds, so I felt very anxious and began to panic! I had searched my room and found nothing at all—there was no money left in my pocket. \"Everyone's losing money these days,\" the manager said sadly. \"What a terrible incident!\" I started to complain about this wicked world, but was interrupted by a knock at the door. A young girl walked in and put an envelope on the desk. \"Look at this,\" she said. \"I found it outside this gentleman's room and brought it here at once! Protecting visitors' property and keeping hotel security high is our first principle.\"",
              zh: "那天晚上，我回到旅馆，走进经理办公室坐了下来。我刚丢了五十英镑，感到非常焦虑，开始惊慌失措！我翻遍了房间却什么也没找到——口袋里一分钱也不剩了。「近来人人都在丢钱，」经理难过地说，「真是一起糟糕的风波！」我刚要开始抱怨这个恶劣的世界，就被一阵敲门声打断了。一位年轻女孩走了进来，把一个信封放在桌上。「看看这个，」她说，「我在那位先生的房门外捡到的，立刻就送过来了！保护客人的财物、保持高水准的旅馆安保是我们的第一原则。」"
            },
            {
              en: "The manager smiled and gave a quick response: \"Everybody in our hotel is ready to assist visitors and ensure they have a peaceful stay here. We always investigate every lost thing carefully, and I knew you must never blame an innocent worker before knowing the whole story!\" I felt sorry for my quick words and wanted to apologize right away. The girl was so generous and loyal to her duty that she smiled to forgive me at once. \"It's a moral duty we carry every day,\" she said with a sincere smile. What great integrity! My coat was wet, so I had taken it off earlier; now I put it on again, feeling warm and optimistic: \"Well, it could be worse—there is still some honesty in this world!\"",
              zh: "经理微笑着迅速作出回应：「我们旅馆的每个人都随时准备协助客人，确保大家在这里住得安心。我们总会仔细调查每一件失物，我也深知在弄清全貌前绝不能责怪一位无辜的员工！」我为自己刚才草率的话感到愧疚，想立刻道歉。女孩既宽宏大度又忠于职守，微笑着立刻原谅了我。「这是我们每天肩负的道德责任，」她带着真诚的笑容说。多么高尚的正直品质啊！我的外套湿了，刚才已经脱了下来；现在我重新穿上它，内心重燃温暖与乐观：「嗯，情况本来可能会更糟——这世界上还是有诚实可言的！」"
            }
          ],
          grammarNotes: [
            {
              title: "L24 核心①｜过去完成时 + 过去被动省略主语 + 进行时表抱怨",
              quote: "I had just lost fifty pounds ... started to complain about this wicked world, but was interrupted by a knock at the door / Everyone's losing money these days",
              explain: "to 不定式后永远接原形（to complain）；被动是 was + 过去分词（绝不插 a）；现在进行时配 these days 可带出抱怨感。"
            },
            {
              title: "L24 难点①｜What 感叹句（可数 vs 不可数）与等价否定",
              quote: "What a terrible incident!（可数单数加 a）｜What great integrity!（不可数不加 a）｜found nothing at all / there was no money left",
              explain: "不可数名词前绝不加 a；用了否定词 nothing / no 后动词改肯定形式，杜绝双重否定。"
            },
            {
              title: "L24 难点②｜可分短语动词遇代词 it 必须夹中间",
              quote: "I had taken it off earlier; now I put it on again",
              explain: "take off / put on 遇代词 it / them 时必须夹在中间（taken it off / put it on），绝不说 *put on it。"
            },
            {
              title: "L24 难点③｜单复数所有格 + Everybody 永远配单数",
              quote: "the manager's office / visitors' property / Everybody in our hotel is ready",
              explain: "单数名词加 's，规则 -s 复数直接加撇号 '；everybody / everyone / everything 语法上永远当单数配 is。"
            }
          ]
        },
        {
          act: 5,
          audioId: "Cycle02-act5",
          lesson: "L25 Do the English speak English?",
          deckId: "Day010-L25",
          title: "Act 5: Do the English Speak English?",
          titleZh: "第五幕：英国人讲的是英语吗？",
          grammarTag: "L25 Unit 2 开篇 · 并列句与关联连词四大金刚 · neither...nor 防双重否定 · the English vs English",
          targetWords: [
            "accent", "pronounce", "fluent", "vocabulary", "barrier", "confuse", "translate", "interpret", "convey", "context",
            "destination", "depart", "encounter", "familiar", "diverse", "background", "interact", "adapt", "adjust", "overcome"
          ],
          paragraphs: [
            {
              en: "On the last day of my trip, I arrived in London at last. My train was ready to depart for my next destination, and I did not know the way to the right platform, so I asked a friendly porter for help. I tried to speak fluent English and used my best vocabulary to convey my question. I not only spoke very carefully, but tried to pronounce every word clearly as well! However, my words seemed to confuse him, and he answered me with a special local accent. He spoke neither slowly nor clearly, so I could not interpret a single sentence at first. In that busy context, I felt a big language barrier between us. I stopped trying to translate every word in my mind, and instead I watched his kind smile and hand signs.",
              zh: "旅程的最后一天，我终于抵达了伦敦。我的火车正准备出发前往下一个目的地，我不知道去正确站台的路，便向一位友善的搬运工求助。我试着说一口流利的英语，并使出我最好的词汇去传达问题。我不仅说得非常仔细，而且努力把每个词都发音清晰！然而，我的话似乎让他很困惑，他带着浓重的当地口音回答了我。他说得既不慢也不清楚，所以我一开始一句也没法理解。在那个繁忙的语境里，我感到我们之间隔着一道巨大的语言障碍。我不再试着在脑海里逐个翻译单词，转而观察他善意的微笑和手势。"
            },
            {
              en: "Travelling abroad means you will often encounter habits and voices that are not familiar to you. London is full of diverse people, and every visitor brings a different background to the city. Standing at the station, I told myself that I could either stay silent by myself or go out and interact with both local people and visitors from other countries! Slowly, I learned to adapt to the local speed and adjust my listening to different ways of speaking. With regular practice, anyone can overcome early issues. Before my train left, I laughed at the famous joke: in England, the English understand each other well, while English is an exciting language that brings the whole world together!",
              zh: "出国旅行意味着你常常会遇到对你来说并不熟悉的习惯和口音。伦敦汇聚了多元的人群，每位游客都给这座城市带来不同的背景。站在车站里，我告诉自己：我要么独自保持沉默，要么走出去和当地人以及各国游客都互动交流！渐渐地，我学会了适应当地的语速，也调整自己的听力去跟上不同的表达方式。只要保持规律练习，任何人都能克服初期的难题。火车开动前，我想起那个著名的笑话不禁笑出声来：在英国，英国人彼此都能听懂对方，而英语是一门把全世界联结在一起的迷人语言！"
            }
          ],
          grammarNotes: [
            {
              title: "L25 核心①｜not only ... but ... as well 与省略重复主语",
              quote: "I not only spoke very carefully, but tried to pronounce every word clearly as well!",
              explain: "前后连接结构对等的动词短语，且共享主语 I 时后半句省去重复主语，句子凝练高级。"
            },
            {
              title: "L25 核心②｜neither ... nor ... 严禁双重否定",
              quote: "He spoke neither slowly nor clearly, so I could not interpret a single sentence at first.",
              explain: "neither ... nor 自带否定含义，谓语必须用肯定形式（spoke），绝不能写成 *did not speak neither...。"
            },
            {
              title: "L25 核心③｜either ... or & both ... and 成分严格对等",
              quote: "either stay silent by myself or go out and interact with both local people and visitors from other countries",
              explain: "either/or 连接两个原形动词短语（共享 could）；both/and 连接两个名词短语。"
            },
            {
              title: "L25 考点④｜the English（复数）vs English（不可数单数）",
              quote: "the English understand each other well, while English is an exciting language",
              explain: "加 the 指「英国人这一群体」永远配复数动词（understand）；光杆指「英语这门语言」不可数永远配单数动词（is）！"
            }
          ]
        }
      ]
    }
  ]
};
