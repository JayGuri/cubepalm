import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageFrame } from '../pages/PageFrame'
import { FaceMark } from '../pages/faces'

// What happens to your camera and your data. Everything said here is either enforced by the
// headers in vercel.json or can be read in the code; keep it that way when either changes.

const LINK = 'text-fg underline decoration-white/40 underline-offset-4 hover:decoration-white'

export function Privacy() {
  return (
    <PageFrame>
      <div className="mt-10 flex items-center gap-4 sm:mt-12">
        <FaceMark />
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Privacy</h1>
      </div>
      <p className="mt-3 text-lg text-fg-muted">Your camera and your data stay on your device. There is no account, no tracking and no advertising.</p>

      <div className="mt-8 space-y-8 leading-relaxed text-fg-muted">
        <Part title="Your camera">
          <p>
            The camera is off until you choose Hands or start a recording of your hand signs, and your browser asks you first. Each frame is read on your device to find the
            position of your hands, then dropped. No picture or video is saved, and none is sent.
          </p>
          <p>Switch back to Mouse or Touch, or leave the page, and the camera turns off.</p>
        </Part>

        <Part title="What is remembered">
          <p>
            Your browser keeps your settings, finished lessons, solve in progress, best times, recent scrambles, and a log of when and how you turned the cube. It is all in
            this browser on this device, and it never leaves it.
          </p>
          <p>
            You can clear your progress in{' '}
            <Link to="/settings" className={LINK}>
              Settings
            </Link>{' '}
            and your numbers on the{' '}
            <Link to="/stats" className={LINK}>
              stats page
            </Link>
            . Clearing this site&rsquo;s data in your browser removes everything.
          </p>
        </Part>

        <Part title="Hand recordings">
          <p>
            If you choose to help by recording your hand signs, you get a file with the positions of 21 points on each hand. It holds no picture. It goes nowhere unless you
            send it to someone yourself.
          </p>
        </Part>

        <Part title="The web host">
          <p>
            The site&rsquo;s files are served by Vercel. Like any web host, it sees the ordinary details of each request, such as your IP address and browser. CubePalm adds no
            analytics on top of that.
          </p>
        </Part>

        <Part title="Check it yourself">
          <p>
            The site tells your browser to block connections to any other address, so a page here could not send your picture to another site even by mistake. Open your
            browser&rsquo;s network panel while you play and you will see only this site&rsquo;s own files. Or turn off your connection after the first visit: the cube still
            works.
          </p>
          <p>
            The{' '}
            <a href="https://github.com/JayGuri/cubepalm" target="_blank" rel="noreferrer" className={LINK}>
              source code
            </a>{' '}
            is open, and{' '}
            <a href="https://github.com/JayGuri/cubepalm/blob/main/SECURITY.md" target="_blank" rel="noreferrer" className={LINK}>
              security problems can be reported privately
            </a>
            .
          </p>
        </Part>
      </div>
    </PageFrame>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-bold text-fg">{title}</h2>
      {children}
    </section>
  )
}
