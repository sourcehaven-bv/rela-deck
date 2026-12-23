import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createWebHistory } from 'vue-router'
import Sidebar from './Sidebar.vue'
import { useSchemaStore } from '@/stores/schema'

async function logo(uploaded: string | null) {
  const router = createRouter({
    history: createWebHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }],
  })
  const w = mount(Sidebar, { global: { plugins: [router] } })
  useSchemaStore().setLogoUrl(uploaded)
  await flushPromises()
  const img = w.find('img.logo-img')
  const src = img.exists() ? img.attributes('src') : null
  w.unmount()
  return src
}

function configureLogo(url: string) {
  document.head.innerHTML = `<meta name="rela-app-logo" content="${url}">`
}

describe('Sidebar / logo', () => {
  afterEach(() => (document.head.innerHTML = ''))

  it('shows the configured logo without an upload', async () => {
    configureLogo('/_custom/logo.svg')
    expect(await logo(null)).toBe('/_custom/logo.svg')
  })

  it('prefers the uploaded logo', async () => {
    configureLogo('/_custom/logo.svg')
    expect(await logo('/api/v1/_theme/logo?v=1')).toContain('/_theme/logo?v=1')
  })

  it('keeps the standard mark without either', async () => {
    expect(await logo(null)).toBeNull()
  })
})
