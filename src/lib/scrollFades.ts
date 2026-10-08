// Edge-fade affordance for horizontally scrollable areas: a soft fade on whichever
// side still has content hidden, so people can tell the row/table scrolls.
// CSS (see "scroll fades" in index.css) reads data-fade-start / data-fade-end.

const SELECTOR = [
  '.scroll-x',
  '.sidebar-inner',
  '.cal-scroller',
  '.card:has(> table)',
  '[style*="overflow-x: auto"]',
  '.stat-strip',
  '.hub-depts',
  '.an2-heat-scroll',
  '.rp-strip',
].join(',')

// Vertical scrollers that get a "more below" cue (modals/sheets with long forms, the calendar grid).
const VERTICAL_SELECTOR = ['.modal', '.cal-scroller'].join(',')

const EDGE_TOLERANCE = 2
const tracked = new WeakSet<Element>()
const all = new Set<HTMLElement>()
let observer: ResizeObserver | null = null

function updateVertical(el: HTMLElement) {
  const max = el.scrollHeight - el.clientHeight
  const scrollable = max > EDGE_TOLERANCE && /auto|scroll/.test(getComputedStyle(el).overflowY)
  el.toggleAttribute('data-fade-top', scrollable && el.scrollTop > EDGE_TOLERANCE)
  el.toggleAttribute('data-fade-bottom', scrollable && el.scrollTop < max - EDGE_TOLERANCE)
}

function update(el: HTMLElement) {
  // The section sidebar is only a horizontal strip on phones; on desktop it is a vertical list,
  // where a few pixels of overhang (tooltips, badges) must not trigger a sideways fade.
  if (el.classList.contains('sidebar-inner') && getComputedStyle(el).flexDirection !== 'row') {
    el.removeAttribute('data-fade-start')
    el.removeAttribute('data-fade-end')
    return
  }
  const max = el.scrollWidth - el.clientWidth
  const scrollable = max > EDGE_TOLERANCE
  el.toggleAttribute('data-fade-start', scrollable && el.scrollLeft > EDGE_TOLERANCE)
  el.toggleAttribute('data-fade-end', scrollable && el.scrollLeft < max - EDGE_TOLERANCE)
}

function track(el: HTMLElement) {
  if (tracked.has(el)) return
  tracked.add(el)
  all.add(el)
  el.addEventListener('scroll', () => { update(el); if (el.matches(VERTICAL_SELECTOR)) updateVertical(el); queueLayout() }, { passive: true })
  observer?.observe(el)
  Array.from(el.children).forEach((c) => observer?.observe(c))
  update(el)
  if (el.matches(VERTICAL_SELECTOR)) updateVertical(el)
}

function scan() {
  document.querySelectorAll<HTMLElement>(`${SELECTOR},${VERTICAL_SELECTOR}`).forEach(track)
  document.querySelectorAll<HTMLElement>('[data-fade-start],[data-fade-end]').forEach(update)
  all.forEach((el) => {
    if (!el.isConnected) all.delete(el)
    else if (el.matches(VERTICAL_SELECTOR)) updateVertical(el)
  })
  queueLayout()
}

// ---- "scroll for more" buttons ------------------------------------------------------------------
// One small round button per hidden direction, floating at the edge of the scroller. They live in <body>
// (not inside the scroller) so they never disturb the page's own markup, and are positioned from each
// scroller's rect. A button hides when its scroller is off-screen or covered by something else.
type Dir = 'left' | 'right' | 'up' | 'down'
const buttons = new Map<HTMLElement, Partial<Record<Dir, HTMLButtonElement>>>()
const ARROW: Record<Dir, string> = {
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
}

function button(el: HTMLElement, dir: Dir): HTMLButtonElement {
  const entry = buttons.get(el) ?? {}
  buttons.set(el, entry)
  let b = entry[dir]
  if (!b) {
    b = document.createElement('button')
    b.type = 'button'
    b.className = 'sh-btn'
    b.setAttribute('aria-label', `Scroll ${dir}`)
    b.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${ARROW[dir]}"/></svg>`
    b.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      const amount = dir === 'left' || dir === 'right' ? el.clientWidth * 0.7 : el.clientHeight * 0.7
      el.scrollBy({ [dir === 'left' || dir === 'right' ? 'left' : 'top']: dir === 'left' || dir === 'up' ? -amount : amount, behavior: 'smooth' })
    })
    document.body.appendChild(b)
    entry[dir] = b
  }
  return b
}

function covered(el: HTMLElement, x: number, y: number): boolean {
  const hit = document.elementsFromPoint(x, y).find((n) => !n.closest('.sh-btn'))
  return !hit || !el.contains(hit)
}

function layout() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const SIZE = 28
  all.forEach((el) => {
    const wanted: Partial<Record<Dir, boolean>> = {
      left: el.hasAttribute('data-fade-start'),
      right: el.hasAttribute('data-fade-end'),
      up: el.hasAttribute('data-fade-top'),
      down: el.hasAttribute('data-fade-bottom'),
    }
    const entry = buttons.get(el)
    if (!entry && !Object.values(wanted).some(Boolean)) return
    const r = el.getBoundingClientRect()
    const top = Math.max(r.top, 56)
    const bottom = Math.min(r.bottom, vh - 84) // keep clear of the floating nav bar
    const left = Math.max(r.left, 0)
    const right = Math.min(r.right, vw)
    const inView = r.width > 0 && r.height > 0 && bottom - top > SIZE + 8 && right - left > SIZE * 2
    ;(['left', 'right', 'up', 'down'] as Dir[]).forEach((dir) => {
      const show = inView && wanted[dir]
      const b = show ? button(el, dir) : entry?.[dir]
      if (!b) return
      if (!show) {
        b.style.display = 'none'
        return
      }
      const midY = (top + bottom) / 2 - SIZE / 2
      const midX = (left + right) / 2 - SIZE / 2
      const x = dir === 'left' ? left + 6 : dir === 'right' ? right - SIZE - 6 : midX
      const y = dir === 'up' ? top + 6 : dir === 'down' ? bottom - SIZE - 6 : midY
      b.style.left = `${Math.round(x)}px`
      b.style.top = `${Math.round(y)}px`
      b.style.zIndex = el.closest('.modal-backdrop') ? '70' : '35'
      b.style.display = 'flex'
      if (covered(el, x + SIZE / 2, y + SIZE / 2)) b.style.display = 'none'
    })
  })
}

let layoutFrame = 0
function queueLayout() {
  if (layoutFrame) return
  layoutFrame = requestAnimationFrame(() => {
    layoutFrame = 0
    layout()
  })
}

export function initScrollFades() {
  if (typeof window === 'undefined' || typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver((entries) => {
    entries.forEach((e) => {
      const host = (e.target.matches(SELECTOR) ? e.target : e.target.parentElement) as HTMLElement | null
      if (host) update(host)
    })
  })

  let frame = 0
  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      scan()
    })
  }

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', schedule)
  // Page scrolling (any container) moves scrollers under the viewport, so re-place the buttons.
  window.addEventListener('scroll', queueLayout, { capture: true, passive: true })
  schedule()
}
