import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { pageMeta, PAGES, SITE, type PageMeta } from '../src/pageMeta.ts'

// The app is one page that draws them all, but whatever reads a link without running it (LinkedIn,
// WhatsApp, a search engine in a hurry) sees only the HTML. So the build writes the same HTML once
// per address, each with its own title, description and picture, and a 404.html, which the host
// answers unknown addresses with, and a real 404 status.

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function pageHtml(html: string, meta: PageMeta): string {
  const swap = (pattern: RegExp, to: string) => {
    if (!pattern.test(html)) throw new Error(`index.html has nothing matching ${pattern}`)
    html = html.replace(pattern, () => to)
  }
  const tag = (attribute: string, name: string, value: string) => swap(new RegExp(`<meta ${attribute}="${name}" content="[^"]*" ?/?>`), `<meta ${attribute}="${name}" content="${escape(value)}" />`)
  swap(/<title>[^<]*<\/title>/, `<title>${escape(meta.title)}</title>`)
  tag('name', 'description', meta.description)
  tag('property', 'og:title', meta.title.replace(/ \| CubePalm$/, ''))
  tag('property', 'og:description', meta.description)
  tag('property', 'og:url', meta.canonical)
  if (meta.image) tag('property', 'og:image', SITE + meta.image)
  swap(/<\/head>/, meta.noindex ? '  <meta name="robots" content="noindex" />\n  </head>' : `  <link rel="canonical" href="${escape(meta.canonical)}" />\n  </head>`)
  return html
}

export function pages(): Plugin {
  return {
    name: 'cubepalm-pages',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('The build made no index.html')
      const html = String(index.source)
      for (const path of PAGES) {
        if (path !== '/') this.emitFile({ type: 'asset', fileName: `${path.slice(1)}/index.html`, source: pageHtml(html, pageMeta(path)) })
      }
      this.emitFile({ type: 'asset', fileName: '404.html', source: pageHtml(html, pageMeta('/404')) })
      index.source = html.replace('</head>', () => `  <link rel="canonical" href="${SITE}/" />\n  </head>`)
    },
    // `vite preview` answers an address the way the live host does.
    configurePreviewServer(server) {
      const dist = join(server.config.root, server.config.build.outDir)
      const headers = server.config.preview.headers
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '/').split(/[?#]/)[0].replace(/\/+$/, '')
        if (path === '' || PAGES.includes(path)) req.url = `${path}/index.html`
        else if (path.includes('..') || path.includes('%') || !existsSync(join(dist, path))) {
          res.writeHead(404, { ...headers, 'Content-Type': 'text/html' } as Record<string, string>)
          res.end(readFileSync(join(dist, '404.html')))
          return
        }
        next()
      })
    },
  }
}
