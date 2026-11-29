import { STARTER_CASE_ZH, UI_COPY, type Lang } from './i18n';
import {
  DEFAULT_STATIONS,
  detectLinkPlatform,
  extractAssetVideoId,
  extractGoogleDriveId,
  formatFileSize,
  getAssetMeta,
  getFileExtensionBadge,
  loadAssetBlobUrl,
  sanitizeHttpUrl,
  STARTER_CASES,
  type ComputerStation,
  type PortfolioAssetMeta,
  type PortfolioCase,
} from './portfolio-store';

const HX = (u: string) =>
  'https://images.higgs.ai/?default=1&output=webp&url=' + encodeURIComponent(u) + '&w=2048&q=85';
const CF = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

const ASSETS = {
  deskPlate: '/assets/aistudio/image_eacbf8d5.png',
  casePlate: HX(CF + 'hf_20261111_001031_4a7c3fd9-2168-4219-9736-096a17bbb0e2.png'),
  badge:
    'https://images.higgs.ai/?default=1&output=webp&url=' +
    encodeURIComponent(CF + 'hf_20261111_001143_65c037e6-0768-4b12-9f17-17be132ce16b.png') +
    '&w=1200&q=85',
};

const GIRL_GAZE_FRAMES = [
  '/assets/aistudio/1_9ea8ae2f.png',
  '/assets/aistudio/2_9d77c586.png',
  '/assets/aistudio/3_fbc36f62.png',
  '/assets/aistudio/4_f53ece89.png',
  '/assets/aistudio/5_009a6150.png',
] as const;

const GAZE_STEP_PX = 55;
const HERO_SCROLL_MAX = GAZE_STEP_PX * (GIRL_GAZE_FRAMES.length - 1);

export interface EngineCallbacks {
  onOpenAdmin?: () => void;
  onOpenDetail?: (item: PortfolioCase) => void;
  onToggleLanguage?: () => void;
}

export interface PortfolioEngine {
  setCases: (items: PortfolioCase[]) => void;
  setStations: (items: ComputerStation[]) => void;
  setLanguage: (lang: Lang) => void;
  setModalOpen: (open: boolean) => void;
  jumpToCase: (caseId: string) => Promise<void>;
  jumpToStation: (stationId: string) => Promise<void>;
  toHero: () => Promise<void>;
  toCase: () => Promise<void>;
}

export function initPortfolioEngine(
  initialLang: Lang,
  callbacks: EngineCallbacks
): PortfolioEngine {
  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) =>
    Array.from(document.querySelectorAll<T>(s));

  const stage = $('.stage');
  const frame = $('.frame');
  const plate = $<HTMLCanvasElement>('.plate');
  const cutStack = $('.cut-stack');
  const cutFrames = $$<HTMLImageElement>('.cut-frame');
  const caseplate = $<HTMLImageElement>('.caseplate');
  const wm = $('.frame .wm');
  const scriptEl = $('.frame .script');
  const badge = $('.frame .badge');
  const hit = $('.frame .badge .hit');
  const badgeYear = $('.frame .badge .yr');
  const screenEl = $('.screen');
  const screenHit = $('.screen-hit');
  const screenExpandBtn = $<HTMLButtonElement>('.screen-expand-btn');
  const flashEl = $('.screen .flash');
  const screenStage = $('.screen-stage');

  // Finder DOM inside .screen
  const finderBackBtn = $<HTMLButtonElement>('.finder-back-btn');
  const finderBackLbl = $('.finder-back-lbl');
  const finderFwdBtn = $<HTMLButtonElement>('.finder-fwd-btn');
  const finderCrumb = $('.finder-crumb');
  const finderCount = $('.finder-count');
  const finderShell = $('.finder-shell');
  const finderSideStationsHdr = $('.finder-side-stations-hdr');
  const finderSideTagsHdr = $('.finder-side-tags-hdr');
  const finderSideStations = $('.finder-side-stations');
  const finderSideTags = $('.finder-side-tags');
  const finderTagsBar = $('.finder-tags-bar');
  const finderGrid = $('.finder-grid');

  const tag1 = $('.tag.t1');
  const tag2 = $('.tag.t2');
  const tag3 = $('.tag.t3');
  const tag4 = $('.tag.t4');
  const tags = $$('.tag');
  const logo = $('.logo');
  const hint = $('.hint');
  const hintText = $('.hint .hint-txt');
  const mWm = $('.m-wm');
  const mScript = $('.m-script');
  const mBadgeWrap = $('.m-badge');

  const ticket = $('.ticket');
  const ticketTitle = $('.ticket .t-title');
  const ticketRows = $$('.ticket .rows > div');
  const desc = $('.desc');
  const descKey = $('.desc .k');
  const descTxt = $('.desc .txt');
  const descNum = $('.desc .num');
  const descExtra = $('.desc .desc-extra');
  const prevBtn = $('.nav-case.prev');
  const nextBtn = $('.nav-case.next');
  const prevLbl = $('.nav-case.prev .lbl');
  const nextLbl = $('.nav-case.next .lbl');
  const stationDock = $('.station-dock');

  // Hydrate studio desk backdrop (painting out original figure cleanly while keeping left desk + chair)
  const plateReady = new Promise<void>((resolve) => {
    const srcImg = new Image();
    srcImg.onload = () => {
      try {
        const w = plate.width;
        const h = plate.height;
        const ctx = plate.getContext('2d');
        if (ctx) {
          ctx.drawImage(srcImg, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          const data = imgData.data;
          const xRightSample = 1650;
          for (let y = 0; y < h; y++) {
            const xLeftSample = y < 885 ? 672 : 804;
            const span = xRightSample - xLeftSample;
            let rL = 0,
              gL = 0,
              bL = 0;
            for (let k = -2; k <= 0; k++) {
              const idxL = (y * w + (xLeftSample + k)) * 4;
              rL += data[idxL];
              gL += data[idxL + 1];
              bL += data[idxL + 2];
            }
            rL /= 3;
            gL /= 3;
            bL /= 3;

            let rR = 0,
              gR = 0,
              bR = 0;
            for (let k = 0; k <= 2; k++) {
              const idxR = (y * w + (xRightSample + k)) * 4;
              rR += data[idxR];
              gR += data[idxR + 1];
              bR += data[idxR + 2];
            }
            rR /= 3;
            gR /= 3;
            bR /= 3;

            for (let x = xLeftSample; x < xRightSample; x++) {
              const t = (x - xLeftSample) / span;
              const dither = (((x * 17 + y * 31) % 3) - 1) * 0.4;
              const p = (y * w + x) * 4;
              data[p] = Math.max(0, Math.min(255, Math.round(rL + (rR - rL) * t + dither)));
              data[p + 1] = Math.max(0, Math.min(255, Math.round(gL + (gR - gL) * t + dither)));
              data[p + 2] = Math.max(0, Math.min(255, Math.round(bL + (bR - bL) * t + dither)));
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }
      } catch {
        // ignore
      }
      plate.style.opacity = '1';
      resolve();
    };
    srcImg.onerror = () => resolve();
    srcImg.src = ASSETS.deskPlate;
  });

  // Hydrate female hero gaze frames (1 -> 2 -> 3 -> 4 -> 5, left to right) & studio assets
  cutFrames.forEach((imgEl, i) => {
    const src = GIRL_GAZE_FRAMES[i] || GIRL_GAZE_FRAMES[0];
    imgEl.src = src;
  });
  caseplate.src = ASSETS.casePlate;
  const badgeImg = badge.querySelector('img');
  if (badgeImg) badgeImg.src = ASSETS.badge;
  const badgePh = badge.querySelector<HTMLElement>('.ph');
  if (badgePh) badgePh.style.backgroundImage = `url("${GIRL_GAZE_FRAMES[2]}")`;

  // Clone badge for mobile UI layer (after hydrating headshot & strap)
  const mBadge = badge.cloneNode(true) as HTMLElement;
  mBadgeWrap.appendChild(mBadge);

  let lang: Lang = initialLang;
  let stations: ComputerStation[] = [...DEFAULT_STATIONS];
  let cases: PortfolioCase[] = [...STARTER_CASES];
  let mode: 'hero' | 'case' = 'hero';
  let stationIdx = 0;
  let screenView: 'finder' | 'detail' = 'detail';
  let selectedTagKey = 'ALL'; // normalized lowercase key or 'ALL'
  let idx = 0; // index within getFilteredCases()
  const lastViewedCaseIdByStation = new Map<string, string>();
  let busy = false;
  let modalOpen = false;
  let currentVideoEl: HTMLVideoElement | null = null;
  let galleryIdx = 0;
  let activeRenderToken = 0;
  let finderRenderToken = 0;

  let gazeIdx = 0;
  let heroScrollPos = 0;
  let lastGazeStepAt = 0;
  let diveReadyAt = 0;

  function escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveLocalizedCase(c: PortfolioCase) {
    if (lang === 'zh' && STARTER_CASE_ZH[c.id] && c.isStarterFallback) {
      const zh = STARTER_CASE_ZH[c.id];
      return {
        ...c,
        title: zh.title,
        row1: zh.row1,
        row2: zh.row2,
        row3: c.row3,
        keyLabel: zh.keyLabel,
        description: zh.description,
      };
    }
    return c;
  }

  function getActiveStation(): ComputerStation {
    return stations[stationIdx] || stations[0] || DEFAULT_STATIONS[0];
  }

  function getStationTitle(st: ComputerStation): string {
    return lang === 'zh' ? st.titleZh : st.titleEn || st.titleZh;
  }

  function getStationSubtitle(st: ComputerStation): string {
    return lang === 'zh' ? st.subtitleZh : st.subtitleEn || st.subtitleZh;
  }

  function getStationCases(stationId = getActiveStation().id): PortfolioCase[] {
    return cases.filter((c) => (c.stationId || 'station_1') === stationId);
  }

  function normalizeTagKey(raw: string): string {
    return raw.trim().toLowerCase();
  }

  function getStationTags(stationId = getActiveStation().id): Array<{ key: string; label: string; count: number }> {
    const map = new Map<string, { key: string; label: string; count: number }>();
    getStationCases(stationId).forEach((c) => {
      const loc = resolveLocalizedCase(c);
      const label = (loc.keyLabel || '').trim();
      if (!label) return;
      const key = normalizeTagKey(label);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { key, label, count: 1 });
      }
    });
    return Array.from(map.values());
  }

  function getFilteredCases(stationId = getActiveStation().id): PortfolioCase[] {
    const stCases = getStationCases(stationId);
    if (selectedTagKey === 'ALL') return stCases;
    return stCases.filter((c) => {
      const loc = resolveLocalizedCase(c);
      return normalizeTagKey(loc.keyLabel || '') === selectedTagKey;
    });
  }

  function getSelectedTagLabel(stationId = getActiveStation().id): string {
    if (selectedTagKey === 'ALL') return UI_COPY[lang].finderAllTag;
    const found = getStationTags(stationId).find((t) => t.key === selectedTagKey);
    return found?.label || selectedTagKey;
  }

  function setGaze(nextIdx: number): boolean {
    const clamped = Math.max(0, Math.min(GIRL_GAZE_FRAMES.length - 1, nextIdx));
    if (clamped === gazeIdx) return false;
    cutFrames[gazeIdx]?.classList.remove('is-active');
    cutFrames[clamped]?.classList.add('is-active');
    gazeIdx = clamped;
    return true;
  }

  function renderStationDock() {
    if (!stationDock) return;
    stationDock.innerHTML = '';
    stations.forEach((st, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'station-pill' + (i === stationIdx ? ' is-active' : '');
      const numSpan = document.createElement('span');
      numSpan.className = 'num';
      numSpan.textContent = String(i + 1).padStart(2, '0');
      const txtSpan = document.createElement('span');
      txtSpan.textContent = getStationTitle(st);
      btn.append(numSpan, txtSpan);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (busy || i === stationIdx) return;
        void switchToStation(i, i > stationIdx ? 'down' : 'up');
      });
      stationDock.appendChild(btn);
    });
  }

  function syncFinderChrome() {
    const t = UI_COPY[lang];
    const st = getActiveStation();
    const stTitle = getStationTitle(st);
    const filtered = getFilteredCases(st.id);
    const stNum = String(stationIdx + 1).padStart(2, '0');

    screenEl.classList.toggle('is-finder', screenView === 'finder');
    if (finderBackLbl) finderBackLbl.textContent = t.finderBack;
    finderBackBtn?.setAttribute('aria-label', t.finderBack);
    finderBackBtn?.setAttribute('title', t.finderBack);
    finderFwdBtn?.setAttribute('aria-label', t.finderForward);
    finderFwdBtn?.setAttribute('title', t.finderForward);

    if (finderSideStationsHdr) finderSideStationsHdr.textContent = t.finderComputersHeading;
    if (finderSideTagsHdr) finderSideTagsHdr.textContent = t.finderTagsHeading;

    if (screenView === 'detail') {
      const current = filtered[idx];
      const cLoc = current ? resolveLocalizedCase(current) : null;
      finderCrumb.textContent = cLoc
        ? `${t.stationPrefix} ${stNum} · ${stTitle} / ${cLoc.title}`
        : `${t.stationPrefix} ${stNum} · ${stTitle}`;
      finderBackBtn.disabled = false;
      finderFwdBtn.disabled = true;
    } else {
      const tagText = selectedTagKey === 'ALL' ? t.finderAllTag : getSelectedTagLabel(st.id);
      finderCrumb.textContent = `${t.stationPrefix} ${stNum} · ${stTitle} / ${tagText}`;
      finderBackBtn.disabled = selectedTagKey === 'ALL' && stationIdx === 0;
      finderFwdBtn.disabled = filtered.length === 0;
    }

    if (finderCount) {
      finderCount.textContent = t.finderItemsCount(filtered.length);
    }
  }

  function applyLanguageUI() {
    const t = UI_COPY[lang];
    tag1.textContent = t.navStudio;
    tag2.textContent = t.navPortfolio;
    tag3.textContent = t.navLanguage;
    tag4.textContent = t.navDiscuss;
    if (hintText) hintText.textContent = t.scrollHint;
    if (prevLbl) prevLbl.innerHTML = t.prevCaseHtml;
    if (nextLbl) nextLbl.innerHTML = t.nextCaseHtml;
    if (screenExpandBtn) {
      screenExpandBtn.setAttribute('aria-label', t.fullscreenOpen);
      screenExpandBtn.title = t.fullscreenOpen;
    }
    renderStationDock();
    syncFinderChrome();
    if (mode === 'case') {
      fillSidePanel();
      if (!busy) {
        if (screenView === 'finder') {
          void renderFinderView();
        } else {
          const filtered = getFilteredCases();
          if (filtered[idx]) void renderCaseMedia(filtered[idx]);
          else void enterFinder(false);
        }
      }
    }
  }

  const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let RM = rmQuery.matches;
  rmQuery.addEventListener?.('change', (e) => {
    RM = e.matches;
    if (RM) stopSway();
    else if (mode === 'hero') startSway();
  });

  const d = (ms: number) => (RM ? 0 : ms);
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  const swayAnims: Animation[] = [];
  let swingAnim: Animation | null = null;
  const activeAnims = new WeakMap<Element, Animation>();

  function runAnim(el: Element, keyframes: Keyframe[], opts: KeyframeAnimationOptions): Animation {
    const prev = activeAnims.get(el);
    if (prev) {
      try {
        prev.cancel();
      } catch {
        // ignore
      }
    }
    const anim = el.animate(keyframes, opts);
    activeAnims.set(el, anim);
    return anim;
  }

  function clearAnim(el: Element) {
    const prev = activeAnims.get(el);
    if (prev) {
      try {
        prev.cancel();
      } catch {
        // ignore
      }
      activeAnims.delete(el);
    }
  }

  function pose(m: 'hero' | 'case') {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const mob = W <= 820;

    if (mob) {
      if (m === 'hero') {
        const s = Math.min(W / 620, (0.66 * H) / 810);
        return { s, x: W / 2 - 765 * s, y: H - 800 * s, mob: true, th: 150 };
      }
      const navH = 0.022 * H + 94;
      const th = ticket.offsetHeight || 150;
      const dh = desc.offsetHeight || 60;
      const uiBottom = 62 + th + 18 + Math.max(60, dh) + 14;
      const s = Math.min((W - 28) / 905, Math.max(0.2, (H - navH - uiBottom) / (762 - 95)));
      return { s, x: W / 2 - 720 * s, y: H - navH - 762 * s, mob: true, th };
    }

    const cover = Math.max(W / 1440, H / 810);
    const u = Math.min(W / 1440, H / 900);
    if (m === 'hero') {
      return { s: cover, x: (W - 1440 * cover) / 2, y: 0, mob: false, th: 0 };
    }

    const top = 66 * u;
    const bottomReserve = 52 * u;
    const fit = (H - top - bottomReserve) / (762 - 79);
    let s: number;
    let y: number;
    if (fit >= cover) {
      s = cover;
      y = Math.min(0, Math.max(H - 810 * s, top - 79 * s));
    } else {
      s = fit;
      y = top - 79 * fit;
    }
    return { s, x: (W - 1440 * s) / 2, y, mob: false, th: 0 };
  }

  function fitHero(p: { s: number; x: number; y: number }) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const { s, x, y } = p;
    const vl = Math.max(0, -x / s);
    const vr = Math.min(1440, (W - x) / s);
    const pad = 18 / s;

    wm.style.left = vl + 0.6 * pad + 'px';
    wm.style.width = vr - vl - 1.2 * pad + 'px';

    const bLeft = Math.min(986, vr - pad - 417);
    const vb = Math.min(810, (H - y) / s);
    const bTop = Math.min(-165, vb - 56 / s - 935);
    badge.style.left = bLeft + 'px';
    badge.style.top = bTop + 'px';

    scriptEl.style.left = vl + pad + 70 + 'px';
  }

  function place(m: 'hero' | 'case') {
    const p = pose(m);
    frame.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.s})`;
    frame.classList.toggle('d-fade', !p.mob);
    frame.classList.toggle('m-fade', p.mob);
    frame.classList.toggle('m-case', m === 'case');
    stage.classList.toggle('m-case', m === 'case');

    if (!p.mob && m === 'hero') {
      fitHero(p);
    }

    if (p.mob) {
      const mbw = mBadgeWrap.offsetWidth || 0.27 * window.innerWidth;
      document.documentElement.style.setProperty('--mbs', (mbw / 582).toFixed(6));
      if (m === 'case') {
        document.documentElement.style.setProperty('--th', (p.th || ticket.offsetHeight) + 'px');
      }
    }
  }

  function stopSway() {
    while (swayAnims.length) {
      const a = swayAnims.pop();
      try {
        a?.cancel();
      } catch {
        // ignore
      }
    }
  }

  function startSway() {
    stopSway();
    if (RM || mode !== 'hero') return;
    [badge, mBadge].forEach((el) => {
      const a = el.animate(
        [{ transform: 'rotate(-1.1deg)' }, { transform: 'rotate(1.1deg)' }],
        { duration: 3200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }
      );
      swayAnims.push(a);
    });
  }

  hit.addEventListener('pointerenter', () => {
    if (RM || mode !== 'hero' || busy) return;
    if (swingAnim) {
      try {
        swingAnim.cancel();
      } catch {
        // ignore
      }
    }
    swingAnim = badge.animate(
      [
        { transform: 'rotate(0deg)', offset: 0 },
        { transform: 'rotate(-6deg)', offset: 0.25 },
        { transform: 'rotate(4deg)', offset: 0.52 },
        { transform: 'rotate(-2deg)', offset: 0.78 },
        { transform: 'rotate(0deg)', offset: 1 },
      ],
      { duration: 1400, easing: 'ease-out', composite: 'add' }
    );
  });

  badgeYear?.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    callbacks.onOpenAdmin?.();
  });

  function getDescChildren(): HTMLElement[] {
    const arr: HTMLElement[] = [descKey, descTxt, descNum];
    if (descExtra && descExtra.children.length > 0) arr.push(descExtra);
    return arr;
  }

  function measureTitleTextWidth(): number {
    ticketTitle.style.display = 'inline-block';
    ticketTitle.style.width = 'auto';
    ticketTitle.style.overflow = 'visible';
    const ow = ticketTitle.offsetWidth;
    ticketTitle.style.display = '';
    ticketTitle.style.width = '';
    ticketTitle.style.overflow = '';
    return ow;
  }

  function fitTicketTitle() {
    const mob = window.innerWidth <= 820;
    const u = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    const maxFs = mob ? 38 : Math.max(22, 50 * u);
    const minFs = mob ? 14 : 16;
    ticketTitle.style.display = '';
    ticketTitle.style.width = '';
    ticketTitle.style.fontSize = maxFs + 'px';
    const boxWidth = ticketTitle.clientWidth;
    if (!boxWidth) return;
    const avail = Math.max(20, boxWidth - 2);
    const needed = measureTitleTextWidth();
    if (needed > avail) {
      let fs = Math.max(minFs, Math.floor(maxFs * (avail / needed) * 10) / 10);
      ticketTitle.style.fontSize = fs + 'px';
      while (measureTitleTextWidth() > avail && fs > minFs) {
        fs = Math.max(minFs, fs - 0.5);
        ticketTitle.style.fontSize = fs + 'px';
      }
    }
  }

  function fillSidePanel() {
    const t = UI_COPY[lang];
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);

    if (screenView === 'detail' && filtered[idx]) {
      const c = resolveLocalizedCase(filtered[idx]);
      ticketTitle.textContent = c.title;
      fitTicketTitle();
      requestAnimationFrame(() => fitTicketTitle());
      const rows = [c.row1, c.row2, c.row3];
      rows.forEach((txt, r) => {
        if (ticketRows[r]) ticketRows[r].textContent = txt;
      });
      descKey.textContent = c.keyLabel;
      descTxt.textContent = c.description;
      descNum.textContent =
        String(idx + 1).padStart(2, '0') + ' / ' + String(filtered.length).padStart(2, '0');
      prevBtn.classList.toggle('dim', idx === 0 && stationIdx === 0);
      nextBtn.classList.toggle('dim', filtered.length <= 1);
      descExtra.innerHTML = '';
      return;
    }

    // Finder Overview mode on side ticket + desc
    const stNum = String(stationIdx + 1).padStart(2, '0');
    const stTitle = getStationTitle(st);
    ticketTitle.textContent = stTitle;
    fitTicketTitle();
    requestAnimationFrame(() => fitTicketTitle());

    const r1 = 'ANASTASIA PORTFOLIO';
    const r2 = `${t.stationPrefix} ${stNum} // FINDER`;
    const r3 = `${filtered.length} ${t.finderWorksWord}`;
    [r1, r2, r3].forEach((txt, r) => {
      if (ticketRows[r]) ticketRows[r].textContent = txt;
    });

    descKey.textContent =
      selectedTagKey === 'ALL' ? `// ${t.finderAllTag}` : getSelectedTagLabel(st.id);
    descTxt.textContent = `— ${getStationSubtitle(st)}`;
    descNum.textContent =
      String(stationIdx + 1).padStart(2, '0') + ' / ' + String(stations.length).padStart(2, '0');
    prevBtn.classList.toggle('dim', stationIdx === 0 && filtered.length === 0);
    nextBtn.classList.toggle('dim', filtered.length === 0);
    descExtra.innerHTML = '';
  }

  function stopCurrentScreenMedia() {
    if (currentVideoEl) {
      currentVideoEl.pause();
      currentVideoEl = null;
    }
    screenEl.classList.remove('is-yt-playing', 'is-iframe-playing');
    screenStage.innerHTML = '';
  }

  function createThumbGlyph(label: string, kind: 'doc' | 'link' | 'vid'): HTMLElement {
    const box = document.createElement('div');
    box.className = 'finder-thumb-glyph';
    if (kind === 'link') {
      box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg><span>${escapeHtml(label)}</span>`;
    } else if (kind === 'vid') {
      box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg><span>${escapeHtml(label)}</span>`;
    } else {
      box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><span>${escapeHtml(label)}</span>`;
    }
    return box;
  }

  async function renderFinderView() {
    const token = ++finderRenderToken;
    const t = UI_COPY[lang];
    const st = getActiveStation();
    const stCases = getStationCases(st.id);
    const stTags = getStationTags(st.id);
    const filtered = getFilteredCases(st.id);

    syncFinderChrome();

    // 1. Sidebar Stations
    finderSideStations.innerHTML = '';
    stations.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'finder-side-item' + (i === stationIdx ? ' is-active' : '');
      const count = getStationCases(s.id).length;
      btn.innerHTML = `<span class="lbl">${String(i + 1).padStart(2, '0')} ${escapeHtml(getStationTitle(s))}</span><span class="badge-num">${count}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (busy) return;
        if (i !== stationIdx) {
          void switchToStation(i, i > stationIdx ? 'down' : 'up');
        } else if (selectedTagKey !== 'ALL') {
          selectedTagKey = 'ALL';
          fillSidePanel();
          void renderFinderView();
        }
      });
      finderSideStations.appendChild(btn);
    });

    // 2. Sidebar Tags + Top Horizontal Filter Tabs Bar (// categories)
    const tagEntries = [
      { key: 'ALL', label: t.finderAllTag, count: stCases.length },
      ...stTags,
    ];

    finderSideTags.innerHTML = '';
    finderTagsBar.innerHTML = '';

    tagEntries.forEach((entry) => {
      const active = selectedTagKey === entry.key;

      // Sidebar button
      const sideBtn = document.createElement('button');
      sideBtn.type = 'button';
      sideBtn.className = 'finder-side-item' + (active ? ' is-active' : '');
      sideBtn.innerHTML = `<span class="lbl">${escapeHtml(entry.label)}</span><span class="badge-num">${entry.count}</span>`;
      sideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectedTagKey === entry.key) return;
        selectedTagKey = entry.key;
        idx = 0;
        fillSidePanel();
        void renderFinderView();
      });
      finderSideTags.appendChild(sideBtn);

      // Top horizontal // category pill
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'finder-tag-pill' + (active ? ' is-active' : '');
      pill.textContent =
        entry.key === 'ALL' ? `${entry.label} (${entry.count})` : `${entry.label} (${entry.count})`;
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectedTagKey === entry.key) return;
        selectedTagKey = entry.key;
        idx = 0;
        fillSidePanel();
        void renderFinderView();
      });
      finderTagsBar.appendChild(pill);
    });

    // 3. Finder Thumbnail Grid (Thumbnails only -> click to zoom/open full work!)
    finderGrid.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'finder-empty';
      empty.innerHTML = `<h4>${escapeHtml(t.finderEmptyTitle)}</h4><p>${escapeHtml(t.finderEmptySub)}</p>`;
      finderGrid.appendChild(empty);
      return;
    }

    const lastSelectedId = lastViewedCaseIdByStation.get(st.id);

    filtered.forEach((rawCase) => {
      const c = resolveLocalizedCase(rawCase);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'finder-card' + (lastSelectedId === rawCase.id ? ' is-selected' : '');
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!busy) void openCaseFromFinder(rawCase.id);
      });

      const thumb = document.createElement('div');
      thumb.className = 'finder-thumb';

      const kindBadge = document.createElement('span');
      kindBadge.className = 'finder-thumb-kind';

      const assetVideoId = extractAssetVideoId(rawCase.videoUrl);
      const driveVideoId = extractGoogleDriveId(rawCase.videoUrl);
      const safeVidUrl = sanitizeHttpUrl(rawCase.videoUrl);

      if (rawCase.imageAssetIds.length > 0) {
        kindBadge.textContent =
          rawCase.imageAssetIds.length > 1 ? `IMG ×${rawCase.imageAssetIds.length}` : 'IMAGE';
        const img = document.createElement('img');
        img.alt = c.title;
        img.style.opacity = '0';
        img.style.transition = 'opacity 0.2s ease, transform 0.25s ease';
        thumb.appendChild(img);
        void loadAssetBlobUrl(rawCase.imageAssetIds[0])
          .then((loaded) => {
            if (token !== finderRenderToken) return;
            img.onload = () => {
              img.style.opacity = '1';
            };
            img.src = loaded.url;
          })
          .catch(() => {
            if (token !== finderRenderToken) return;
            thumb.appendChild(createThumbGlyph('IMAGE', 'doc'));
          });
      } else if ((rawCase.mediaType === 'youtube' || rawCase.youtubeId) && rawCase.youtubeId) {
        kindBadge.textContent = 'YOUTUBE';
        const img = document.createElement('img');
        img.alt = c.title;
        img.referrerPolicy = 'no-referrer';
        img.src =
          rawCase.youtubeThumb || `https://i.ytimg.com/vi/${rawCase.youtubeId}/hqdefault.jpg`;
        thumb.appendChild(img);
      } else if (rawCase.mediaType === 'video' && (assetVideoId || driveVideoId || safeVidUrl)) {
        kindBadge.textContent = 'VIDEO';
        if (driveVideoId) {
          const img = document.createElement('img');
          img.alt = c.title;
          img.referrerPolicy = 'no-referrer';
          img.src = `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveVideoId)}&sz=w600`;
          img.onerror = () => {
            img.remove();
            const vid = document.createElement('video');
            vid.muted = true;
            vid.playsInline = true;
            vid.preload = 'metadata';
            vid.src = `/api/drive-video/${encodeURIComponent(driveVideoId)}#t=0.2`;
            vid.onerror = () => {
              vid.remove();
              thumb.appendChild(createThumbGlyph('VIDEO', 'vid'));
            };
            thumb.insertBefore(vid, kindBadge);
          };
          thumb.appendChild(img);
        } else if (assetVideoId) {
          const glyph = createThumbGlyph('VIDEO', 'vid');
          thumb.appendChild(glyph);
          void loadAssetBlobUrl(assetVideoId)
            .then((loaded) => {
              if (token !== finderRenderToken) return;
              const vid = document.createElement('video');
              vid.muted = true;
              vid.playsInline = true;
              vid.preload = 'metadata';
              vid.onloadedmetadata = () => {
                try {
                  vid.currentTime = Math.min(0.2, (vid.duration || 1) * 0.1);
                } catch {
                  // ignore
                }
              };
              vid.onloadeddata = () => {
                glyph.remove();
              };
              vid.src = loaded.url;
              thumb.insertBefore(vid, kindBadge);
            })
            .catch(() => {
              // keep glyph
            });
        } else if (safeVidUrl) {
          const vid = document.createElement('video');
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = 'metadata';
          vid.src = `${safeVidUrl}#t=0.2`;
          vid.onerror = () => {
            vid.remove();
            thumb.appendChild(createThumbGlyph('VIDEO', 'vid'));
          };
          thumb.appendChild(vid);
        }
      } else if (rawCase.fileAssetIds.length > 0) {
        kindBadge.textContent = 'FILE';
        const glyph = createThumbGlyph('FILE', 'doc');
        thumb.appendChild(glyph);
        void getAssetMeta(rawCase.fileAssetIds[0])
          .then((meta) => {
            if (token !== finderRenderToken || !meta) return;
            const ext = getFileExtensionBadge(meta.name);
            kindBadge.textContent = ext;
            const span = glyph.querySelector('span');
            if (span) span.textContent = ext;
          })
          .catch(() => {});
      } else if (rawCase.links.length > 0) {
        const plat = detectLinkPlatform(rawCase.links[0].url);
        kindBadge.textContent = plat.toUpperCase().slice(0, 10);
        thumb.appendChild(createThumbGlyph(plat, 'link'));
      } else {
        kindBadge.textContent = rawCase.mediaType.toUpperCase();
        thumb.appendChild(createThumbGlyph(rawCase.mediaType.toUpperCase(), 'doc'));
      }

      thumb.appendChild(kindBadge);

      const meta = document.createElement('div');
      meta.className = 'finder-card-meta';
      meta.innerHTML = `<div class="finder-card-title">${escapeHtml(c.title)}</div><div class="finder-card-sub">${escapeHtml(c.keyLabel || rawCase.row2)}</div>`;

      card.append(thumb, meta);
      finderGrid.appendChild(card);
    });
  }

  async function renderCaseMedia(c: PortfolioCase) {
    const token = ++activeRenderToken;
    stopCurrentScreenMedia();
    galleryIdx = 0;
    const t = UI_COPY[lang];

    const createAutoplayVideo = () => {
      const vid = document.createElement('video');
      vid.className = 'case-vid';
      vid.muted = true;
      vid.defaultMuted = true;
      vid.autoplay = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.preload = 'auto';
      vid.setAttribute('muted', '');
      vid.setAttribute('autoplay', '');
      vid.setAttribute('loop', '');
      vid.setAttribute('playsinline', '');
      return vid;
    };

    // 1A. Uploaded Video Asset (asset://<id>)
    const assetVideoId = extractAssetVideoId(c.videoUrl);
    if (c.mediaType === 'video' && assetVideoId) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const loader = document.createElement('div');
      loader.className = 'screen-img-loading';
      loader.textContent = lang === 'zh' ? '載入作品影片中...' : 'Loading video...';
      wrap.appendChild(loader);

      const vid = createAutoplayVideo();
      vid.style.opacity = '0';
      vid.style.transition = 'opacity 0.25s ease';
      wrap.appendChild(vid);
      screenStage.appendChild(wrap);
      currentVideoEl = vid;

      loadAssetBlobUrl(assetVideoId)
        .then((loaded) => {
          if (token !== activeRenderToken) return;
          const reveal = () => {
            loader.style.display = 'none';
            vid.style.opacity = '1';
            vid.play().catch(() => {});
          };
          vid.onloadeddata = reveal;
          vid.oncanplay = reveal;
          vid.src = loaded.url;
          vid.play().catch(() => {});
        })
        .catch(() => {
          if (token !== activeRenderToken) return;
          loader.textContent = lang === 'zh' ? '影片載入失敗' : 'Unable to load video';
        });

      return wrap;
    }

    // 1B. Google Drive Video Link -> Stream via /api/drive-video/:id in native <video> (autoplay + object-fit: contain),
    // falling back seamlessly to Drive /preview iframe if file is private/unshared.
    const driveVideoId = extractGoogleDriveId(c.videoUrl);
    if (c.mediaType === 'video' && driveVideoId) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const loader = document.createElement('div');
      loader.className = 'screen-img-loading';
      loader.textContent = lang === 'zh' ? '載入作品影片中...' : 'Loading video...';
      wrap.appendChild(loader);

      const vid = createAutoplayVideo();
      vid.style.opacity = '0';
      vid.style.transition = 'opacity 0.25s ease';

      const reveal = () => {
        if (token !== activeRenderToken) return;
        loader.style.display = 'none';
        vid.style.opacity = '1';
        vid.play().catch(() => {});
      };
      vid.onloadeddata = reveal;
      vid.oncanplay = reveal;

      vid.onerror = () => {
        if (token !== activeRenderToken) return;
        if (currentVideoEl === vid) currentVideoEl = null;
        wrap.className = 'screen-yt-wrap';
        wrap.innerHTML = '';
        screenEl.classList.add('is-iframe-playing');

        const iframe = document.createElement('iframe');
        iframe.className = 'screen-yt-iframe';
        iframe.src = `https://drive.google.com/file/d/${driveVideoId}/preview`;
        iframe.title = c.title;
        iframe.allow = 'autoplay; fullscreen';
        iframe.allowFullscreen = true;
        wrap.appendChild(iframe);
      };

      vid.src = `/api/drive-video/${encodeURIComponent(driveVideoId)}`;
      wrap.appendChild(vid);
      screenStage.appendChild(wrap);
      currentVideoEl = vid;
      vid.play().catch(() => {});
      return wrap;
    }

    // 1C. Direct MP4 / WebM URL
    const safeVideoUrl = sanitizeHttpUrl(c.videoUrl);
    if (c.mediaType === 'video' && safeVideoUrl) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const vid = createAutoplayVideo();
      vid.src = safeVideoUrl;
      vid.style.opacity = '1';

      vid.onerror = () => {
        if (token !== activeRenderToken) return;
        wrap.innerHTML = '';
        const errBox = document.createElement('div');
        errBox.className = 'screen-vid-error';
        errBox.innerHTML = `
          <div class="screen-vid-error-title">${escapeHtml(
            lang === 'zh' ? '此連結無法直接自動播放影片' : 'Unable to autoplay this link directly'
          )}</div>
          <div class="screen-vid-error-sub">${escapeHtml(
            lang === 'zh'
              ? '此網址並非純 MP4 直連檔案，請點擊下方按鈕開啟原連結。'
              : 'This URL is not a direct MP4 stream. Open it in a new tab below.'
          )}</div>
          <a href="${escapeHtml(safeVideoUrl)}" target="_blank" rel="noopener noreferrer" class="screen-vid-error-btn">
            ${escapeHtml(lang === 'zh' ? '前往影片連結 ↗' : 'Open Video Link ↗')}
          </a>
        `;
        errBox.querySelector('a')?.addEventListener('click', (e) => e.stopPropagation());
        wrap.appendChild(errBox);
      };

      wrap.appendChild(vid);
      screenStage.appendChild(wrap);
      currentVideoEl = vid;
      vid.play().catch(() => {});
      return wrap;
    }

    // 2. YouTube Embed
    if ((c.mediaType === 'youtube' || c.youtubeId) && c.youtubeId) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-yt-wrap';
      screenEl.classList.add('is-iframe-playing');

      const thumb = document.createElement('img');
      thumb.className = 'screen-cover-img';
      thumb.alt = c.title;
      thumb.src = c.youtubeThumb || `https://i.ytimg.com/vi/${c.youtubeId}/hqdefault.jpg`;
      thumb.referrerPolicy = 'no-referrer';
      wrap.appendChild(thumb);

      const iframe = document.createElement('iframe');
      iframe.className = 'screen-yt-iframe';
      iframe.src = `https://www.youtube-nocookie.com/embed/${c.youtubeId}?autoplay=1&mute=1&loop=1&playlist=${c.youtubeId}&playsinline=1&rel=0`;
      iframe.title = c.title;
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      wrap.appendChild(iframe);

      screenStage.appendChild(wrap);
      return wrap;
    }

    // 3. Multi-Image Gallery (PNG/JPG)
    if (c.imageAssetIds.length > 0) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const loader = document.createElement('div');
      loader.className = 'screen-img-loading';
      loader.textContent = lang === 'zh' ? '載入作品圖片中...' : 'Loading image...';
      wrap.appendChild(loader);

      const img = document.createElement('img');
      img.className = 'screen-cover-img';
      img.alt = c.title;
      img.style.opacity = '0';
      img.style.transition = 'opacity 0.25s ease';
      wrap.appendChild(img);

      let counterEl: HTMLSpanElement | null = null;

      const loadSlide = async (sIdx: number) => {
        galleryIdx = (sIdx + c.imageAssetIds.length) % c.imageAssetIds.length;
        const assetId = c.imageAssetIds[galleryIdx];
        loader.style.display = 'flex';
        img.style.opacity = '0';
        try {
          const loaded = await loadAssetBlobUrl(assetId);
          if (token !== activeRenderToken) return;
          img.onload = () => {
            loader.style.display = 'none';
            img.style.opacity = '1';
          };
          img.src = loaded.url;
          if (counterEl) {
            counterEl.textContent = `${galleryIdx + 1} / ${c.imageAssetIds.length}`;
          }
        } catch {
          if (token !== activeRenderToken) return;
          loader.textContent = lang === 'zh' ? '圖片載入失敗' : 'Unable to load image';
        }
      };

      if (c.imageAssetIds.length > 1) {
        const bar = document.createElement('div');
        bar.className = 'screen-gallery-bar';

        const prevG = document.createElement('button');
        prevG.type = 'button';
        prevG.textContent = '‹';
        prevG.setAttribute('aria-label', 'Previous image');
        prevG.addEventListener('click', (e) => {
          e.stopPropagation();
          void loadSlide(galleryIdx - 1);
        });

        counterEl = document.createElement('span');
        counterEl.textContent = `1 / ${c.imageAssetIds.length}`;

        const nextG = document.createElement('button');
        nextG.type = 'button';
        nextG.textContent = '›';
        nextG.setAttribute('aria-label', 'Next image');
        nextG.addEventListener('click', (e) => {
          e.stopPropagation();
          void loadSlide(galleryIdx + 1);
        });

        bar.append(prevG, counterEl, nextG);
        wrap.appendChild(bar);
      }

      screenStage.appendChild(wrap);
      void loadSlide(0);
      return wrap;
    }

    // 4. Document (PDF/DOCX/XLSX) & Cloud Link Showcase inside Laptop Screen
    const docWrap = document.createElement('div');
    docWrap.className = 'screen-doc-board';

    const header = document.createElement('div');
    header.className = 'screen-doc-head';
    header.innerHTML = `<span class="screen-doc-kicker">${escapeHtml(c.keyLabel)}</span><h3>${escapeHtml(c.title)}</h3>`;
    docWrap.appendChild(header);

    const list = document.createElement('div');
    list.className = 'screen-doc-list';

    if (c.fileAssetIds.length > 0) {
      const metas = await Promise.all(c.fileAssetIds.map((id) => getAssetMeta(id)));
      if (token !== activeRenderToken) return docWrap;
      metas.forEach((meta: PortfolioAssetMeta | null, idxF) => {
        if (!meta) return;
        const row = document.createElement('div');
        row.className = 'screen-doc-item';
        const ext = getFileExtensionBadge(meta.name);
        row.innerHTML = `<span class="ext">${escapeHtml(ext)}</span><span class="fname">${escapeHtml(meta.name)}</span><span class="fsize">${escapeHtml(formatFileSize(meta.size))}</span>`;
        const actBtn = document.createElement('button');
        actBtn.type = 'button';
        actBtn.textContent = ext === 'PDF' ? t.previewOrDownload : t.downloadFile;
        actBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (ext === 'PDF') {
            callbacks.onOpenDetail?.(c);
            return;
          }
          const loaded = await loadAssetBlobUrl(c.fileAssetIds[idxF]);
          const a = document.createElement('a');
          a.href = loaded.url;
          a.download = meta.name;
          a.click();
        });
        row.appendChild(actBtn);
        list.appendChild(row);
      });
    }

    c.links.forEach((lnk) => {
      const safe = sanitizeHttpUrl(lnk.url);
      if (!safe) return;
      const a = document.createElement('a');
      a.className = 'screen-link-item';
      a.href = safe;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.addEventListener('click', (e) => e.stopPropagation());
      a.innerHTML = `<span class="ext">LINK</span><span class="fname">${escapeHtml(lnk.label)}</span><span class="fsize">↗</span>`;
      list.appendChild(a);
    });

    docWrap.appendChild(list);
    screenStage.appendChild(docWrap);
    return docWrap;
  }

  function caseIn(first: boolean) {
    fillSidePanel();
    runAnim(
      ticket,
      [
        { opacity: 0, transform: 'translateY(-60px) rotate(-6deg)', offset: 0 },
        { opacity: 1, transform: 'translateY(6px) rotate(1.2deg)', offset: 0.7 },
        { opacity: 1, transform: 'none', offset: 1 },
      ],
      {
        duration: d(800),
        delay: first ? d(150) : 0,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'forwards',
      }
    );

    getDescChildren().forEach((el, k) => {
      runAnim(
        el,
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: d(600),
          delay: d((first ? 250 : 80) + k * 70),
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'forwards',
        }
      );
    });
  }

  function caseOut() {
    runAnim(
      ticket,
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(-40px) rotate(4deg)' },
      ],
      {
        duration: d(380),
        easing: 'cubic-bezier(.5,0,.75,0)',
        fill: 'forwards',
      }
    );

    getDescChildren().forEach((el, k) => {
      runAnim(
        el,
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-10px)' },
        ],
        {
          duration: d(300),
          delay: d(k * 40),
          easing: 'cubic-bezier(.5,0,.75,0)',
          fill: 'forwards',
        }
      );
    });
  }

  function heroOut() {
    stopSway();
    if (swingAnim) {
      try {
        swingAnim.cancel();
      } catch {
        // ignore
      }
      swingAnim = null;
    }
    [wm, mWm].forEach((el) => {
      runAnim(
        el,
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-40px)' },
        ],
        { duration: d(380), easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }
      );
    });
    [scriptEl, mScript].forEach((el) => {
      runAnim(el, [{ opacity: 1 }, { opacity: 0 }], {
        duration: d(380),
        easing: 'cubic-bezier(.5,0,.75,0)',
        fill: 'forwards',
      });
    });
    [badge, mBadge].forEach((el) => {
      runAnim(
        el,
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-110%) rotate(-6deg)' },
        ],
        { duration: d(380), easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }
      );
    });
  }

  function heroIn() {
    [wm, mWm].forEach((el) => {
      runAnim(
        el,
        [
          { opacity: 0, transform: 'translateY(40px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: d(700), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
    });
    [scriptEl, mScript].forEach((el) => {
      runAnim(
        el,
        [
          { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
          { opacity: 1, clipPath: 'inset(0)' },
        ],
        { duration: d(700), delay: d(250), easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }
      );
    });
    [badge, mBadge].forEach((el, idxBadge) => {
      const anim = runAnim(
        el,
        [
          { opacity: 0, transform: 'translateY(-110%) rotate(6deg)', offset: 0 },
          { opacity: 1, transform: 'translateY(0) rotate(-2deg)', offset: 0.7 },
          { opacity: 1, transform: 'rotate(0deg)', offset: 1 },
        ],
        { duration: d(1100), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
      if (idxBadge === 0) {
        anim.onfinish = () => {
          clearAnim(badge);
          clearAnim(mBadge);
          startSway();
        };
      }
    });
  }

  async function arriveStation(first: boolean, targetView?: 'finder' | 'detail', targetIdx = 0) {
    mode = 'case';
    document.body.classList.add('is-case');

    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);

    if (filtered.length === 0) {
      screenView = 'finder';
      idx = 0;
    } else {
      screenView = targetView || (st.defaultView === 'finder' ? 'finder' : 'detail');
      idx = Math.max(0, Math.min(targetIdx, filtered.length - 1));
      if (screenView === 'detail' && filtered[idx]) {
        lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
      }
    }

    clearAnim(plate);
    plate.style.visibility = 'hidden';
    clearAnim(cutStack);
    cutStack.style.opacity = '0';
    clearAnim(screenEl);
    screenEl.style.opacity = '1';

    if (!RM) {
      flashEl.animate([{ opacity: 0 }, { opacity: 0.55 }, { opacity: 0 }], {
        duration: 600,
        easing: 'ease-out',
      });
    }

    renderStationDock();
    syncFinderChrome();

    if (screenView === 'finder') {
      stopCurrentScreenMedia();
      await renderFinderView();
      runAnim(
        finderShell,
        [
          { opacity: 0, transform: 'scale(1.04)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: d(450), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
    } else {
      const mediaEl = await renderCaseMedia(filtered[idx]);
      if (mediaEl) {
        runAnim(
          mediaEl,
          [
            { opacity: 0, transform: 'scale(1.06)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: d(700), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
        );
      }
    }

    caseIn(first);
    if (window.innerWidth <= 820) place('case');

    await wait(d(650));
    clearAnim(finderShell);
    finderShell.style.opacity = '';
    finderShell.style.transform = '';
    busy = false;
    document.body.classList.remove('busy');
    frame.classList.remove('glide');
  }

  async function toCase(
    targetStationIdx = 0,
    targetView?: 'finder' | 'detail',
    targetIdx = 0,
    targetTagKey = 'ALL'
  ) {
    if (busy || mode === 'case') return;
    busy = true;
    document.body.classList.add('busy');

    stationIdx = Math.max(0, Math.min(targetStationIdx, stations.length - 1));
    selectedTagKey = targetTagKey;

    heroOut();
    await wait(d(260));

    // Preview side panel before laptop glide finishes
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    screenView =
      filtered.length === 0 ? 'finder' : targetView || (st.defaultView === 'finder' ? 'finder' : 'detail');
    idx = Math.max(0, Math.min(targetIdx, Math.max(0, filtered.length - 1)));
    fillSidePanel();
    renderStationDock();

    if (RM) {
      frame.classList.remove('glide');
      place('case');
      clearAnim(plate);
      plate.style.visibility = 'hidden';
      clearAnim(cutStack);
      cutStack.style.opacity = '0';
      clearAnim(caseplate);
      caseplate.style.opacity = '1';
      await arriveStation(true, screenView, idx);
      return;
    }

    frame.style.setProperty('--glide', '1.25s');
    frame.classList.add('glide');
    place('case');

    runAnim(
      cutStack,
      [
        { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' },
        { opacity: 0, transform: 'scale(2.85)', filter: 'blur(6px)' },
      ],
      { duration: 680, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }
    );
    runAnim(
      plate,
      [
        {
          opacity: 1,
          transform: 'scale(1)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(0px)',
        },
        {
          opacity: 0,
          transform: 'scale(1.12)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(8px)',
        },
      ],
      { duration: 620, easing: 'ease-out', fill: 'forwards' }
    );

    runAnim(
      caseplate,
      [
        {
          opacity: 0,
          transform: 'scale(0.76)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(8px)',
        },
        {
          opacity: 1,
          transform: 'scale(1)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(0px)',
        },
      ],
      { duration: 1050, delay: 140, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );

    await wait(1150);

    clearAnim(caseplate);
    caseplate.style.opacity = '1';
    caseplate.style.transform = 'none';

    await arriveStation(true, screenView, idx);
  }

  async function switchToStation(
    targetStationIdx: number,
    dir: 'down' | 'up',
    overrideView?: 'finder' | 'detail',
    overrideCaseId?: string,
    overrideTagKey = 'ALL'
  ) {
    if (busy || mode !== 'case' || stations.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(targetStationIdx, stations.length - 1));
    busy = true;
    document.body.classList.add('busy');

    caseOut();
    const outDy = dir === 'down' ? -46 : 46;
    const inDy = dir === 'down' ? 46 : -46;

    runAnim(
      caseplate,
      [
        { opacity: 1, transform: 'translateY(0) scale(1)' },
        { opacity: 0, transform: `translateY(${outDy}px) scale(0.95)` },
      ],
      { duration: d(260), easing: 'ease-in', fill: 'forwards' }
    );
    runAnim(
      screenEl,
      [
        { opacity: 1, transform: 'translateY(0) scale(1)' },
        { opacity: 0, transform: `translateY(${outDy}px) scale(0.95)` },
      ],
      { duration: d(260), easing: 'ease-in', fill: 'forwards' }
    );

    await wait(d(280));
    stopCurrentScreenMedia();

    stationIdx = clampedIdx;
    selectedTagKey = overrideTagKey;
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    if (overrideCaseId) {
      const found = filtered.findIndex((c) => c.id === overrideCaseId);
      idx = found >= 0 ? found : 0;
    } else {
      idx = 0;
    }

    if (filtered.length === 0) {
      screenView = 'finder';
    } else {
      screenView = overrideView || (st.defaultView === 'finder' ? 'finder' : 'detail');
      if (screenView === 'detail' && filtered[idx]) {
        lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
      }
    }

    renderStationDock();
    syncFinderChrome();

    if (!RM) {
      flashEl.animate([{ opacity: 0 }, { opacity: 0.32 }, { opacity: 0 }], {
        duration: 420,
        easing: 'ease-out',
      });
    }

    if (screenView === 'finder') {
      await renderFinderView();
    } else if (filtered[idx]) {
      await renderCaseMedia(filtered[idx]);
    }

    runAnim(
      caseplate,
      [
        { opacity: 0, transform: `translateY(${inDy}px) scale(0.95)` },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: d(420), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );
    runAnim(
      screenEl,
      [
        { opacity: 0, transform: `translateY(${inDy}px) scale(0.95)` },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: d(420), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );

    caseIn(false);
    if (window.innerWidth <= 820) place('case');

    await wait(d(440));
    clearAnim(caseplate);
    caseplate.style.opacity = '1';
    caseplate.style.transform = 'none';
    clearAnim(screenEl);
    screenEl.style.opacity = '1';
    screenEl.style.transform = 'none';

    busy = false;
    document.body.classList.remove('busy');
  }

  async function enterFinder(animateTransition = true, nextTagKey?: string) {
    if (mode !== 'case') return;
    if (busy && animateTransition) return;

    if (nextTagKey !== undefined) {
      selectedTagKey = nextTagKey;
    }

    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    if (screenView === 'detail' && filtered[idx]) {
      lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
    }

    if (!animateTransition || RM) {
      stopCurrentScreenMedia();
      screenView = 'finder';
      syncFinderChrome();
      fillSidePanel();
      await renderFinderView();
      return;
    }

    busy = true;
    document.body.classList.add('busy');
    caseOut();

    runAnim(
      screenStage,
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.86)' },
      ],
      { duration: d(240), easing: 'ease-in', fill: 'forwards' }
    );

    await wait(d(250));
    clearAnim(screenStage);
    screenStage.style.opacity = '1';
    screenStage.style.transform = '';
    stopCurrentScreenMedia();

    screenView = 'finder';
    syncFinderChrome();
    await renderFinderView();

    runAnim(
      finderShell,
      [
        { opacity: 0, transform: 'scale(1.05)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: d(340), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );

    caseIn(false);
    await wait(d(360));
    clearAnim(finderShell);
    finderShell.style.opacity = '';
    finderShell.style.transform = '';
    busy = false;
    document.body.classList.remove('busy');
  }

  async function openCaseFromFinder(caseId: string) {
    if (busy || mode !== 'case') return;
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    const targetIdx = filtered.findIndex((c) => c.id === caseId);
    if (targetIdx < 0) return;

    busy = true;
    document.body.classList.add('busy');
    idx = targetIdx;
    lastViewedCaseIdByStation.set(st.id, filtered[idx].id);

    caseOut();
    runAnim(
      finderShell,
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.06)' },
      ],
      { duration: d(240), easing: 'ease-in', fill: 'forwards' }
    );

    await wait(d(250));
    clearAnim(finderShell);
    finderShell.style.opacity = '';
    finderShell.style.transform = '';

    screenView = 'detail';
    syncFinderChrome();

    if (!RM) {
      flashEl.animate([{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], {
        duration: 420,
        easing: 'ease-out',
      });
    }

    const mediaEl = await renderCaseMedia(filtered[idx]);
    if (mediaEl) {
      runAnim(
        mediaEl,
        [
          { opacity: 0, transform: 'scale(0.88)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: d(420), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
    }

    caseIn(false);
    if (window.innerWidth <= 820) place('case');

    await wait(d(440));
    busy = false;
    document.body.classList.remove('busy');
  }

  async function swapTo(n: number) {
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    if (busy || mode !== 'case' || filtered.length === 0) return;

    if (screenView === 'finder') {
      const target = filtered[(n + filtered.length) % filtered.length];
      await openCaseFromFinder(target.id);
      return;
    }

    busy = true;
    document.body.classList.add('busy');

    idx = (n + filtered.length) % filtered.length;
    lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
    syncFinderChrome();

    caseOut();
    runAnim(screenStage, [{ opacity: 1 }, { opacity: 0 }], {
      duration: d(350),
      easing: 'ease-out',
      fill: 'forwards',
    });

    await wait(d(380));
    clearAnim(screenStage);
    screenStage.style.opacity = '1';

    if (!RM) {
      flashEl.animate([{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], {
        duration: 420,
        easing: 'ease-out',
      });
    }

    const mediaEl = await renderCaseMedia(filtered[idx]);
    if (mediaEl) {
      runAnim(
        mediaEl,
        [
          { opacity: 0, transform: 'scale(1.04)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: d(500), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
    }

    caseIn(false);
    if (window.innerWidth <= 820) place('case');

    await wait(d(520));
    busy = false;
    document.body.classList.remove('busy');
  }

  async function toHero(targetGaze = 0) {
    if (busy || mode !== 'case') return;
    busy = true;
    document.body.classList.add('busy');

    setGaze(targetGaze);
    heroScrollPos = gazeIdx * GAZE_STEP_PX;
    diveReadyAt = performance.now() + 700;

    caseOut();
    runAnim(screenEl, [{ opacity: 1 }, { opacity: 0 }], {
      duration: d(300),
      easing: 'ease-out',
      fill: 'forwards',
    });

    mode = 'hero';
    document.body.classList.remove('is-case');

    frame.style.setProperty('--glide', '.9s');
    if (!RM) frame.classList.add('glide');
    place('hero');

    clearAnim(plate);
    plate.style.visibility = 'visible';
    runAnim(
      plate,
      [
        {
          opacity: 0,
          transform: 'scale(1.12)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(8px)',
        },
        {
          opacity: 1,
          transform: 'scale(1)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(0px)',
        },
      ],
      { duration: d(900), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );

    clearAnim(cutStack);
    runAnim(
      cutStack,
      [
        { opacity: 0, transform: 'scale(1.22)', filter: 'blur(6px)' },
        { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' },
      ],
      {
        duration: d(780),
        delay: d(120),
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'forwards',
      }
    );

    clearAnim(caseplate);
    runAnim(
      caseplate,
      [
        {
          opacity: 1,
          transform: 'scale(1)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(0px)',
        },
        {
          opacity: 0,
          transform: 'scale(0.84)',
          filter: 'hue-rotate(60deg) saturate(1.12) blur(12px)',
        },
      ],
      { duration: d(750), easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }
    );

    await wait(d(250));
    heroIn();

    await wait(d(750));
    stopCurrentScreenMedia();
    clearAnim(caseplate);
    caseplate.style.opacity = '0';
    caseplate.style.transform = 'none';
    clearAnim(cutStack);
    cutStack.style.opacity = '1';
    cutStack.style.transform = 'none';
    clearAnim(plate);
    plate.style.opacity = '1';
    plate.style.transform = 'none';
    clearAnim(screenEl);
    screenEl.style.opacity = '0';

    busy = false;
    document.body.classList.remove('busy');
    frame.classList.remove('glide');
  }

  function goNextCase() {
    if (mode === 'hero') {
      void toCase(0);
      return;
    }
    const filtered = getFilteredCases();
    if (filtered.length === 0) return;
    if (screenView === 'finder') {
      const remembered = lastViewedCaseIdByStation.get(getActiveStation().id);
      const targetId =
        remembered && filtered.some((c) => c.id === remembered) ? remembered : filtered[0].id;
      void openCaseFromFinder(targetId);
      return;
    }
    void swapTo((idx + 1) % filtered.length);
  }

  function goPrevCase() {
    if (mode !== 'case') return;
    const filtered = getFilteredCases();
    if (screenView === 'finder') {
      if (stationIdx > 0) void switchToStation(stationIdx - 1, 'up');
      else void toHero(GIRL_GAZE_FRAMES.length - 1);
      return;
    }
    if (filtered.length <= 1) {
      void enterFinder(true);
      return;
    }
    if (idx === 0) {
      void enterFinder(true);
    } else {
      void swapTo(idx - 1);
    }
  }

  function scrollDownComputer() {
    if (mode === 'hero') {
      void toCase(0);
      return;
    }
    if (stationIdx < stations.length - 1) {
      void switchToStation(stationIdx + 1, 'down');
    }
  }

  function scrollUpComputer() {
    if (mode !== 'case') return;
    if (stationIdx > 0) {
      void switchToStation(stationIdx - 1, 'up');
    } else {
      void toHero(GIRL_GAZE_FRAMES.length - 1);
    }
  }

  function stepHeroGazeByWheel(deltaY: number) {
    const now = performance.now();
    if (deltaY > 0) {
      if (gazeIdx < GIRL_GAZE_FRAMES.length - 1) {
        if (now - lastGazeStepAt < 75) return;
        const clampedStep = Math.min(Math.max(deltaY, 14), GAZE_STEP_PX);
        heroScrollPos = Math.min(HERO_SCROLL_MAX, heroScrollPos + clampedStep);
        const desired = Math.min(
          GIRL_GAZE_FRAMES.length - 1,
          Math.round(heroScrollPos / GAZE_STEP_PX)
        );
        if (desired > gazeIdx) {
          const next = gazeIdx + 1;
          setGaze(next);
          heroScrollPos = next * GAZE_STEP_PX;
          lastGazeStepAt = now;
          if (next === GIRL_GAZE_FRAMES.length - 1) {
            diveReadyAt = now + 400;
          }
        }
        return;
      }
      if (now >= diveReadyAt && deltaY >= 14) {
        wheelLock = now + 900;
        void toCase(0);
      }
      return;
    }

    if (gazeIdx > 0 || heroScrollPos > 0) {
      if (now - lastGazeStepAt < 75) return;
      const clampedStep = Math.min(Math.max(-deltaY, 14), GAZE_STEP_PX);
      heroScrollPos = Math.max(0, heroScrollPos - clampedStep);
      const desired = Math.max(0, Math.round(heroScrollPos / GAZE_STEP_PX));
      if (desired < gazeIdx) {
        const next = gazeIdx - 1;
        setGaze(next);
        heroScrollPos = next * GAZE_STEP_PX;
        lastGazeStepAt = now;
      }
    }
  }

  function startEntrance() {
    if (document.documentElement.dataset.in) return;
    document.documentElement.dataset.in = '1';

    const preEls = $$('.pre');
    if (RM) {
      preEls.forEach((el) => el.classList.remove('pre'));
      return;
    }

    requestAnimationFrame(() => {
      preEls.forEach((el) => el.classList.remove('pre'));

      tags.forEach((el, i) => {
        const a = el.animate(
          [
            { opacity: 0, transform: 'translateY(-40px) rotate(-4deg)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 700, delay: 120 + i * 80, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'both' }
        );
        a.onfinish = () => a.cancel();
      });

      [wm, mWm].forEach((el) => {
        const a = el.animate(
          [
            { opacity: 0, transform: 'translateY(60px)', clipPath: 'inset(100% 0 0 0)' },
            { opacity: 1, transform: 'none', clipPath: 'inset(0)' },
          ],
          { duration: 1100, delay: 260, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }
        );
        a.onfinish = () => a.cancel();
      });

      [scriptEl, mScript].forEach((el) => {
        const a = el.animate(
          [
            { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
            { opacity: 1, clipPath: 'inset(0)' },
          ],
          { duration: 900, delay: 1050, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' }
        );
        a.onfinish = () => a.cancel();
      });

      [badge, mBadge].forEach((el, i) => {
        const a = el.animate(
          [
            { opacity: 0, transform: 'translateY(-120%) rotate(8deg)', offset: 0 },
            { opacity: 1, transform: 'translateY(0) rotate(-2deg)', offset: 0.6 },
            { opacity: 1, transform: 'translateY(0) rotate(1.6deg)', offset: 0.8 },
            { opacity: 1, transform: 'translateY(0) rotate(0deg)', offset: 1 },
          ],
          { duration: 1500, delay: 700, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }
        );
        a.onfinish = () => {
          a.cancel();
          if (i === 0) startSway();
        };
      });

      const ha = hint.animate([{ opacity: 0 }, { opacity: 0.85 }], {
        duration: 600,
        delay: 1800,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'both',
      });
      ha.onfinish = () => ha.cancel();
    });
  }

  // Event wiring
  tag1.addEventListener('click', () => {
    if (mode === 'hero') {
      setGaze(0);
      heroScrollPos = 0;
    } else {
      void toHero(0);
    }
  });
  tag2.addEventListener('click', () => {
    if (mode === 'hero') void toCase(0, 'finder');
    else void enterFinder(true);
  });
  tag3.addEventListener('click', () => callbacks.onToggleLanguage?.());
  tag4.addEventListener('click', (e) => e.preventDefault());
  logo.addEventListener('click', () => void toHero(0));
  prevBtn.addEventListener('click', () => goPrevCase());
  nextBtn.addEventListener('click', () => goNextCase());

  finderBackBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (busy || mode !== 'case') return;
    if (screenView === 'detail') {
      void enterFinder(true);
    } else if (selectedTagKey !== 'ALL') {
      selectedTagKey = 'ALL';
      idx = 0;
      fillSidePanel();
      void renderFinderView();
    } else if (stationIdx > 0) {
      void switchToStation(stationIdx - 1, 'up');
    }
  });

  finderFwdBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (busy || mode !== 'case' || screenView !== 'finder') return;
    const filtered = getFilteredCases();
    if (filtered.length === 0) return;
    const remembered = lastViewedCaseIdByStation.get(getActiveStation().id);
    const targetId =
      remembered && filtered.some((c) => c.id === remembered) ? remembered : filtered[0].id;
    void openCaseFromFinder(targetId);
  });

  descKey?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (busy || mode !== 'case') return;
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    if (screenView === 'detail' && filtered[idx]) {
      const loc = resolveLocalizedCase(filtered[idx]);
      const k = normalizeTagKey(loc.keyLabel || '');
      void enterFinder(true, k || 'ALL');
    } else if (screenView === 'finder' && selectedTagKey !== 'ALL') {
      selectedTagKey = 'ALL';
      fillSidePanel();
      void renderFinderView();
    }
  });

  screenExpandBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (mode === 'case' && screenView === 'detail' && !busy) {
      const filtered = getFilteredCases();
      if (filtered[idx]) callbacks.onOpenDetail?.(filtered[idx]);
    }
  });

  screenHit.addEventListener('click', () => goNextCase());
  screenHit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goNextCase();
    }
  });

  let wheelLock = 0;
  window.addEventListener(
    'wheel',
    (e) => {
      if (modalOpen) return;

      // Allow scrolling inside .finder-grid or .finder-sidebar when overflowing
      if (mode === 'case' && screenView === 'finder') {
        const target = e.target as HTMLElement | null;
        const gridEl = target?.closest('.finder-grid') as HTMLElement | null;
        if (gridEl && gridEl.scrollHeight > gridEl.clientHeight + 2) {
          const atTop = gridEl.scrollTop <= 1;
          const atBottom = gridEl.scrollTop + gridEl.clientHeight >= gridEl.scrollHeight - 2;
          if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
            return; // native scroll inside Finder grid
          }
        }
      }

      e.preventDefault();
      const now = performance.now();
      if (busy || now < wheelLock) return;
      if (mode === 'hero') {
        if (Math.abs(e.deltaY) < 4) return;
        stepHeroGazeByWheel(e.deltaY);
        return;
      }
      if (Math.abs(e.deltaY) < 18) return;
      wheelLock = now + 750;
      if (e.deltaY > 0) scrollDownComputer();
      else scrollUpComputer();
    },
    { passive: false }
  );

  let tx = 0;
  let ty = 0;
  let tActive = false;
  let touchStartGaze = 0;
  let touchStartHeroScroll = 0;

  window.addEventListener(
    'touchstart',
    (e) => {
      if (modalOpen || e.touches.length !== 1) return;
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
      tActive = true;
      touchStartGaze = gazeIdx;
      touchStartHeroScroll = heroScrollPos;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (modalOpen) return;
      if (mode === 'case' && screenView === 'finder') {
        const target = e.target as HTMLElement | null;
        const gridEl = target?.closest('.finder-grid') as HTMLElement | null;
        if (gridEl && gridEl.scrollHeight > gridEl.clientHeight + 2) {
          return;
        }
      }
      e.preventDefault();
      if (!tActive || busy || mode !== 'hero' || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - ty;
      const nextScroll = Math.max(0, Math.min(HERO_SCROLL_MAX, touchStartHeroScroll - dy * 1.1));
      heroScrollPos = nextScroll;
      const desired = Math.max(
        0,
        Math.min(GIRL_GAZE_FRAMES.length - 1, Math.round(nextScroll / GAZE_STEP_PX))
      );
      if (setGaze(desired) && desired === GIRL_GAZE_FRAMES.length - 1) {
        diveReadyAt = performance.now() + 350;
      }
    },
    { passive: false }
  );

  window.addEventListener(
    'touchend',
    (e) => {
      if (modalOpen || !tActive || busy) return;
      tActive = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - tx;
      const dy = t.clientY - ty;
      if (mode === 'hero') {
        if (
          touchStartGaze === GIRL_GAZE_FRAMES.length - 1 &&
          dy <= -45 &&
          Math.abs(dy) >= Math.abs(dx)
        ) {
          void toCase(0);
        }
        return;
      }
      if (Math.abs(dy) >= 45 && Math.abs(dy) >= Math.abs(dx)) {
        if (dy < 0) scrollDownComputer();
        else scrollUpComputer();
      } else if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goNextCase();
        else goPrevCase();
      }
    },
    { passive: true }
  );

  window.addEventListener('keydown', (e) => {
    if (e.shiftKey && (e.key === 'S' || e.key === 's')) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        callbacks.onOpenAdmin?.();
        return;
      }
    }
    if (modalOpen || busy) return;
    const k = e.key;
    if (mode === 'hero') {
      if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') {
        e.preventDefault();
        if (gazeIdx < GIRL_GAZE_FRAMES.length - 1) {
          const next = gazeIdx + 1;
          setGaze(next);
          heroScrollPos = next * GAZE_STEP_PX;
          if (next === GIRL_GAZE_FRAMES.length - 1) diveReadyAt = performance.now() + 350;
        } else {
          void toCase(0);
        }
      } else if (k === 'ArrowUp' || k === 'PageUp') {
        e.preventDefault();
        if (gazeIdx > 0) {
          const next = gazeIdx - 1;
          setGaze(next);
          heroScrollPos = next * GAZE_STEP_PX;
        }
      }
      return;
    }

    if (k === 'ArrowDown' || k === 'PageDown') {
      e.preventDefault();
      scrollDownComputer();
    } else if (k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault();
      scrollUpComputer();
    } else if (k === 'ArrowRight' || k === ' ') {
      e.preventDefault();
      goNextCase();
    } else if (k === 'ArrowLeft') {
      e.preventDefault();
      goPrevCase();
    } else if (k === 'Escape' && screenView === 'detail') {
      e.preventDefault();
      void enterFinder(true);
    }
  });

  window.addEventListener('resize', () => {
    frame.classList.remove('glide');
    place(mode);
    if (mode === 'case') fitTicketTitle();
  });

  applyLanguageUI();
  place('hero');

  const cutFramesReady = Promise.all(
    cutFrames.map((imgEl) =>
      imgEl.complete
        ? imgEl.decode?.().catch(() => {}) ?? Promise.resolve()
        : new Promise<void>((res) => {
            imgEl.addEventListener(
              'load',
              () => {
                if (typeof imgEl.decode === 'function') {
                  imgEl.decode().catch(() => {}).finally(res);
                } else {
                  res();
                }
              },
              { once: true }
            );
            imgEl.addEventListener('error', () => res(), { once: true });
          })
    )
  );

  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => {
    if (mode === 'case') fitTicketTitle();
  });

  Promise.race([Promise.all([fontsReady, plateReady, cutFramesReady]), wait(2500)]).then(
    startEntrance
  );
  setTimeout(startEntrance, 4000);

  return {
    setCases(items: PortfolioCase[]) {
      cases = items.length > 0 ? items : [...STARTER_CASES];
      if (mode === 'case' && !busy) {
        const filtered = getFilteredCases();
        if (idx >= filtered.length) idx = Math.max(0, filtered.length - 1);
        renderStationDock();
        syncFinderChrome();
        fillSidePanel();
        getDescChildren().forEach((el) => {
          el.style.opacity = '1';
        });
        if (screenView === 'finder' || filtered.length === 0) {
          screenView = 'finder';
          syncFinderChrome();
          fillSidePanel();
          void renderFinderView();
        } else {
          void renderCaseMedia(filtered[idx]);
        }
      }
    },
    setStations(items: ComputerStation[]) {
      stations = items.length > 0 ? items : [...DEFAULT_STATIONS];
      if (stationIdx >= stations.length) stationIdx = Math.max(0, stations.length - 1);
      renderStationDock();
      if (mode === 'case' && !busy) {
        syncFinderChrome();
        fillSidePanel();
        if (screenView === 'finder') void renderFinderView();
      }
    },
    setLanguage(nextLang: Lang) {
      lang = nextLang;
      applyLanguageUI();
    },
    setModalOpen(open: boolean) {
      modalOpen = open;
    },
    async jumpToCase(caseId: string) {
      const foundCase = cases.find((c) => c.id === caseId);
      if (!foundCase) {
        await toCase(0);
        return;
      }
      const stId = foundCase.stationId || 'station_1';
      let targetStIdx = stations.findIndex((s) => s.id === stId);
      if (targetStIdx < 0) targetStIdx = 0;

      const stCases = cases.filter((c) => (c.stationId || 'station_1') === stations[targetStIdx].id);
      const caseIndexInSt = Math.max(
        0,
        stCases.findIndex((c) => c.id === caseId)
      );

      if (mode === 'hero') {
        await toCase(targetStIdx, 'detail', caseIndexInSt, 'ALL');
      } else if (targetStIdx !== stationIdx || selectedTagKey !== 'ALL') {
        await switchToStation(
          targetStIdx,
          targetStIdx >= stationIdx ? 'down' : 'up',
          'detail',
          caseId,
          'ALL'
        );
      } else if (screenView === 'finder') {
        await openCaseFromFinder(caseId);
      } else {
        await swapTo(caseIndexInSt);
      }
    },
    async jumpToStation(stationId: string) {
      let targetStIdx = stations.findIndex((s) => s.id === stationId);
      if (targetStIdx < 0) targetStIdx = 0;
      if (mode === 'hero') {
        await toCase(targetStIdx);
      } else if (targetStIdx !== stationIdx) {
        await switchToStation(targetStIdx, targetStIdx > stationIdx ? 'down' : 'up');
      }
    },
    toHero: () => toHero(0),
    toCase: () => toCase(0),
  };
}
