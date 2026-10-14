<template>
  <div class="home" :class="{ 'dark': isDark }">
    <div class="home-inner">
      <!-- 右侧：选中应用后的详情与示例问题 -->
      <section v-if="activeApp" class="panel">
        <div class="panel-head">
          <div class="panel-icon" :style="{ background: activeApp.color + '1f', color: activeApp.color }">
            <component :is="activeApp.icon" class="icon" />
          </div>
          <div class="panel-meta">
            <h1>{{ activeApp.title }}</h1>
            <p>{{ activeApp.description }}</p>
          </div>
          <button class="enter-btn" type="button" @click="enterApp(activeApp)">
            进入应用
            <ArrowRightIcon class="icon" />
          </button>
        </div>

        <div class="samples">
          <h2>试试这样问</h2>
          <div class="sample-list">
            <button
              v-for="q in activeApp.samples"
              :key="q"
              class="sample-item"
              type="button"
              @click="ask(activeApp, q)"
            >
              <span class="sample-text">{{ q }}</span>
              <ArrowRightIcon class="arrow" />
            </button>
          </div>
        </div>
      </section>

      <!-- 右侧：默认欢迎页（DeepSeek 风格） -->
      <section v-else class="welcome">
        <h1 class="greeting">有什么可以帮您？</h1>
        <p class="greeting-sub">从左侧选择一个应用，或直接在这里输入问题</p>

        <div class="composer">
          <textarea
            v-model="input"
            rows="1"
            placeholder="给 AI 发送消息，Enter 发送，Shift + Enter 换行"
            @keydown.enter.exact.prevent="submitHome"
          ></textarea>
          <button class="send-btn" type="button" :disabled="!input.trim()" @click="submitHome">
            <PaperAirplaneIcon class="icon" />
          </button>
        </div>

        <div class="hot">
          <h2>大家都在问</h2>
          <div class="chips">
            <button
              v-for="item in hotQuestions"
              :key="item.q"
              class="chip"
              type="button"
              @click="ask(item.app, item.q)"
            >
              {{ item.q }}
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDark } from '@vueuse/core'
import { ArrowRightIcon, PaperAirplaneIcon } from '@heroicons/vue/24/outline'
import { aiApps, getAppById } from '../config/apps'

const isDark = useDark()
const route = useRoute()
const router = useRouter()

const input = ref('')

const activeApp = computed(() => {
  const id = route.query.app
  return id ? getAppById(String(id)) : null
})

// 首页切换应用时清空输入
watch(activeApp, () => {
  input.value = ''
})

const enterApp = (app) => {
  router.push(app.route)
}

const ask = (app, q) => {
  if (app.id === 'ai-chat') {
    router.push({ path: '/ai-chat', query: { q } })
  } else {
    router.push(app.route)
  }
}

const submitHome = () => {
  const text = input.value.trim()
  if (!text) return
  input.value = ''
  router.push({ path: '/ai-chat', query: { q: text } })
}

const hotQuestions = computed(() =>
  aiApps.map((app) => ({ app, q: app.samples[0] }))
)
</script>

<style scoped lang="scss">
.home {
  min-height: calc(100vh - var(--navbar-height));
  background: var(--bg-color);
  padding: 3rem 1.5rem 4rem;
  transition: background 0.3s ease;

  .home-inner {
    max-width: 820px;
    margin: 0 auto;
  }
}

/* ---------- 欢迎页（DeepSeek 风格） ---------- */
.welcome {
  .greeting {
    text-align: center;
    font-size: 2.1rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--text-color);
    margin-bottom: 0.6rem;
  }

  .greeting-sub {
    text-align: center;
    font-size: 0.95rem;
    color: var(--text-color);
    opacity: 0.6;
    margin-bottom: 2.25rem;
  }

  .composer {
    display: flex;
    align-items: flex-end;
    gap: 0.75rem;
    padding: 0.9rem 1rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
    transition: border-color 0.2s, box-shadow 0.2s;

    &:focus-within {
      border-color: var(--primary);
      box-shadow: 0 6px 22px rgba(0, 0, 0, 0.07);
    }

    textarea {
      flex: 1;
      border: none;
      outline: none;
      resize: none;
      max-height: 160px;
      font: inherit;
      font-size: 0.95rem;
      line-height: 1.6;
      color: var(--text-color);
      background: transparent;
    }

    .send-btn {
      flex-shrink: 0;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      border-radius: 50%;
      background: var(--primary);
      color: #fff;
      cursor: pointer;
      transition: opacity 0.2s, transform 0.2s;

      &:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }

      &:not(:disabled):hover {
        transform: scale(1.05);
      }

      .icon {
        width: 18px;
        height: 18px;
      }
    }
  }

  .dark .composer {
    box-shadow: none;
  }

  .hot {
    margin-top: 2.25rem;

    h2 {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-color);
      opacity: 0.6;
      margin-bottom: 0.9rem;
    }

    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }

    .chip {
      padding: 0.5rem 0.9rem;
      font-size: 0.85rem;
      color: var(--text-color);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      cursor: pointer;
      transition: border-color 0.2s, color 0.2s, transform 0.15s;

      &:hover {
        color: var(--primary);
        border-color: var(--primary);
        transform: translateY(-1px);
      }
    }
  }
}

/* ---------- 选中应用面板 ---------- */
.panel {
  .panel-head {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem 1.5rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);

    .panel-icon {
      flex-shrink: 0;
      width: 52px;
      height: 52px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 14px;

      .icon {
        width: 26px;
        height: 26px;
      }
    }

    .panel-meta {
      min-width: 0;
      flex: 1;

      h1 {
        font-size: 1.25rem;
        font-weight: 600;
        color: var(--text-color);
        margin-bottom: 0.25rem;
      }

      p {
        font-size: 0.88rem;
        color: var(--text-color);
        opacity: 0.65;
        line-height: 1.5;
      }
    }

    .enter-btn {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.55rem 1rem;
      font-size: 0.88rem;
      color: #fff;
      background: var(--primary);
      border: none;
      border-radius: 999px;
      cursor: pointer;
      transition: transform 0.15s, opacity 0.2s;

      &:hover {
        transform: translateY(-1px);
        opacity: 0.92;
      }

      .icon {
        width: 16px;
        height: 16px;
      }
    }
  }

  .samples {
    margin-top: 1.5rem;

    h2 {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--text-color);
      opacity: 0.6;
      margin-bottom: 0.9rem;
    }

    .sample-list {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .sample-item {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 1.1rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      color: var(--text-color);
      font-size: 0.92rem;
      text-align: left;
      cursor: pointer;
      transition: border-color 0.2s, transform 0.15s, box-shadow 0.2s;

      &:hover {
        border-color: var(--primary);
        transform: translateX(3px);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
      }

      .arrow {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        opacity: 0.35;
      }

      &:hover .arrow {
        opacity: 1;
        color: var(--primary);
      }
    }
  }
}

@media (max-width: 768px) {
  .home {
    padding: 2rem 1rem 3rem;

    .welcome .greeting {
      font-size: 1.7rem;
    }

    .panel .panel-head {
      flex-wrap: wrap;

      .enter-btn {
        width: 100%;
        justify-content: center;
      }
    }
  }
}
</style>
