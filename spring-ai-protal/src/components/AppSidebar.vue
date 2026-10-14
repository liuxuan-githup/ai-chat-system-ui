<template>
  <aside class="app-sidebar" :class="{ 'is-collapsed': collapsed }">
    <div class="sidebar-head">
      <span v-if="!collapsed" class="group-label">我的应用</span>
      <button
        class="collapse-btn"
        type="button"
        :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
        @click="emit('update:collapsed', !collapsed)"
      >
        <ChevronLeftIcon class="icon" :class="{ 'rotated': collapsed }" />
      </button>
    </div>

    <nav class="sidebar-nav">
      <button
        v-for="app in aiApps"
        :key="app.id"
        type="button"
        class="app-item"
        :class="{ 'active': isActive(app) }"
        :title="collapsed ? app.title : ''"
        @click="selectApp(app)"
      >
        <span class="app-icon" :style="{ color: app.color }">
          <component :is="app.icon" class="icon" />
        </span>
        <span v-if="!collapsed" class="app-text">
          <span class="app-name">{{ app.title }}</span>
          <span class="app-desc">{{ app.description }}</span>
        </span>
      </button>
    </nav>

    <div class="sidebar-foot">
      <button type="button" class="home-item" :class="{ 'active': route.path === '/' && !route.query.app }" @click="goHome" :title="collapsed ? '回到首页' : ''">
        <HomeIcon class="icon" />
        <span v-if="!collapsed">回到首页</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeftIcon, HomeIcon } from '@heroicons/vue/24/outline'
import { aiApps } from '../config/apps'

const props = defineProps({
  collapsed: { type: Boolean, default: false }
})
const emit = defineEmits(['update:collapsed'])

const route = useRoute()
const router = useRouter()

const isActive = (app) => {
  if (route.path === '/') return route.query.app === app.id
  return route.path === app.route
}

const selectApp = (app) => {
  // 在首页时先在右侧预览该应用，再点“进入应用”跳转；其他页面直接切换
  if (route.path === '/') {
    router.push({ path: '/', query: { app: app.id } })
  } else {
    router.push(app.route)
  }
}

const goHome = () => {
  router.push('/')
}
</script>

<style scoped lang="scss">
.app-sidebar {
  position: fixed;
  top: 64px;
  left: 0;
  bottom: 0;
  width: var(--sidebar-width);
  z-index: 40;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-right: 1px solid var(--border);
  transition: width 0.25s ease, background 0.25s ease;
  overflow: hidden;

  .sidebar-head {
    flex-shrink: 0;
    height: 52px;
    padding: 0 0.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;

    .group-label {
      font-size: 0.8rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      color: var(--text-color);
      opacity: 0.55;
      white-space: nowrap;
    }

    .collapse-btn {
      width: 32px;
      height: 32px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--text-color);
      cursor: pointer;
      opacity: 0.7;
      transition: background 0.2s, opacity 0.2s;

      &:hover {
        background: var(--hover-bg);
        opacity: 1;
      }

      .icon {
        width: 18px;
        height: 18px;
        transition: transform 0.25s ease;
      }

      .icon.rotated {
        transform: rotate(180deg);
      }
    }
  }

  &.is-collapsed .sidebar-head {
    justify-content: center;
    padding: 0;
  }

  .sidebar-nav {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 0.25rem 0.5rem 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;

    &::-webkit-scrollbar {
      width: 4px;
    }
    &::-webkit-scrollbar-thumb {
      background: var(--border);
      border-radius: 2px;
    }
  }

  .app-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0.6rem;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: var(--text-color);
    cursor: pointer;
    text-align: left;
    transition: background 0.18s ease, color 0.18s ease;

    &:hover {
      background: var(--hover-bg);
    }

    &.active {
      background: var(--active-bg);

      .app-name {
        color: var(--primary);
        font-weight: 600;
      }
    }

    .app-icon {
      flex-shrink: 0;
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 9px;
      background: var(--hover-bg);

      .icon {
        width: 18px;
        height: 18px;
      }
    }

    .app-text {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;

      .app-name {
        font-size: 0.9rem;
        font-weight: 500;
        white-space: nowrap;
      }

      .app-desc {
        font-size: 0.72rem;
        line-height: 1.3;
        opacity: 0.6;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  &.is-collapsed .app-item {
    justify-content: center;
    padding: 0.6rem 0;
  }

  .sidebar-foot {
    flex-shrink: 0;
    padding: 0.5rem;
    border-top: 1px solid var(--border);

    .home-item {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.6rem;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--text-color);
      font-size: 0.88rem;
      cursor: pointer;
      transition: background 0.18s ease, color 0.18s ease;

      &:hover {
        background: var(--hover-bg);
      }

      &.active {
        color: var(--primary);
        background: var(--active-bg);
      }

      .icon {
        width: 18px;
        height: 18px;
        flex-shrink: 0;
      }
    }
  }

  &.is-collapsed .home-item {
    justify-content: center;
  }
}
</style>
