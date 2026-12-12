'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { SNOWS, SKIS, ORDER, BEST, LAYERS, FOCUS, sizeFor, BASE } from '../lib/data';

const CHAPTERS = ['hero', 'collection', 'inside', 'sizing', 'pair'];
const NAV = [['collection', 'Collection'], ['inside', 'Inside'], ['sizing', 'Size'], ['pair', 'Request']];
const SKILL = ['Easier', 'Usual', 'Faster'];
const snowWords = (s) => (s === 'groomed' ? 'groomed snow' : s);

function SnowSwitch({ snow, onChange, id, big }) {
  return (
    <div className={'snow' + (big ? ' snow--big' : '')} role="radiogroup" aria-label="Snow today">
      {SNOWS.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={snow === s.id}
          className={'snow__opt' + (snow === s.id ? ' is-on' : '')}
          onClick={() => onChange(s.id)}
        >
          {snow === s.id && <motion.span layoutId={'snow-thumb-' + id} className="snow__thumb" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span className="snow__label">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

function Fit({ n }) {
  return (
    <span className="fit" aria-label={n + ' of 3'}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}

function Words({ text, className }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span className="w" aria-hidden="true" key={i}><span className="w__i">{w}</span></span>
      ))}
    </span>
  );
}

export default function Experience() {
  const canvasRef = useRef(null);
  const worldRef = useRef(null);
  const lenisRef = useRef(null);
  const secRefs = useRef({});
  const live = useRef({ chapter: 'hero', step: 0, focus: -1 });

  const [snow, setSnowState] = useState('groomed');
  const [chapter, setChapter] = useState('hero');
  const [step, setStep] = useState(0);
  const [focus, setFocus] = useState(-1);
  const [chosen, setChosen] = useState(null);
  const [height, setHeight] = useState(175);
  const [skill, setSkill] = useState(1);
  const [webgl, setWebgl] = useState(true);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [len, setLen] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const best = BEST[snow];
  const active = chosen || best;
  const viewSki = chapter === 'collection' ? ORDER[step] : chapter === 'hero' ? best : active;
  const size = useMemo(() => sizeFor(height, skill, snow, active), [height, skill, snow, active]);
  const formLen = len && SKIS[active].lengths.includes(len) ? len : size.pick;

  const setSnow = useCallback((s) => {
    setSnowState(s);
    try { localStorage.setItem('kamm3d-snow', s); } catch (e) {}
  }, []);

  /* --------------------------------------------- mount: world + scroll -- */
  useEffect(() => {
    let alive = true;
    let world = null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { const saved = localStorage.getItem('kamm3d-snow'); if (SNOWS.some((s) => s.id === saved)) setSnowState(saved); } catch (e) {}

    gsap.registerPlugin(ScrollTrigger);
    let lenis = null;
    if (!reduce && window.matchMedia('(pointer: fine)').matches) {
      lenis = new Lenis({ lerp: 0.085, smoothWheel: true, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      lenisRef.current = lenis;
    }

    function readScroll() {
      const vh = window.innerHeight, mid = vh * 0.5;
      let ch = 'hero', p = 0;
      for (const id of CHAPTERS) {
        const el = secRefs.current[id];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) {
          ch = id;
          const span = Math.max(1, r.height - vh);
          p = Math.min(1, Math.max(0, -r.top / span));
          break;
        }
      }
      return { ch, p };
    }

    const tick = (time, deltaMs) => {
      if (lenis) lenis.raf(time * 1000);
      const { ch, p } = readScroll();
      const L = live.current;
      if (ch !== L.chapter) { L.chapter = ch; setChapter(ch); }
      if (ch === 'collection') {
        const s = Math.min(3, Math.floor(p * 4));
        if (s !== L.step) { L.step = s; setStep(s); }
      }
      let f = -1;
      if (ch === 'inside') f = p < 0.42 ? -1 : Math.min(6, Math.floor(((p - 0.42) / 0.56) * 7));
      if (f !== L.focus) { L.focus = f; setFocus(f); }
      if (world) {
        world.setScroll(ch, p, { focus: f, length: L.length });
        world.frame(deltaMs / 1000);
      }
    };

    const start = async () => {
      let ok = false;
      try {
        const test = document.createElement('canvas');
        ok = !!(test.getContext('webgl2') || test.getContext('webgl'));
      } catch (e) { ok = false; }
      document.documentElement.style.setProperty('--fallback-img', `url(${BASE}/assets/world-groomed.webp)`);
      if (!ok) { setWebgl(false); document.documentElement.classList.add('no-webgl'); return; }
      try {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
        const { World } = await import('../lib/world');
        if (!alive) return;
        world = new World(canvasRef.current, { reduce, base: BASE });
        await Promise.race([world.ready, new Promise((r) => setTimeout(r, 6000))]);
        if (!alive) { world.dispose && world.dispose(); return; }
        worldRef.current = world;
        world.setSnow(live.current.snow || 'groomed', true);
        world.setModel(live.current.model || 'firn', true);
        world.frame(0.016);
        setReady(true);
      } catch (err) {
        console.error(err);
        setWebgl(false);
        document.documentElement.classList.add('no-webgl');
      }
    };
    start();
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onResize = () => { if (world) world.resize(); ScrollTrigger.refresh(); };
    window.addEventListener('resize', onResize);
    const onVis = () => { if (document.hidden) gsap.ticker.sleep(); else gsap.ticker.wake(); };
    document.addEventListener('visibilitychange', onVis);

    // Entrances: the hero words rise once, and each panel settles in as its chapter arrives.
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.hero .w__i', { yPercent: 115, duration: 1.1, ease: 'power4.out', stagger: 0.06, delay: 0.25 });
      gsap.from('.hero__foot > *', { y: 18, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.75 });
      gsap.utils.toArray('[data-enter]').forEach((el) => {
        gsap.from(el, { y: 40, autoAlpha: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el.closest('section'), start: 'top 55%', once: true } });
      });
    });

    return () => {
      alive = false;
      gsap.ticker.remove(tick);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      mm.revert();
      if (lenis) lenis.destroy();
      lenisRef.current = null;
      if (world) world.dispose();
      worldRef.current = null;
    };
  }, []);

  /* ------------------------------------------- push state to the world -- */
  useEffect(() => { live.current.snow = snow; if (worldRef.current) worldRef.current.setSnow(snow); }, [snow, ready]);
  useEffect(() => { live.current.model = viewSki; if (worldRef.current) worldRef.current.setModel(viewSki); }, [viewSki, ready]);
  useEffect(() => { live.current.length = size.inRange ? size.pick : Math.round((size.lo + size.hi) / 2); }, [size]);

  /* -------------------------------------------------------- navigation -- */
  const scrollToY = (y) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenisRef.current) lenisRef.current.scrollTo(y, { duration: 1.4 });
    else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };
  const goTo = (id, frac = 0) => {
    const el = secRefs.current[id];
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = Math.max(0, el.offsetHeight - window.innerHeight);
    scrollToY(top + span * frac + (frac ? 0 : 1));
  };
  const goStep = (i) => goTo('collection', (i + 0.5) / 4);
  const ask = (id) => { setChosen(id); setLen(null); goTo('pair'); };

  const submit = (e) => {
    e.preventDefault();
    setDone('');
    if (!form.name.trim()) { setError('Add your name.'); document.getElementById('f-name').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) { setError('Add a valid email address.'); document.getElementById('f-email').focus(); return; }
    setError('');
    setDone(`Noted: ${SKIS[active].name} at ${formLen} cm, for ${snowWords(snow)}. Thanks, ${form.name.trim().split(' ')[0]}. This is a preview, so nothing was sent.`);
  };

  const ski = SKIS[ORDER[step]];
  const chIndex = CHAPTERS.indexOf(chapter);

  return (
    <MotionConfig reducedMotion="user">
      <canvas ref={canvasRef} className={'world' + (ready ? ' is-ready' : '')} aria-hidden="true" />
      <div className="veil" data-chapter={chapter} aria-hidden="true" />

      <header className={'bar' + (chapter === 'inside' ? ' is-dark' : '') + (chapter === 'hero' ? ' in-hero' : '')}>
        <a className="bar__mark" href="#top" onClick={(e) => { e.preventDefault(); goTo('hero'); }} aria-label="KAMM, back to top">KAMM</a>
        <nav className="bar__nav" aria-label="Sections">
          {NAV.map(([id, label]) => (
            <a key={id} href={'#' + id} className={chapter === id ? 'is-on' : ''} onClick={(e) => { e.preventDefault(); goTo(id); }}>{label}</a>
          ))}
        </nav>
        <SnowSwitch snow={snow} onChange={setSnow} id="bar" />
      </header>

      <ol className="rail-dots" aria-hidden="true">
        {CHAPTERS.map((c, i) => <li key={c} className={i === chIndex ? 'is-on' : i < chIndex ? 'is-past' : ''} />)}
      </ol>

      <main id="top">
        {/* 1 · HERO */}
        <section className="hero" id="hero" ref={(el) => (secRefs.current.hero = el)}>
          <div className="stick">
            <div className="hero__copy">
              <p className="eyebrow">KAMM Ski Works · four skis, one workshop</p>
              <h1 className="hero__title"><Words text="Four skis for every kind of snow." /></h1>
            </div>
            <div className="hero__foot">
              <div className="hero__set">
                <p className="hero__q">What is the snow doing today?</p>
                <SnowSwitch snow={snow} onChange={setSnow} id="hero" big />
                <AnimatePresence mode="wait">
                  <motion.p key={snow} className="hero__line" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
                    {SNOWS.find((s) => s.id === snow).line} Today’s pair: <b>{SKIS[best].name}</b>.
                  </motion.p>
                </AnimatePresence>
              </div>
              <button type="button" className="cue" onClick={() => goTo('collection')}>
                <span>Scroll to meet the four</span><i aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* 2 · COLLECTION */}
        <section className="collection" id="collection" ref={(el) => (secRefs.current.collection = el)}>
          <div className="stick">
            <div className="panel panel--collection" data-enter>
              <div className="tabs" role="tablist" aria-label="The four skis">
                {ORDER.map((id, i) => (
                  <button key={id} type="button" role="tab" aria-selected={i === step}
                    className={'tab' + (i === step ? ' is-on' : '') + (id === best ? ' is-best' : '')}
                    onClick={() => goStep(i)}>
                    <span>{SKIS[id].no}</span>{SKIS[id].name.split(' ')[0]}
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={ski.id} className="spec"
                  initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}>
                  <img className="spec__photo" src={ski.photo} alt={ski.name + ' ski'} width="900" height="1200" />
                  <p className="spec__no">No. {ski.no} / 04 · {ski.terrain}</p>
                  <h2 className="spec__name">{ski.name}</h2>
                  {ski.id === best && <p className="badge">Best for {snowWords(snow)}</p>}
                  <p className="spec__blurb">{ski.blurb}</p>
                  <dl className="spec__dl">
                    <div><dt>Tip · waist · tail</dt><dd>{ski.tip} · {ski.waist} · {ski.tail} mm</dd></div>
                    <div><dt>Lengths</dt><dd>{ski.lengths.join(' · ')} cm</dd></div>
                    <div><dt>Profile</dt><dd>{ski.profile}</dd></div>
                    <div><dt>On {snowWords(snow)}</dt><dd><Fit n={ski.fit[snow]} /></dd></div>
                  </dl>
                  <button type="button" className="link" onClick={() => ask(ski.id)}>Ask about the {ski.name.split(' ')[0]} →</button>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* 3 · INSIDE: the ski comes apart */}
        <section className="inside" id="inside" ref={(el) => (secRefs.current.inside = el)}>
          <div className="stick">
            <div className="panel panel--inside" data-enter>
              <p className="eyebrow">Construction</p>
              <h2 className="h2">Seven layers, pressed once.</h2>
              <p className="lede">Laid up by hand, then pressed in a heated mould. Keep scrolling and the {SKIS[active].name} comes apart.</p>
              <ol className="layers">
                {LAYERS.map((l, i) => (
                  <li key={l.id} className={(i === focus ? 'is-on ' : '') + (l.for.includes(snow) ? 'is-snow' : '')}>
                    <span className="layers__n">{String(i + 1).padStart(2, '0')}</span>
                    <span className="layers__t"><b>{l.name}</b><span>{l.text}</span></span>
                  </li>
                ))}
              </ol>
              <p className="focus" aria-live="polite"><i aria-hidden="true" /> {FOCUS[snow]}</p>
            </div>
          </div>
        </section>

        {/* 4 · SIZING */}
        <section className="sizing" id="sizing" ref={(el) => (secRefs.current.sizing = el)}>
          <div className="stick">
            <form className="panel panel--sizing" data-enter onSubmit={(e) => e.preventDefault()}>
              <p className="eyebrow">Sizing</p>
              <h2 className="h2">Pick a length in ten seconds.</h2>
              <p className="lede">Between your chin and the top of your head is the usual start. Soft snow wants a little more, ice a little less. Watch the pair grow.</p>
              <label className="row" htmlFor="height"><span>Your height</span><output htmlFor="height">{height} cm</output></label>
              <input id="height" type="range" min="140" max="205" value={height} onChange={(e) => setHeight(+e.target.value)} />
              <p className="row"><span>How you ski</span></p>
              <div className="seg" role="radiogroup" aria-label="How you ski">
                {SKILL.map((s, i) => (
                  <button key={s} type="button" role="radio" aria-checked={skill === i} className={skill === i ? 'is-on' : ''} onClick={() => setSkill(i)}>{s}</button>
                ))}
              </div>
              <div className="result" aria-live="polite">
                <p className="result__range"><motion.span key={size.lo + '-' + size.hi} initial={{ opacity: 0.4, y: 6 }} animate={{ opacity: 1, y: 0 }}>{size.lo}–{size.hi}</motion.span> <small>cm</small></p>
                <p className="result__pick">
                  {size.inRange
                    ? <>For {snowWords(snow)}: <b>{SKIS[active].name} at {size.pick} cm</b></>
                    : <>Our {SKIS[active].name} lengths sit outside this range. Ask us below.</>}
                </p>
                <ul className="ticks">
                  {SKIS[active].lengths.map((l) => (
                    <li key={l} className={l === size.pick && size.inRange ? 'is-pick' : l >= size.lo && l <= size.hi ? 'is-in' : ''}>{l}</li>
                  ))}
                </ul>
              </div>
            </form>
          </div>
        </section>

        {/* 5 · REQUEST */}
        <section className="pair" id="pair" ref={(el) => (secRefs.current.pair = el)}>
          <div className="stick">
            <form className="panel panel--pair" data-enter noValidate onSubmit={submit}>
              <p className="eyebrow">Request a pair <span className="chip">Preview</span></p>
              <h2 className="h2">Find your pair.</h2>
              <div className="field"><label htmlFor="f-name">Name</label>
                <input id="f-name" autoComplete="name" value={form.name} aria-invalid={error === 'Add your name.' || undefined}
                  onChange={(e) => { setForm({ ...form, name: e.target.value }); if (error) setError(''); }} /></div>
              <div className="field"><label htmlFor="f-email">Email</label>
                <input id="f-email" type="email" autoComplete="email" value={form.email} aria-invalid={error === 'Add a valid email address.' || undefined}
                  onChange={(e) => { setForm({ ...form, email: e.target.value }); if (error) setError(''); }} /></div>
              <div className="field field--2">
                <div><label htmlFor="f-ski">Ski</label>
                  <select id="f-ski" value={active} onChange={(e) => { setChosen(e.target.value); setLen(null); }}>
                    {ORDER.map((id) => <option key={id} value={id}>{SKIS[id].name}</option>)}
                  </select></div>
                <div><label htmlFor="f-len">Length</label>
                  <select id="f-len" value={formLen} onChange={(e) => setLen(+e.target.value)}>
                    {SKIS[active].lengths.map((l) => <option key={l} value={l}>{l} cm</option>)}
                  </select></div>
              </div>
              <p className="pick">Your pick: <b>{SKIS[active].name}, {formLen} cm</b> for {snowWords(snow)}</p>
              <p className="err" role="alert">{error}</p>
              <button className="btn" type="submit">Preview my request</button>
              <p className="note">A preview page. Nothing you type leaves your browser.</p>
              <AnimatePresence>
                {done && (
                  <motion.p className="done" role="status" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>
                    {done}
                  </motion.p>
                )}
              </AnimatePresence>
            </form>
          </div>
          <footer className="foot">
            <span className="foot__mark">KAMM</span>
            <span>A concept brand. Skis, specs and the mountain are illustrative and made in code.</span>
          </footer>
        </section>
      </main>
      {!webgl && <p className="visually-hidden">3D view unavailable; showing photos instead.</p>}
    </MotionConfig>
  );
}
