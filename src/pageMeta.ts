import { lessonById, LESSONS } from './core/academy/lessons.ts'

// Every page says what it is. The cube screens are drawn on a canvas, which a
// search engine cannot read, so the title and description are what it has to go
// on -- and each lesson being its own page with its own words is how a search
// for "how to solve the white cross" can find the right one.

export const SITE = 'https://cubepalm.vercel.app'

export interface PageMeta {
  title: string
  description: string
  /** The one address this page should be known by. */
  canonical: string
  /** True for an address with no page: search engines are asked to leave it out. */
  noindex?: boolean
  /** The picture a shared link shows; the home page's when there is none of its own. */
  image?: string
}

/** Every address with a page. The build writes an HTML file for each, so a shared link has its own preview. */
export const PAGES = ['/', '/learn', ...LESSONS.map((l) => `/learn/${l.id}`), '/play/cube3', '/play/mirror', '/how', '/settings', '/stats', '/record', '/privacy']

const HOME: PageMeta = {
  title: "CubePalm: online Rubik's Cube you solve with hand gestures",
  description:
    "CubePalm is a free online Rubik's Cube and Mirror Cube you turn with hand gestures, with a step-by-step solver and lessons. Your webcam reads finger signs and nothing leaves your device.",
  canonical: `${SITE}/`,
}

export function pageMeta(pathname: string): PageMeta {
  const path = pathname.replace(/\/+$/, '') || '/'
  const at = (p: string) => `${SITE}${p}`

  if (path === '/learn') {
    return {
      title: "Learn to solve a Rubik's Cube: 8 short lessons | CubePalm",
      description:
        "Learn to solve a 3x3 Rubik's Cube one layer at a time. Eight short lessons with practice positions and a button that shows each move on the cube.",
      canonical: at('/learn'),
      image: '/og/learn.png',
    }
  }
  if (path.startsWith('/learn/')) {
    const lesson = lessonById(path.slice('/learn/'.length))
    if (lesson) {
      const number = LESSONS.findIndex((l) => l.id === lesson.id) + 1
      return {
        title: `${lesson.title}: Rubik's Cube lesson ${number} of ${LESSONS.length} | CubePalm`,
        description: `${lesson.blurb} ${lesson.goalText}`.slice(0, 300),
        canonical: at(path),
        image: '/og/learn.png',
      }
    }
  }
  if (path === '/play/cube3') {
    return {
      title: 'Online 3x3 Rubik\'s Cube with hand gestures and a solver | CubePalm',
      description:
        "Play a 3x3 Rubik's Cube in your browser. Drag it, use the keyboard, or turn layers with finger signs at your webcam. Scramble it, then solve it yourself or ask for the next move.",
      canonical: at(path),
      image: '/og/cube3.png',
    }
  }
  if (path === '/play/mirror') {
    return {
      title: 'Online Mirror Cube simulator: solve it by shape | CubePalm',
      description:
        'A Mirror Cube in your browser: one colour, blocks of uneven sizes, solved when the shape is a clean cube again. Turn it with the mouse, keyboard or hand gestures.',
      canonical: at(path),
      image: '/og/mirror.png',
    }
  }
  if (path === '/stats') {
    return { title: 'Your solves and averages | CubePalm', description: 'Your own numbers, kept on your device: solve times with averages of 5 and 12, and how fast and accurately you turn the cube with each input method.', canonical: at('/stats') }
  }
  if (path === '/record') {
    return { title: 'Record your hand signs | CubePalm', description: 'Record the landmarks of your hands making each sign, to help measure how well CubePalm reads them. No pictures are kept and nothing is sent.', canonical: at('/record') }
  }
  if (path === '/how') {
    return {
      title: "How it works: the maths, the hand tracking and the solver | CubePalm",
      description:
        "How a webcam reads a finger sign, why a Rubik's Cube has 43 quintillion positions, and how a two-phase search finds a short solution and proves when it is the shortest. Interactive, with measured results.",
      canonical: at('/how'),
      image: '/og/how.png',
    }
  }
  if (path === '/privacy') {
    return {
      title: 'Privacy: your camera and your data stay with you | CubePalm',
      description:
        'What CubePalm does with your camera and your data: the picture is read on your own device and never recorded or sent, there are no accounts or trackers, and how to check that for yourself.',
      canonical: at('/privacy'),
    }
  }
  if (path === '/settings') {
    return { title: 'Settings | CubePalm', description: HOME.description, canonical: at('/settings') }
  }
  if (path === '/') return HOME
  return { ...HOME, title: 'Page not found | CubePalm', noindex: true }
}

/** Writes a page's meta into the document head: the title, the description and the canonical link. */
export function applyPageMeta(meta: PageMeta): void {
  document.title = meta.title
  const ensure = <T extends HTMLElement>(selector: string, create: () => T): T => {
    let el = document.head.querySelector<T>(selector)
    if (!el) {
      el = create()
      document.head.appendChild(el)
    }
    return el
  }
  ensure('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' })).setAttribute(
    'content',
    meta.description,
  )
  ensure('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' })).setAttribute('href', meta.canonical)
  const robots = document.head.querySelector('meta[name="robots"]')
  if (meta.noindex) (robots ?? ensure('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' }))).setAttribute('content', 'noindex')
  else robots?.remove()
}
