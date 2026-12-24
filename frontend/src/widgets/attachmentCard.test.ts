import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RlAttachmentCard from 'rela-components/components/task/RlAttachmentCard.vue'
import { attachmentKind } from 'rela-components/components/task/attachmentKind'

describe('RlAttachmentCard', () => {
  it('is a download link when it has an href', () => {
    const w = mount(RlAttachmentCard, {
      props: { attachment: { id: 'a', name: 'Plan.pdf', kind: 'pdf', href: '/files/a' } },
    })
    const link = w.find('a')
    expect(link.attributes('href')).toBe('/files/a')
    expect(link.attributes('download')).toBe('Plan.pdf')
    expect(link.text().replace(/\s/g, ' ')).toBe('Download Plan.pdf')
    expect(w.find('.rl-attachment-card__main').attributes('title')).toBe('Plan.pdf')
    expect(w.text()).toContain('PDF · Download')
  })

  it('shows a file name as text, never as markup', () => {
    const name = '<img src=x onerror=alert(1)>.pdf'
    const w = mount(RlAttachmentCard, {
      props: { attachment: { id: 'a', name, kind: 'pdf', href: '/files/a' } },
    })
    expect(w.find('.rl-attachment-card__name').text()).toBe(name)
    expect(w.find('img').exists()).toBe(false)
  })

  it('has nothing to press when static', () => {
    const w = mount(RlAttachmentCard, {
      props: { attachment: { id: 'a', name: 'Plan.pdf', kind: 'pdf' }, static: true },
    })
    expect(w.find('button, a').exists()).toBe(false)
  })

  it('is a button that emits click without an href', async () => {
    const attachment = { id: 'a', name: 'Plan.pdf', kind: 'pdf' as const }
    const w = mount(RlAttachmentCard, { props: { attachment } })
    await w.find('button.rl-attachment-card__main').trigger('click')
    expect(w.emitted('click')).toEqual([[attachment]])
  })

  it('offers remove only when removable, outside the link', async () => {
    const attachment = { id: 'a', name: 'Plan.pdf', kind: 'pdf' as const, href: '/files/a' }
    const plain = mount(RlAttachmentCard, { props: { attachment } })
    expect(plain.find('.rl-attachment-card__remove').exists()).toBe(false)

    const w = mount(RlAttachmentCard, { props: { attachment, removable: true } })
    const remove = w.find('.rl-attachment-card__remove')
    expect(remove.attributes('aria-label')).toBe('Remove Plan.pdf')
    expect(w.find('a .rl-attachment-card__remove').exists()).toBe(false)
    await remove.trigger('click')
    expect(w.emitted('remove')).toEqual([[attachment]])
  })

  it('draws a symbol for every kind, hidden from screen readers', () => {
    const kinds = ['pdf', 'doc', 'sheet', 'image', 'text', 'archive', 'other'] as const
    for (const kind of kinds) {
      const w = mount(RlAttachmentCard, { props: { attachment: { id: 'a', name: 'x', kind } } })
      const svg = w.find(`.rl-attachment-card__icon--${kind} svg`)
      expect(svg.attributes('aria-hidden')).toBe('true')
      expect(svg.find('.rl-attachment-card__symbol').attributes('d')).toBeTruthy()
    }
  })

  it('shows a preview in place of the kind icon', () => {
    const w = mount(RlAttachmentCard, {
      props: { attachment: { id: 'a', name: 'shot.png', kind: 'image', preview: '/thumb' } },
    })
    expect(w.find('img.rl-attachment-card__preview').attributes('src')).toBe('/thumb')
  })
})

describe('attachmentKind', () => {
  it.each([
    ['report.pdf', undefined, 'pdf'],
    ['scan', 'application/pdf', 'pdf'],
    ['photo.bin', 'image/png', 'image'],
    [
      'Notes.DOCX',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'doc',
    ],
    ['budget.xlsx', undefined, 'sheet'],
    ['archive.zip', 'application/zip', 'archive'],
    ['notes.txt', 'text/plain', 'text'],
    ['data.bin', undefined, 'other'],
    ['x.constructor', undefined, 'other'],
    ['README', undefined, 'other'],
  ])('%s (%s) is %s', (name, type, kind) => {
    expect(attachmentKind(name, type)).toBe(kind)
  })
})
