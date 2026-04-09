<template>
  <div class="home" :class="{ 'dark': isDark }">
    <div class="container">
      <h1 class="title">AI 应用中心</h1>
      <p class="subtitle">选择下方应用开始使用</p>
      <div class="cards-grid">
        <router-link
          v-for="(app, i) in aiApps"
          :key="app.id"
          :to="app.route"
          class="card"
          :style="{ animationDelay: `${i * 0.08}s` }"
        >
          <div class="card-content">
            <div class="icon-wrap">
              <component :is="app.icon" class="icon" :class="app.iconClass" />
            </div>
            <h2>{{ app.title }}</h2>
            <p>{{ app.description }}</p>
          </div>
        </router-link>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useDark } from '@vueuse/core'
import {
  ChatBubbleLeftRightIcon,
  HeartIcon,
  UserGroupIcon,
  DocumentTextIcon
} from '@heroicons/vue/24/outline'

const isDark = useDark()

const aiApps = ref([
  {
    id: 1,
    title: 'AI 聊天',
    description: '多模态对话机器人，支持图片、音频等',
    route: '/ai-chat',
    icon: ChatBubbleLeftRightIcon
  },
  {
    id: 2,
    title: '程序员面试官',
    description: '可以面试',
    route: '/game',
    icon: HeartIcon,
    iconClass: 'heart-icon'
  },
  {
    id: 3,
    title: '智能客服',
    description: '24小时在线的智能课程咨询师',
    route: '/customer-service',
    icon: UserGroupIcon
  },
  {
    id: 4,
    title: 'ChatPDF',
    description: '打造你的个人知识库，与知识库自由对话',
    route: '/chat-pdf',
    icon: DocumentTextIcon
  }
])
</script>

<style scoped lang="scss">
.home {
  min-height: calc(100vh - 56px);
  padding: 2.5rem 1.5rem;
  background: var(--bg-color);
  transition: background 0.3s ease;

  .container {
    max-width: 1200px;
    margin: 0 auto;
  }

  .title {
    text-align: center;
    font-size: 2.25rem;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: var(--text-color);
    margin-bottom: 0.5rem;
  }

  .subtitle {
    text-align: center;
    font-size: 1rem;
    color: var(--text-color);
    opacity: 0.7;
    margin-bottom: 2.5rem;
  }

  .cards-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.25rem;
    justify-items: center;

    @media (min-width: 640px) {
      grid-template-columns: repeat(2, 1fr);
    }

    @media (min-width: 1024px) {
      grid-template-columns: repeat(4, 1fr);
      gap: 1.5rem;
    }
  }

  .card {
    width: 100%;
    max-width: 280px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 1.75rem;
    text-decoration: none;
    color: var(--text-color);
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    animation: cardIn 0.5s ease backwards;

    &:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.08);
      border-color: rgba(180, 83, 9, 0.25);
    }

    .dark &:hover {
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.3);
      border-color: rgba(245, 158, 11, 0.3);
    }

    .card-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }

    .icon-wrap {
      width: 56px;
      height: 56px;
      border-radius: 14px;
      background: rgba(180, 83, 9, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1.25rem;
      transition: background 0.2s;
    }

    .dark .icon-wrap {
      background: rgba(245, 158, 11, 0.15);
    }

    .icon {
      width: 28px;
      height: 28px;
      color: var(--primary);
    }

    .heart-icon {
      color: #dc2626;
      animation: pulse 1.8s ease-in-out infinite;
    }

    h2 {
      font-size: 1.2rem;
      font-weight: 600;
      margin-bottom: 0.4rem;
      color: var(--text-color);
    }

    p {
      font-size: 0.9rem;
      line-height: 1.5;
      opacity: 0.8;
      color: var(--text-color);
    }
  }
}

@keyframes cardIn {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.08); }
}

@media (max-width: 768px) {
  .home {
    padding: 1.5rem 1rem;

    .title {
      font-size: 1.85rem;
    }

    .card {
      max-width: 100%;
    }
  }
}
</style>
