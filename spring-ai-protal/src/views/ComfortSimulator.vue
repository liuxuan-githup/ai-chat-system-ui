<template>
  <div class="comfort-simulator" :class="{ 'dark': isDark }">
    <div class="placeholder">
      <HeartIcon class="icon" />
      <h1>初级程序员面试官</h1>
      <p>请从首页进入「初级程序员面试官」开始模拟面试</p>
      <router-link to="/interview" class="cta">开始面试</router-link>
    </div>
  </div>
</template>

<script setup>
import { useDark } from '@vueuse/core'
import { HeartIcon } from '@heroicons/vue/24/outline'
const isDark = useDark()
</script>

<style scoped lang="scss">
.comfort-simulator {
  min-height: calc(100vh - var(--navbar-height));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
  background: var(--bg-color);
}

.placeholder {
  text-align: center;
  max-width: 400px;
  padding: 2.5rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);

  .icon {
    width: 4rem;
    height: 4rem;
    color: var(--primary);
    margin-bottom: 1rem;
    opacity: 0.9;
  }

  h1 {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text-color);
    margin-bottom: 0.5rem;
  }

  p {
    font-size: 0.95rem;
    color: var(--text-color);
    opacity: 0.8;
    margin-bottom: 1.5rem;
  }

  .cta {
    display: inline-block;
    padding: 0.65rem 1.5rem;
    background: var(--primary);
    color: white;
    border-radius: 10px;
    font-weight: 500;
    transition: background 0.2s;

    &:hover {
      background: var(--primary-hover);
    }
  }
}
</style>
