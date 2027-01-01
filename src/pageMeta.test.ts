import { describe, expect, it } from 'vitest'
import sitemap from '../public/sitemap.xml?raw'
import { LESSONS } from './core/academy/lessons'
import { pageMeta, PAGES, SITE } from './pageMeta'

describe('page meta', () => {
  it('gives every page its own title, description and address', () => {
    const paths = ['/', '/learn', ...LESSONS.map((l) => `/learn/${l.id}`), '/play/cube3', '/play/mirror', '/settings']
    const metas = paths.map(pageMeta)
    expect(new Set(metas.map((m) => m.title)).size).toBe(paths.length)
    expect(new Set(metas.map((m) => m.canonical)).size).toBe(paths.length)
    for (const m of metas) {
      expect(m.title.length).toBeLessThanOrEqual(75)
      expect(m.description.length).toBeGreaterThan(40)
      expect(m.description.length).toBeLessThanOrEqual(300)
      expect(m.canonical.startsWith(SITE)).toBe(true)
    }
  })

  it('every page the build writes a file for has meta of its own', () => {
    for (const path of PAGES) expect(pageMeta(path), path).toMatchObject({ canonical: `${SITE}${path}` })
    for (const path of PAGES) expect(pageMeta(path).noindex, path).toBeUndefined()
  })

  it('a lesson page names the lesson and its place in the course', () => {
    const second = pageMeta('/learn/' + LESSONS[1].id)
    expect(second.title).toContain(LESSONS[1].title)
    expect(second.title).toContain(`lesson 2 of ${LESSONS.length}`)
  })

  it('an unknown address is not found and kept out of search, and a trailing slash does not matter', () => {
    expect(pageMeta('/nowhere')).toMatchObject({ title: 'Page not found | CubePalm', canonical: `${SITE}/`, noindex: true })
    expect(pageMeta('/play/nothing').noindex).toBe(true)
    expect(pageMeta('/').noindex).toBeUndefined()
    expect(pageMeta('/learn/').canonical).toBe(`${SITE}/learn`)
  })

  it('the sitemap lists exactly the pages that have meta', () => {
    const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
    for (const url of listed) expect(pageMeta(url.slice(SITE.length)).canonical).toBe(url)
    // Home and /learn, the lessons, the two puzzles, How it works, and Privacy.
    expect(listed).toHaveLength(2 + LESSONS.length + 2 + 2)
  })
})
