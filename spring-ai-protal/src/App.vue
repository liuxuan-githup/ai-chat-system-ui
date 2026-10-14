<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { useDark, useToggle } from '@vueuse/core'
import { SunIcon, MoonIcon, Bars3Icon } from '@heroicons/vue/24/outline'
import { useRouter } from 'vue-router'
import { ref } from 'vue'
import AppSidebar from './components/AppSidebar.vue'

const isDark = useDark()
const toggleDark = useToggle(isDark)
const router = useRouter()

// 左侧应用栏是否收起（窄屏默认收起）
const collapsed = ref(typeof window !== 'undefined' && window.innerWidth < 900)

// 添加全局状态来跟踪当前路由
const currentRoute = ref(router.currentRoute.value.path)

// 添加全局路由守卫
router.beforeEach((to, from, next) => {
  // 如果是从 ChatPDF 页面离开
  if (from.path === '/chat-pdf') {
    // 触发一个自定义事件，让 ChatPDF 组件知道要清理资源
    window.dispatchEvent(new CustomEvent('cleanupChatPDF'))
  }
  currentRoute.value = to.path
  next()
})
</script>

<template>
  <div class="app" :class="{ 'dark': isDark, 'sidebar-collapsed': collapsed }">
    <nav class="navbar">
      <div class="nav-left">
        <button class="menu-btn" type="button" @click="collapsed = !collapsed">
          <Bars3Icon class="icon" />
        </button>
        <router-link to="/" class="logo">AI Hub</router-link>
      </div>
      <button @click="toggleDark()" class="theme-toggle">
        <SunIcon v-if="isDark" class="icon" />
        <MoonIcon v-else class="icon" />
      </button>
    </nav>
    <div class="app-body">
      <AppSidebar v-model:collapsed="collapsed" />
      <main class="main-content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style lang="scss">
:root {
  --bg-color: #f5f5f7;
  --text-color: #2f2f2f;
  --navbar-height: 64px;
}

.dark {
  --bg-color: #1a1a1a;
  --text-color: #f2f2f2;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
    Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
  color: var(--text-color);
  background: var(--bg-color);
  min-height: 100vh;
}

.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;

  // 设计令牌
  --sidebar-width: 264px;
  --surface: #ffffff;
  --border: rgba(120, 113, 108, 0.2);
  --primary: #b45309;
  --hover-bg: rgba(0, 0, 0, 0.05);
  --active-bg: rgba(180, 83, 9, 0.1);
}

.app.sidebar-collapsed {
  --sidebar-width: 72px;
}

.app.dark {
  --surface: #1f1f1f;
  --border: rgba(255, 255, 255, 0.1);
  --primary: #f59e0b;
  --hover-bg: rgba(255, 255, 255, 0.07);
  --active-bg: rgba(245, 158, 11, 0.14);
}

.app-body {
  flex: 1;
  min-height: 0;
}

.main-content {
  margin-left: var(--sidebar-width);
  min-height: calc(100vh - var(--navbar-height));
  transition: margin-left 0.25s ease;
}

.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: var(--navbar-height);
  padding: 0 1.25rem;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 100;

  .nav-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  .menu-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 9px;
    background: transparent;
    color: var(--text-color);
    cursor: pointer;
    transition: background 0.2s;

    &:hover {
      background: var(--hover-bg);
    }

    .icon {
      width: 20px;
      height: 20px;
    }
  }

  .logo {
    font-size: 1.4rem;
    font-weight: 700;
    text-decoration: none;
    color: inherit;
    background: linear-gradient(45deg, #007CF0, #00DFD8);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .theme-toggle {
    background: none;
    border: none;
    cursor: pointer;
    padding: 0.5rem;
    border-radius: 50%;
    transition: background-color 0.3s;

    &:hover {
      background: var(--hover-bg);
    }

    .icon {
      width: 22px;
      height: 22px;
      color: var(--text-color);
    }
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 900px) {
  .app {
    --sidebar-width: 200px;
  }

  .app.sidebar-collapsed {
    --sidebar-width: 60px;
  }
}
</style>
