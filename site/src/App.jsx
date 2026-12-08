import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import Main from './Main.jsx';
import { SHEETS, DEFAULT_SHEET } from './sheets/index.js';
import { INTROS, DEFAULT_INTRO } from './intros/index.js';
import FunPage from './FunPage.jsx';
import { lineById, pageById } from './data.js';
import { navigate, reduceMotion, scrollToSection, scrollToY, stopScroll, useRoute } from './router.js';

// The intro plays on a bare visit to the home page, once per browser tab.
const sheetParam = new URLSearchParams(location.search).get('open');
const ItemSheet = SHEETS[sheetParam] || SHEETS[DEFAULT_SHEET];
const introParam = new URLSearchParams(location.search).get('intro');
const Intro = INTROS[introParam] || INTROS[DEFAULT_INTRO];
function shouldPlayIntro() {
  if (introParam && INTROS[introParam]) return true;
  if (location.hash && location.hash !== '#' && location.hash !== '#/') return false;
  if (reduceMotion()) return false;
  try { if (sessionStorage.getItem('intro-seen')) return false; sessionStorage.setItem('intro-seen', '1'); } catch { /* storage blocked */ }
  return true;
}

export default function App() {
  const route = useRoute();
  const prev = useRef(route);
  const fromMain = useRef(false);
  const closeMode = useRef('back');
  const savedScroll = useRef(null);
  const closing = useRef(false);
  const mainScroll = useRef(null);
  const savedFocus = useRef(null);
  const openedItem = useRef(null);
  const [dir, setDir] = useState(1);
  const [intro, setIntro] = useState(shouldPlayIntro);
  const endIntro = useCallback(() => setIntro(false), []);

  // A tap that starts during the intro only skips it; it must not also follow a link underneath.
  useEffect(() => {
    if (!intro) return undefined;
    let swallow = false;
    const down = () => { swallow = true; };
    const click = e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } };
    addEventListener('pointerdown', down, true);
    addEventListener('click', click, true);
    return () => {
      removeEventListener('pointerdown', down, true);
      setTimeout(() => removeEventListener('click', click, true), 500);
    };
  }, [intro]);

  // Main scrolls itself into place when it mounts (see Main.jsx); this handles moves while it is shown.
  useLayoutEffect(() => {
    const was = prev.current;
    prev.current = route;
    if (was === route) return;
    if (was.view === 'main' && route.view === 'fun') { mainScroll.current = scrollY; return; }
    if (route.view !== 'main' || was.view !== 'main') return;
    if (route.item && !was.item) {           // opening an item
      stopScroll();
      closing.current = false;
      fromMain.current = true;
      savedScroll.current = scrollY;
      savedFocus.current = document.activeElement;
      openedItem.current = route.item;
      return;
    }
    if (route.item) return;                  // moving between items
    if (was.item) {                          // closing an item
      document.documentElement.classList.remove('sheet-open');
      closing.current = false;
      if (closeMode.current === 'replace' && route.section) scrollToSection(route.section, { instant: true });
      else if (savedScroll.current == null) scrollToSection(pageById(was.item).line.id, { instant: true });
      else scrollTo(0, savedScroll.current);
      // Moved to another item with Next/Previous: come back to that item's station instead.
      if (was.item !== openedItem.current) {
        const stop = document.querySelector(`[data-anchor="${was.item}"]`);
        if (stop) {
          const r = stop.getBoundingClientRect();
          if (r.top < 90 || r.bottom > innerHeight) scrollTo(0, scrollY + r.top - innerHeight / 3);
          savedFocus.current = stop.querySelector('h3 a');
        }
      }
      const f = savedFocus.current;
      requestAnimationFrame(() => (f && document.contains(f) ? f : document.getElementById('main'))?.focus({ preventScroll: true }));
      closeMode.current = 'back';
      return;
    }
    if (route.section) scrollToSection(route.section);
    else scrollToY(0);
  }, [route]);

  // Count each view (home, an item, the Fun page). A ?ref= tag in the address shows up as the referrer.
  useEffect(() => {
    const path = route.item ? `/item/${route.item}` : route.view === 'fun' ? '/fun' : '/';
    // The counter script loads async, so wait for it (up to 10s; ad blockers stop it, which is fine).
    let tries = 0;
    const id = setInterval(() => {
      if (window.goatcounter?.count) { clearInterval(id); window.goatcounter.count({ path, title: document.title }); }
      else if (++tries > 40) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [route.item, route.view]);

  useEffect(() => {
    document.title = route.item ? `${pageById(route.item).title}, Zach Winship`
      : route.section ? `${lineById(route.section).name}, Zach Winship`
        : route.view === 'fun' ? 'Fun versions, Zach Winship' : 'Zach Winship';
  }, [route]);

  // Lock and silence the page behind an open item.
  useEffect(() => {
    document.documentElement.classList.toggle('sheet-open', !!route.item);
    const site = document.getElementById('page');
    if (site) site.inert = !!route.item;
  }, [route.item, route.view]);

  const closeItem = () => {
    if (closing.current) return;
    closing.current = true;
    if (fromMain.current) { fromMain.current = false; closeMode.current = 'back'; history.back(); }
    else { closeMode.current = 'replace'; location.replace(`#/${pageById(route.item).line.id}`); }
  };
  const goItem = (id, d) => { if (closing.current) return; setDir(d); location.replace(`#/${id}`); };
  const fade = { duration: reduceMotion() ? 0 : 0.25 };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        {route.view === 'fun' ? (
          <motion.div key="fun" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
            <FunPage fromMain={mainScroll.current != null} />
          </motion.div>
        ) : (
          <motion.div key="main" id="page" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
            <Main restoreY={mainScroll} />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {route.view === 'main' && route.item && (
          <ItemSheet key="sheet" id={route.item} dir={dir} onClose={closeItem} onGo={goItem} />
        )}
      </AnimatePresence>
      {intro && route.view === 'main' && <Intro onDone={endIntro} />}
    </MotionConfig>
  );
}
