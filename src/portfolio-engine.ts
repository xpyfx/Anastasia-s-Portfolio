import { STARTER_CASE_ZH, UI_COPY, type Lang } from './i18n';
import {
  extractAssetVideoId,
  extractGoogleDriveId,
  formatFileSize,
  getAssetMeta,
  getFileExtensionBadge,
  loadAssetBlobUrl,
  sanitizeHttpUrl,
  STARTER_CASES,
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
  setLanguage: (lang: Lang) => void;
  setModalOpen: (open: boolean) => void;
  jumpToCase: (caseId: string) => Promise<void>;
  toHero: () => Promise<void>;
  toCase: () => Promise<void>;
}

export function initPortfolioEngine(
  initialLang: Lang,
  callbacks: EngineCallbacks
): PortfolioEngine {
  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));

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
            let rL = 0, gL = 0, bL = 0;
            for (let k = -2; k <= 0; k++) {
              const idxL = (y * w + (xLeftSample + k)) * 4;
              rL += data[idxL];
              gL += data[idxL + 1];
              bL += data[idxL + 2];
            }
            rL /= 3;
            gL /= 3;
            bL /= 3;

            let rR = 0, gR = 0, bR = 0;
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
  let cases: PortfolioCase[] = [...STARTER_CASES];
  let mode: 'hero' | 'case' = 'hero';
  let idx = 0;
  let busy = false;
  let modalOpen = false;
  let currentVideoEl: HTMLVideoElement | null = null;
  let galleryIdx = 0;
  let activeRenderToken = 0;

  let gazeIdx = 0;
  let heroScrollPos = 0;
  let lastGazeStepAt = 0;
  let diveReadyAt = 0;

  function setGaze(nextIdx: number): boolean {
    const clamped = Math.max(0, Math.min(GIRL_GAZE_FRAMES.length - 1, nextIdx));
    if (clamped === gazeIdx) return false;
    cutFrames[gazeIdx]?.classList.remove('is-active');
    cutFrames[clamped]?.classList.add('is-active');
    gazeIdx = clamped;
    return true;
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
    if (mode === 'case') {
      fillCase(idx);
      if (!busy) void renderCaseMedia(cases[idx]);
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
      const navH = 0.022 * H + 42 + 22;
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
    const fit = (H - top - 28 * u) / (762 - 79);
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

  function resolveLocalizedCase(c: PortfolioCase) {
    if (lang === 'zh' && STARTER_CASE_ZH[c.id] && c.isStarterFallback) {
      const zh = STARTER_CASE_ZH[c.id];
      return {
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

  function fillCase(i: number) {
    const raw = cases[i] || STARTER_CASES[0];
    const c = resolveLocalizedCase(raw);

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
      String(i + 1).padStart(2, '0') + ' / ' + String(cases.length).padStart(2, '0');
    prevBtn.classList.toggle('dim', i === 0);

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

    // 1C. Direct MP4 / WebM URL (no crossOrigin='anonymous' so third-party CDNs work without CORS)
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

    // 2. YouTube Embed (Auto-play muted loop over thumbnail backdrop)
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

  function escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function caseIn(i: number, first: boolean) {
    fillCase(i);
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

  async function arriveCase(first: boolean, targetIdx = 0) {
    mode = 'case';
    idx = Math.max(0, Math.min(targetIdx, cases.length - 1));
    document.body.classList.add('is-case');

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

    const mediaEl = await renderCaseMedia(cases[idx]);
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

    caseIn(idx, first);
    if (window.innerWidth <= 820) place('case');

    await wait(d(700));
    busy = false;
    document.body.classList.remove('busy');
    frame.classList.remove('glide');
  }

  async function toCase(targetIdx = 0) {
    if (busy || mode === 'case') return;
    busy = true;
    document.body.classList.add('busy');

    heroOut();
    await wait(d(260));

    fillCase(targetIdx);

    if (RM) {
      frame.classList.remove('glide');
      place('case');
      clearAnim(plate);
      plate.style.visibility = 'hidden';
      clearAnim(cutStack);
      cutStack.style.opacity = '0';
      clearAnim(caseplate);
      caseplate.style.opacity = '1';
      await arriveCase(true, targetIdx);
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

    await arriveCase(true, targetIdx);
  }

  async function swapTo(n: number) {
    if (busy || mode !== 'case' || cases.length === 0) return;
    busy = true;
    document.body.classList.add('busy');

    idx = (n + cases.length) % cases.length;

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

    const mediaEl = await renderCaseMedia(cases[idx]);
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

    caseIn(idx, false);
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

  function goNext() {
    if (mode === 'hero') void toCase(0);
    else void swapTo((idx + 1) % cases.length);
  }

  function goPrev() {
    if (mode === 'case') {
      if (idx === 0) void toHero(GIRL_GAZE_FRAMES.length - 1);
      else void swapTo(idx - 1);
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

    // Scrolling up reverses eyes from right to left (5 -> 4 -> 3 -> 2 -> 1)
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
            { opacity: 1, transform: 'translateY(0) rotate(-3deg)', offset: 0.6 },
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
  tag2.addEventListener('click', () => void toCase(0));
  tag3.addEventListener('click', () => callbacks.onToggleLanguage?.());
  tag4.addEventListener('click', (e) => e.preventDefault());
  logo.addEventListener('click', () => void toHero(0));
  prevBtn.addEventListener('click', () => goPrev());
  nextBtn.addEventListener('click', () => goNext());
  screenExpandBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (mode === 'case' && !busy) {
      callbacks.onOpenDetail?.(cases[idx] || STARTER_CASES[0]);
    }
  });
  screenHit.addEventListener('click', () => goNext());
  screenHit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      goNext();
    }
  });

  let wheelLock = 0;
  window.addEventListener(
    'wheel',
    (e) => {
      if (modalOpen) return;
      e.preventDefault();
      const now = performance.now();
      if (busy || now < wheelLock) return;
      if (mode === 'hero') {
        if (Math.abs(e.deltaY) < 4) return;
        stepHeroGazeByWheel(e.deltaY);
        return;
      }
      if (Math.abs(e.deltaY) < 18) return;
      wheelLock = now + 900;
      if (e.deltaY > 0) goNext();
      else goPrev();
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
      if (Math.abs(dy) >= 40 && Math.abs(dy) >= Math.abs(dx)) {
        if (dy < 0) goNext();
        else goPrev();
      } else if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) goNext();
        else goPrev();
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

    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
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

  Promise.race([Promise.all([fontsReady, plateReady, cutFramesReady]), wait(2500)]).then(startEntrance);
  setTimeout(startEntrance, 4000);

  return {
    setCases(items: PortfolioCase[]) {
      cases = items.length > 0 ? items : [...STARTER_CASES];
      if (idx >= cases.length) idx = cases.length - 1;
      if (mode === 'case' && !busy) {
        fillCase(idx);
        getDescChildren().forEach((el) => {
          el.style.opacity = '1';
        });
        void renderCaseMedia(cases[idx]);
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
      const found = cases.findIndex((c) => c.id === caseId);
      const target = found >= 0 ? found : 0;
      if (mode === 'hero') {
        await toCase(target);
      } else {
        await swapTo(target);
      }
    },
    toHero: () => toHero(0),
    toCase: () => toCase(0),
  };
}
