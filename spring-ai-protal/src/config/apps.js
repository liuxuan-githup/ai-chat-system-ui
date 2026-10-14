import {
  ChatBubbleLeftRightIcon,
  HeartIcon,
  UserGroupIcon,
  DocumentTextIcon,
  BeakerIcon
} from '@heroicons/vue/24/outline'

export const aiApps = [
  {
    id: 'ai-chat',
    title: 'AI 聊天',
    description: '多模态对话机器人，支持图片、音频等',
    route: '/ai-chat',
    icon: ChatBubbleLeftRightIcon,
    color: '#b45309',
    samples: [
      '帮我总结这段代码的作用',
      '用通俗的话解释什么是向量数据库',
      '帮我写一封请假邮件',
      '给我一份 Java 后端面试复习清单'
    ]
  },
  {
    id: 'game',
    title: '程序员面试官',
    description: '模拟真实技术面试，实时给出印象分',
    route: '/game',
    icon: HeartIcon,
    color: '#dc2626',
    samples: [
      '我要面试 Java 后端初级岗位',
      '我熟悉 Spring Boot 和 MySQL',
      '模拟一次前端初级工程师面试',
      '重新开始一轮面试'
    ]
  },
  {
    id: 'customer-service',
    title: '智能客服',
    description: '24 小时在线的智能课程咨询师',
    route: '/customer-service',
    icon: UserGroupIcon,
    color: '#0f766e',
    samples: [
      '你们的课程大概多少钱？',
      '报名后可以随时退款吗？',
      '课程有效期是多久？',
      '有没有试听课程？'
    ]
  },
  {
    id: 'chat-pdf',
    title: 'ChatPDF',
    description: '打造个人知识库，与文档自由对话',
    route: '/chat-pdf',
    icon: DocumentTextIcon,
    color: '#0284c7',
    samples: [
      '上传一份 PDF 后开始问答',
      '这份文档的核心观点是什么？',
      '帮我提取文档中的关键数据',
      '用三句话总结这份文档'
    ]
  },
  {
    id: 'agent',
    title: 'Agent 智能体',
    description: '自主思考 + 工具调用，可观测执行全过程',
    route: '/agent',
    icon: BeakerIcon,
    color: '#8b5cf6',
    samples: [
      '帮我规划一次杭州三日游',
      '查询今天北京天气再决定穿什么',
      '拆解这个需求并给出实现步骤',
      '分析这份数据并给出结论'
    ]
  }
]

export const getAppById = (id) => aiApps.find((app) => app.id === id) || null

export const getAppByRoute = (path) => aiApps.find((app) => app.route === path) || null
