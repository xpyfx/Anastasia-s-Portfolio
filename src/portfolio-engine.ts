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
  loadPdfFirstPageThumbUrl,
  sanitizeHttpUrl,
  STARTER_CASES,
  type ComputerStation,
  type PortfolioAssetMeta,
  type PortfolioCase,
} from './portfolio-store';

const BASE = import.meta.env.BASE_URL || './';
const resolvePublic = (p: string) =>
  `${BASE.endsWith('/') ? BASE : BASE + '/'}${p.replace(/^\//, '')}`;

const HX = (u: string) =>
  'https://images.higgs.ai/?default=1&output=webp&url=' + encodeURIComponent(u) + '&w=2048&q=85';
const CF = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

const ASSETS = {
  deskPlate: resolvePublic('assets/aistudio/image_eacbf8d5.webp'),
  casePlate: HX(CF + 'hf_20261111_001031_4a7c3fd9-2168-4219-9736-096a17bbb0e2.png'),
  badge:
    'https://images.higgs.ai/?default=1&output=webp&url=' +
    encodeURIComponent(CF + 'hf_20261111_001143_65c037e6-0768-4b12-9f17-17be132ce16b.png') +
    '&w=1200&q=85',
};

const GIRL_GAZE_FRAMES = [
  resolvePublic('assets/aistudio/1_9ea8ae2f.webp'),
  resolvePublic('assets/aistudio/2_9d77c586.webp'),
  resolvePublic('assets/aistudio/3_fbc36f62.webp'),
  resolvePublic('assets/aistudio/4_f53ece89.webp'),
  resolvePublic('assets/aistudio/5_009a6150.webp'),
] as const;

const NAV_ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  portfolio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`,
  discuss: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><line x1="20.5" y1="20.5" x2="16.35" y2="16.35"/></svg>`,
};

const STATION_ICONS = [
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M8 21h8M12 17v4"/></svg>`,
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/></svg>`,
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2.5"/></svg>`,
];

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

  const finderBar = $('.finder-bar');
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

  if (!document.getElementById('anastasia-glass-dock-style')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'anastasia-glass-dock-style';
    styleEl.textContent = `
      /* Hide scattered top floating tags; everything lives neatly in the centered bottom glass Dock */
      .tag.t1, .tag.t2, .tag.t3, .tag.t4 {
        display: none !important;
      }

      /* Finder Top Bar Layout: guarantee top-right circular search icon is always visible */
      .finder-bar {
        display: flex !important;
        align-items: center !important;
        gap: 8px !important;
        width: 100% !important;
        box-sizing: border-box !important;
        padding-right: 14px !important;
        overflow: visible !important;
        z-index: 20 !important;
      }
      .finder-crumb {
        flex: 1 1 auto !important;
        min-width: 0 !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
      }
      .finder-count {
        flex-shrink: 0 !important;
      }

      /* macOS 26 Tahoe Liquid Glass Segmented [<] [>] Capsule Pill */
      .finder-back-lbl {
        display: none !important;
      }
      .finder-nav-capsule {
        display: inline-flex !important;
        align-items: center !important;
        gap: 3px !important;
        padding: 3px !important;
        border-radius: 999px !important;
        background: rgba(255, 255, 255, 0.12) !important;
        backdrop-filter: blur(18px) saturate(165%) !important;
        -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
        border: 1px solid rgba(255, 255, 255, 0.24) !important;
        box-shadow: 0 4px 12px rgba(3, 12, 28, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.32) !important;
        flex-shrink: 0 !important;
      }
      .finder-nav-capsule .finder-back-btn,
      .finder-nav-capsule .finder-fwd-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 24px !important;
        height: 24px !important;
        min-width: 24px !important;
        padding: 0 !important;
        margin: 0 !important;
        border-radius: 999px !important;
        border: none !important;
        background: rgba(255, 255, 255, 0.22) !important;
        color: #ffffff !important;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45) !important;
        transition: background 0.2s ease, opacity 0.2s ease, transform 0.18s ease !important;
      }
      .finder-nav-capsule .finder-back-btn:not(:disabled):hover,
      .finder-nav-capsule .finder-fwd-btn:not(:disabled):hover {
        background: rgba(255, 255, 255, 0.36) !important;
      }
      .finder-nav-capsule .finder-back-btn:disabled,
      .finder-nav-capsule .finder-fwd-btn:disabled {
        background: transparent !important;
        box-shadow: none !important;
        opacity: 0.34 !important;
      }

      /* Top-right Circular Glass Search Button & Expandable Glass Input */
      .finder-search-wrap {
        position: relative !important;
        z-index: 30 !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        flex-shrink: 0 !important;
      }
      .finder-search-input {
        width: 0;
        opacity: 0;
        padding: 0;
        height: 26px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.34);
        background: rgba(10, 24, 48, 0.82);
        backdrop-filter: blur(18px) saturate(165%);
        -webkit-backdrop-filter: blur(18px) saturate(165%);
        color: #ffffff;
        font-size: 12px;
        outline: none;
        pointer-events: none;
        transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease, padding 0.28s ease;
      }
      .finder-search-input::placeholder {
        color: rgba(255, 255, 255, 0.58);
      }
      .finder-search-wrap.is-open .finder-search-input {
        width: 148px;
        opacity: 1;
        padding: 0 11px;
        pointer-events: auto;
      }
      .finder-search-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 26px !important;
        height: 26px !important;
        min-width: 26px !important;
        border-radius: 999px !important;
        border: 1px solid rgba(255, 255, 255, 0.34) !important;
        background: rgba(255, 255, 255, 0.18) !important;
        backdrop-filter: blur(18px) saturate(165%) !important;
        -webkit-backdrop-filter: blur(18px) saturate(165%) !important;
        box-shadow: 0 4px 12px rgba(3, 12, 28, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.44) !important;
        color: #ffffff !important;
        cursor: pointer !important;
        transition: background 0.2s ease, transform 0.2s ease !important;
      }
      .finder-search-btn:hover,
      .finder-search-wrap.is-open .finder-search-btn {
        background: rgba(255, 255, 255, 0.34) !important;
      }
      .finder-search-btn svg {
        width: 13px !important;
        height: 13px !important;
        display: block !important;
      }

      /* CRITICAL FIX: Hide finder-shell when viewing a single work in detail mode so screen-stage is never covered */
      .screen:not(.is-finder) .finder-shell {
        display: none !important;
        pointer-events: none !important;
      }
      .screen:not(.is-finder) .screen-stage {
        display: flex !important;
        opacity: 1 !important;
        z-index: 4 !important;
      }

      /* Floating Detached Frosted Glass Sidebar with Right-edge Drop Shadow + Dedicated Scrollable Grid */
      .finder-shell {
        position: relative !important;
        display: flex !important;
        align-items: stretch !important;
        flex: 1 1 auto !important;
        min-height: 0 !important;
        height: calc(100% - 44px) !important;
        gap: 12px !important;
        padding: 10px 12px 12px 10px !important;
        overflow: hidden !important;
        z-index: 5 !important;
      }
      .finder-sidebar {
        position: relative !important;
        flex-shrink: 0 !important;
        overflow-y: auto !important;
        border-radius: 18px !important;
        background: linear-gradient(
          165deg,
          rgba(255, 255, 255, 0.16) 0%,
          rgba(255, 255, 255, 0.08) 100%
        ) !important;
        backdrop-filter: blur(26px) saturate(185%) !important;
        -webkit-backdrop-filter: blur(26px) saturate(185%) !important;
        border: 1px solid rgba(255, 255, 255, 0.28) !important;
        box-shadow:
          12px 0 28px -4px rgba(2, 10, 26, 0.52),
          0 12px 32px rgba(2, 10, 26, 0.38),
          inset 0 1px 0 rgba(255, 255, 255, 0.42),
          inset -1px 0 0 rgba(255, 255, 255, 0.14) !important;
        padding: 12px 10px !important;
        z-index: 6 !important;
      }
      .finder-main {
        flex: 1 1 auto !important;
        min-width: 0 !important;
        min-height: 0 !important;
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
      }
      .finder-tags-bar {
        flex-shrink: 0 !important;
      }
      .finder-grid {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overscroll-behavior: contain !important;
        padding-right: 4px !important;
        padding-bottom: 18px !important;
      }

      /* Sidebar Items with Icons & Sliding Translucent Glass Capsule */
      .finder-side-stations,
      .finder-side-tags {
        position: relative !important;
      }
      .finder-side-item {
        position: relative !important;
        z-index: 2 !important;
        background: transparent !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
        transition: color 0.22s ease !important;
      }
      .finder-side-item .lbl {
        display: inline-flex !important;
        align-items: center !important;
        gap: 7px !important;
        min-width: 0 !important;
      }
      .finder-side-item .side-ico {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 15px !important;
        height: 15px !important;
        flex-shrink: 0 !important;
        opacity: 0.9 !important;
      }
      .finder-side-item .side-ico svg {
        width: 14px !important;
        height: 14px !important;
      }
      .finder-side-item.is-active {
        background: transparent !important;
        box-shadow: none !important;
      }
      .finder-glass-pill {
        position: absolute;
        left: 0;
        right: 0;
        top: 0;
        height: 30px;
        border-radius: 999px;
        pointer-events: none;
        z-index: 1;
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0.14));
        backdrop-filter: blur(14px) saturate(165%);
        -webkit-backdrop-filter: blur(14px) saturate(165%);
        border: 1px solid rgba(255, 255, 255, 0.54);
        box-shadow:
          0 4px 14px rgba(6, 20, 44, 0.18),
          inset 0 1px 0 rgba(255, 255, 255, 0.78),
          inset 0 -1px 0 rgba(255, 255, 255, 0.2);
        transform-origin: center center;
        will-change: transform, height;
      }

      /* Finder Thumbnail Cards */
      .finder-card {
        position: relative !important;
        display: flex !important;
        flex-direction: column !important;
        border-radius: 14px !important;
        background: rgba(255, 255, 255, 0.12) !important;
        backdrop-filter: blur(16px) saturate(155%) !important;
        -webkit-backdrop-filter: blur(16px) saturate(155%) !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
        box-shadow: 0 8px 24px rgba(4, 15, 34, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.25) !important;
        transform-style: preserve-3d;
        will-change: transform;
        cursor: pointer !important;
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease !important;
      }
      .finder-card .finder-thumb {
        width: 100% !important;
        aspect-ratio: 16 / 10 !important;
        min-height: 82px !important;
        border-radius: 10px !important;
        overflow: hidden !important;
        position: relative !important;
        flex-shrink: 0 !important;
      }
      .finder-card .finder-thumb img,
      .finder-card .finder-thumb video {
        width: 100% !important;
        height: 100% !important;
        object-fit: cover !important;
        display: block !important;
      }
      .finder-card::before {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        opacity: var(--spot-o, 0);
        transition: opacity 0.25s ease;
        background: radial-gradient(
          210px circle at var(--mx, 50%) var(--my, 50%),
          rgba(255, 255, 255, 0.32),
          rgba(165, 216, 255, 0.12) 45%,
          transparent 75%
        );
        z-index: 4;
      }
      .finder-card::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: inherit;
        padding: 1.5px;
        pointer-events: none;
        opacity: var(--spot-o, 0);
        transition: opacity 0.25s ease;
        background: radial-gradient(
          150px circle at var(--mx, 50%) var(--my, 50%),
          rgba(255, 255, 255, 0.95),
          rgba(125, 211, 252, 0.5) 45%,
          transparent 75%
        );
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
        z-index: 5;
      }

      /* Floating Centered Glass Dock */
      .station-dock {
        position: fixed !important;
        left: 50% !important;
        bottom: 18px !important;
        right: auto !important;
        top: auto !important;
        transform: translateX(-50%) !important;
        opacity: 1 !important;
        pointer-events: auto !important;
        visibility: visible !important;
        overflow: visible !important;
        height: auto !important;
        min-height: 58px !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 10px !important;
        padding: 8px 14px !important;
        border-radius: 999px !important;
        background: rgba(12, 34, 64, 0.52) !important;
        backdrop-filter: blur(22px) saturate(180%) !important;
        -webkit-backdrop-filter: blur(22px) saturate(180%) !important;
        border: 1px solid rgba(255, 255, 255, 0.28) !important;
        box-shadow: 0 14px 36px rgba(3, 12, 28, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.34) !important;
        z-index: 45 !important;
      }
      .station-dock .station-pill {
        position: relative !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 42px !important;
        height: 42px !important;
        min-width: 42px !important;
        padding: 0 !important;
        margin: 0 !important;
        border-radius: 999px !important;
        background: rgba(255, 255, 255, 0.14) !important;
        border: 1px solid rgba(255, 255, 255, 0.24) !important;
        color: #ffffff !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        letter-spacing: 0.02em !important;
        cursor: pointer !important;
        transform-origin: bottom center !important;
        transform: translateY(var(--dock-ty, 0px)) scale(var(--dock-scale, 1)) !important;
        transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease !important;
        z-index: 2;
      }
      .station-dock .station-pill:hover {
        z-index: 10;
      }
      .station-dock .station-pill svg {
        width: 19px;
        height: 19px;
        pointer-events: none;
      }
      .station-dock .station-pill.is-active {
        background: rgba(255, 255, 255, 0.94) !important;
        color: #081d38 !important;
        border-color: #ffffff !important;
        box-shadow: 0 6px 18px rgba(255, 255, 255, 0.35) !important;
      }
      .station-dock .station-pill.is-active::after {
        content: '';
        position: absolute;
        bottom: -5px;
        width: 4px;
        height: 4px;
        border-radius: 999px;
        background: #ffffff;
      }
      .station-dock .dock-sep {
        width: 1px;
        height: 22px;
        background: rgba(255, 255, 255, 0.22);
        margin: 0 2px;
        flex-shrink: 0;
      }
      .hint {
        bottom: 86px !important;
      }

      /* Recent.design-style FLIP Fullscreen Lightbox Overlay */
      .ana-lightbox {
        position: fixed;
        inset: 0;
        z-index: 120;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 36px 86px;
        background: rgba(6, 15, 32, 0.68);
        backdrop-filter: blur(22px) saturate(165%);
        -webkit-backdrop-filter: blur(22px) saturate(165%);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.34s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ana-lightbox.is-open {
        opacity: 1;
        pointer-events: auto;
      }
      .ana-lb-panel {
        position: relative;
        width: min(1160px, 100%);
        height: min(740px, 86vh);
        display: grid;
        grid-template-columns: 330px minmax(0, 1fr);
        border-radius: 26px;
        overflow: hidden;
        background: rgba(14, 28, 52, 0.84);
        border: 1px solid rgba(255, 255, 255, 0.24);
        box-shadow: 0 34px 90px rgba(2, 8, 22, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.3);
      }
      .ana-lb-left {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 26px 24px;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.03) 100%);
        border-right: 1px solid rgba(255, 255, 255, 0.14);
        overflow-y: auto;
        color: #f8fafc;
      }
      .ana-lb-ticket {
        background: #f8fafc;
        color: #0f172a;
        border-radius: 14px;
        padding: 16px 18px;
        box-shadow: 0 10px 24px rgba(2, 8, 22, 0.28);
        margin-bottom: 18px;
      }
      .ana-lb-ticket-title {
        font-size: 22px;
        font-weight: 800;
        line-height: 1.25;
        margin-bottom: 10px;
        color: #09152a;
      }
      .ana-lb-ticket-row {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.05em;
        color: #475569;
        padding: 4px 0;
        border-top: 1px dashed rgba(15, 23, 42, 0.16);
      }
      .ana-lb-kicker {
        display: inline-block;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.06em;
        color: #93c5fd;
        margin-bottom: 10px;
      }
      .ana-lb-desc {
        font-size: 14px;
        line-height: 1.68;
        color: rgba(248, 250, 252, 0.88);
        white-space: pre-wrap;
        margin-bottom: 16px;
      }
      .ana-lb-links {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 8px;
      }
      .ana-lb-link-btn {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        padding: 9px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.2);
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        text-decoration: none;
        cursor: pointer;
        transition: background 0.2s ease;
      }
      .ana-lb-link-btn:hover {
        background: rgba(255, 255, 255, 0.22);
      }
      .ana-lb-counter {
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: rgba(255, 255, 255, 0.56);
        padding-top: 14px;
      }
      .ana-lb-right {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: radial-gradient(circle at center, rgba(255, 255, 255, 0.06), rgba(4, 10, 22, 0.55));
        overflow: hidden;
      }
      .ana-lb-media-box {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        transform-origin: center center;
        will-change: transform, opacity;
      }
      .ana-lb-media-box img,
      .ana-lb-media-box video {
        max-width: 100%;
        max-height: 100%;
        border-radius: 14px;
        object-fit: contain;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.5);
      }
      .ana-lb-media-box iframe {
        width: 100%;
        height: 100%;
        border: none;
        border-radius: 14px;
      }
      .ana-lb-close {
        position: absolute;
        top: 16px;
        right: 16px;
        z-index: 15;
        width: 36px;
        height: 36px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background: rgba(15, 23, 42, 0.62);
        backdrop-filter: blur(12px);
        color: #ffffff;
        font-size: 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.2s ease, transform 0.2s ease;
      }
      .ana-lb-close:hover {
        background: rgba(255, 255, 255, 0.26);
        transform: scale(1.06);
      }
      .ana-lb-arrow {
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        z-index: 130;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        background: none;
        border: none;
        color: #ffffff;
        cursor: pointer;
        transition: transform 0.2s ease, opacity 0.2s ease;
      }
      .ana-lb-arrow.prev { left: 22px; }
      .ana-lb-arrow.next { right: 22px; }
      .ana-lb-arrow .circle {
        width: 44px;
        height: 44px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.34);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
      }
      .ana-lb-arrow:hover .circle {
        background: rgba(255, 255, 255, 0.32);
        transform: scale(1.08);
      }
      .ana-lb-arrow .lbl {
        font-size: 11px;
        font-weight: 600;
        text-align: center;
        line-height: 1.25;
        opacity: 0.85;
      }
      .ana-lb-gallery-bar {
        position: absolute;
        bottom: 18px;
        left: 50%;
        transform: translateX(-50%);
        display: inline-flex;
        align-items: center;
        gap: 12px;
        padding: 6px 14px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.72);
        backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.24);
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
      }
      .ana-lb-gallery-bar button {
        background: none;
        border: none;
        color: #ffffff;
        font-size: 16px;
        cursor: pointer;
        padding: 0 4px;
      }
      @media (max-width: 820px) {
        .ana-lightbox { padding: 16px; }
        .ana-lb-panel {
          grid-template-columns: 1fr;
          grid-template-rows: minmax(0, 1fr) auto;
          height: 88vh;
        }
        .ana-lb-left { order: 2; max-height: 36vh; border-right: none; border-top: 1px solid rgba(255,255,255,0.14); }
        .ana-lb-right { order: 1; }
      }

      /* Native Computer PDF Viewer inside .screen-stage */
      .screen-pdf-wrap {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #1e293b;
        z-index: 10;
        pointer-events: auto;
        display: flex;
        flex-direction: column;
      }
      .screen-pdf-tabs {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        background: rgba(8, 22, 42, 0.92);
        border-bottom: 1px solid rgba(255, 255, 255, 0.14);
        overflow-x: auto;
        flex-shrink: 0;
      }
      .screen-pdf-tab {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: 220px;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.88);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-decoration: none;
        flex-shrink: 0;
        transition: background 0.18s ease, color 0.18s ease;
      }
      .screen-pdf-tab:hover {
        background: rgba(255, 255, 255, 0.2);
      }
      .screen-pdf-tab.is-active {
        background: rgba(255, 255, 255, 0.94);
        color: #081d38;
        border-color: #ffffff;
      }
      .screen-pdf-body {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        width: 100%;
      }
      .screen-pdf-iframe {
        width: 100%;
        height: 100%;
        border: 0;
        display: block;
        background: #1e293b;
      }
      .screen.is-pdf-playing .screen-hit,
      .screen.is-linked-image .screen-hit {
        display: none !important;
        pointer-events: none !important;
      }
      .screen.is-pdf-playing .screen-expand-btn {
        z-index: 25 !important;
        bottom: 58px !important;
        right: 22px !important;
      }

      /* Direct Link Overlay for Web Design / Linked Image Previews */
      .screen-link-cover {
        position: absolute;
        inset: 0;
        z-index: 6;
        pointer-events: auto;
        cursor: pointer;
        display: block;
        text-decoration: none;
      }
      .screen-link-badge {
        position: absolute;
        top: 14px;
        right: 14px;
        width: 34px;
        height: 34px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(8, 22, 42, 0.68);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.34);
        color: #ffffff;
        font-size: 15px;
        font-weight: 700;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.32);
        opacity: 0.78;
        transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, color 0.2s ease;
      }
      .screen-link-cover:hover .screen-link-badge {
        opacity: 1;
        transform: scale(1.08);
        background: rgba(255, 255, 255, 0.94);
        color: #081d38;
      }
      .ana-lb-media-link {
        display: flex;
        align-items: center;
        justify-content: center;
        max-width: 100%;
        max-height: 100%;
        cursor: pointer;
        text-decoration: none;
      }
    `;
    document.head.appendChild(styleEl);
  }

  // Wrap [<] [>] into a single macOS Tahoe Liquid Glass segmented capsule pill
  if (finderBackBtn && finderFwdBtn && !finderBackBtn.closest('.finder-nav-capsule')) {
    const capsule = document.createElement('div');
    capsule.className = 'finder-nav-capsule';
    finderBackBtn.parentNode?.insertBefore(capsule, finderBackBtn);
    capsule.appendChild(finderBackBtn);
    capsule.appendChild(finderFwdBtn);
  }

  // Top-right circular glass Search button + real-time keyword filtering input (placed right before finderCount so it never clips)
  let searchQuery = '';
  let searchInputEl: HTMLInputElement | null = null;
  if (finderBar && !finderBar.querySelector('.finder-search-wrap')) {
    const searchWrap = document.createElement('div');
    searchWrap.className = 'finder-search-wrap';

    const input = document.createElement('input');
    input.type = 'search';
    input.className = 'finder-search-input';
    input.placeholder = '搜尋關鍵字...';
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('input', () => {
      searchQuery = input.value.trim().toLowerCase();
      idx = 0;
      fillSidePanel();
      void renderFinderView();
    });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        searchQuery = '';
        input.value = '';
        searchWrap.classList.remove('is-open');
        fillSidePanel();
        void renderFinderView();
      }
    });

    const searchBtn = document.createElement('button');
    searchBtn.type = 'button';
    searchBtn.className = 'finder-search-btn';
    searchBtn.setAttribute('aria-label', 'Search');
    searchBtn.innerHTML = NAV_ICONS.search;
    searchBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !searchWrap.classList.contains('is-open');
      searchWrap.classList.toggle('is-open', willOpen);
      if (willOpen) {
        if (screenView !== 'finder' && mode === 'case') {
          void enterFinder(true);
        }
        setTimeout(() => input.focus(), 60);
      } else if (searchQuery) {
        searchQuery = '';
        input.value = '';
        fillSidePanel();
        void renderFinderView();
      }
    });

    searchWrap.append(input, searchBtn);
    if (finderCount && finderCount.parentNode === finderBar) {
      finderBar.insertBefore(searchWrap, finderCount);
    } else {
      finderBar.appendChild(searchWrap);
    }
    searchInputEl = input;
  }

  // Build Recent.design-style FLIP Fullscreen Lightbox Overlay
  let lightboxEl = document.querySelector<HTMLElement>('.ana-lightbox');
  if (!lightboxEl) {
    lightboxEl = document.createElement('div');
    lightboxEl.className = 'ana-lightbox';
    lightboxEl.innerHTML = `
      <button type="button" class="ana-lb-arrow prev" aria-label="Previous work">
        <span class="circle">←</span>
        <span class="lbl">上一個<br/>作品</span>
      </button>
      <div class="ana-lb-panel">
        <button type="button" class="ana-lb-close" aria-label="Close">×</button>
        <div class="ana-lb-left">
          <div>
            <div class="ana-lb-ticket">
              <div class="ana-lb-ticket-title"></div>
              <div class="ana-lb-ticket-rows"></div>
            </div>
            <div class="ana-lb-kicker"></div>
            <div class="ana-lb-desc"></div>
            <div class="ana-lb-links"></div>
          </div>
          <div class="ana-lb-counter"></div>
        </div>
        <div class="ana-lb-right">
          <div class="ana-lb-media-box"></div>
        </div>
      </div>
      <button type="button" class="ana-lb-arrow next" aria-label="Next work">
        <span class="circle">→</span>
        <span class="lbl">下一個<br/>作品</span>
      </button>
    `;
    document.body.appendChild(lightboxEl);
  }

  const lbPanel = lightboxEl.querySelector<HTMLElement>('.ana-lb-panel')!;
  const lbCloseBtn = lightboxEl.querySelector<HTMLButtonElement>('.ana-lb-close')!;
  const lbPrevBtn = lightboxEl.querySelector<HTMLButtonElement>('.ana-lb-arrow.prev')!;
  const lbNextBtn = lightboxEl.querySelector<HTMLButtonElement>('.ana-lb-arrow.next')!;
  const lbTitle = lightboxEl.querySelector<HTMLElement>('.ana-lb-ticket-title')!;
  const lbTicketRows = lightboxEl.querySelector<HTMLElement>('.ana-lb-ticket-rows')!;
  const lbKicker = lightboxEl.querySelector<HTMLElement>('.ana-lb-kicker')!;
  const lbDesc = lightboxEl.querySelector<HTMLElement>('.ana-lb-desc')!;
  const lbLinks = lightboxEl.querySelector<HTMLElement>('.ana-lb-links')!;
  const lbCounter = lightboxEl.querySelector<HTMLElement>('.ana-lb-counter')!;
  const lbMediaBox = lightboxEl.querySelector<HTMLElement>('.ana-lb-media-box')!;

  let lightboxOpen = false;
  let lightboxGalleryIdx = 0;
  let lightboxRenderToken = 0;

  // Hydrate studio desk backdrop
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

  cutFrames.forEach((imgEl, i) => {
    const src = GIRL_GAZE_FRAMES[i] || GIRL_GAZE_FRAMES[0];
    imgEl.src = src;
  });
  caseplate.src = ASSETS.casePlate;
  const badgeImg = badge.querySelector('img');
  if (badgeImg) badgeImg.src = ASSETS.badge;
  const badgePh = badge.querySelector<HTMLElement>('.ph');
  if (badgePh) badgePh.style.backgroundImage = `url("${GIRL_GAZE_FRAMES[2]}")`;

  const mBadge = badge.cloneNode(true) as HTMLElement;
  mBadgeWrap.appendChild(mBadge);

  let lang: Lang = initialLang;
  let stations: ComputerStation[] = [...DEFAULT_STATIONS];
  let cases: PortfolioCase[] = [...STARTER_CASES];
  let mode: 'hero' | 'case' = 'hero';
  let stationIdx = 0;
  let screenView: 'finder' | 'detail' = 'finder';
  let selectedTagKey = 'ALL';
  let idx = 0;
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

  let prevStationPillRect: { top: number; height: number } | null = null;
  let prevTagPillRect: { top: number; height: number } | null = null;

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
    let stCases = getStationCases(stationId);
    if (selectedTagKey !== 'ALL') {
      stCases = stCases.filter((c) => {
        const loc = resolveLocalizedCase(c);
        return normalizeTagKey(loc.keyLabel || '') === selectedTagKey;
      });
    }
    if (searchQuery) {
      const terms = searchQuery.split(/\s+/).filter(Boolean);
      stCases = stCases.filter((c) => {
        const loc = resolveLocalizedCase(c);
        const linkText = (c.links || []).map((l) => `${l.label} ${l.url}`).join(' ');
        const hay = `${loc.title} ${c.title} ${loc.keyLabel} ${c.keyLabel} ${loc.row1} ${loc.row2} ${loc.row3} ${loc.description} ${c.description} ${linkText}`.toLowerCase();
        return terms.every((term) => hay.includes(term));
      });
    }
    return stCases;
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

  function positionSidebarGlassCapsule(
    container: Element,
    prevRect: { top: number; height: number } | null
  ): { top: number; height: number } | null {
    const activeBtn = container.querySelector<HTMLElement>('.finder-side-item.is-active');
    if (!activeBtn) return null;

    let pill = container.querySelector<HTMLElement>('.finder-glass-pill');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'finder-glass-pill';
      container.prepend(pill);
    }

    const targetTop = activeBtn.offsetTop;
    const targetHeight = activeBtn.offsetHeight || 30;
    pill.style.top = `${targetTop}px`;
    pill.style.height = `${targetHeight}px`;

    if (prevRect && !RM && Math.abs(prevRect.top - targetTop) > 1) {
      const dy = prevRect.top - targetTop;
      const dist = Math.abs(dy);
      const stretchY = Math.min(1.38, 1 + dist / 140);
      const squashX = Math.max(0.93, 1 - dist / 900);

      pill.getAnimations().forEach((a) => a.cancel());
      pill.animate(
        [
          { transform: `translateY(${dy}px) scaleY(1) scaleX(1)`, offset: 0 },
          {
            transform: `translateY(${dy * 0.45}px) scaleY(${stretchY.toFixed(3)}) scaleX(${squashX.toFixed(3)})`,
            offset: 0.42,
          },
          { transform: `translateY(${dy * -0.08}px) scaleY(0.96) scaleX(1.02)`, offset: 0.78 },
          { transform: 'translateY(0px) scaleY(1) scaleX(1)', offset: 1 },
        ],
        {
          duration: 460,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        }
      );
    }

    return { top: targetTop, height: targetHeight };
  }

  function updateDockMagnification(hoverIndex: number | null) {
    if (!stationDock) return;
    const pills = Array.from(stationDock.querySelectorAll<HTMLElement>('.station-pill'));
    pills.forEach((pill, i) => {
      if (hoverIndex === null) {
        pill.style.setProperty('--dock-scale', '1');
        pill.style.setProperty('--dock-ty', '0px');
        return;
      }
      const dist = Math.abs(i - hoverIndex);
      if (dist === 0) {
        pill.style.setProperty('--dock-scale', '1.3');
        pill.style.setProperty('--dock-ty', '-7px');
      } else if (dist === 1) {
        pill.style.setProperty('--dock-scale', '1.14');
        pill.style.setProperty('--dock-ty', '-3px');
      } else if (dist === 2) {
        pill.style.setProperty('--dock-scale', '1.04');
        pill.style.setProperty('--dock-ty', '-1px');
      } else {
        pill.style.setProperty('--dock-scale', '1');
        pill.style.setProperty('--dock-ty', '0px');
      }
    });
  }

  function renderBottomDock() {
    if (!stationDock) return;
    stationDock.innerHTML = '';
    const t = UI_COPY[lang];

    const addDockButton = (
      contentHtml: string,
      ariaLabel: string,
      isActive: boolean,
      onClick: () => void
    ) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'station-pill' + (isActive ? ' is-active' : '');
      btn.setAttribute('aria-label', ariaLabel);
      btn.innerHTML = contentHtml;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      stationDock.appendChild(btn);
    };

    const addSeparator = () => {
      const sep = document.createElement('span');
      sep.className = 'dock-sep';
      stationDock.appendChild(sep);
    };

    if (mode === 'hero') {
      addDockButton(NAV_ICONS.home, 'Home', true, () => {
        setGaze(0);
        heroScrollPos = 0;
      });
      addDockButton(NAV_ICONS.portfolio, 'Works', false, () => {
        if (!busy) void toCase(0, 'finder');
      });
      addSeparator();
      addDockButton(`<span>${t.navLanguage}</span>`, 'Language', false, () => {
        callbacks.onToggleLanguage?.();
      });
      addDockButton(NAV_ICONS.discuss, 'Contact', false, () => {
        tag4?.click();
      });
    } else {
      addDockButton(NAV_ICONS.home, 'Home', false, () => {
        if (!busy) void toHero(0);
      });
      addSeparator();
      stations.forEach((st, i) => {
        addDockButton(
          STATION_ICONS[i % STATION_ICONS.length],
          getStationTitle(st),
          i === stationIdx,
          () => {
            if (busy) return;
            if (i === stationIdx) {
              if (screenView !== 'finder') void enterFinder(true);
            } else {
              void switchToStation(i, i > stationIdx ? 'down' : 'up', 'finder');
            }
          }
        );
      });
      addSeparator();
      addDockButton(`<span>${t.navLanguage}</span>`, 'Language', false, () => {
        callbacks.onToggleLanguage?.();
      });
      addDockButton(NAV_ICONS.discuss, 'Contact', false, () => {
        tag4?.click();
      });
    }

    const allPills = Array.from(stationDock.querySelectorAll<HTMLElement>('.station-pill'));
    allPills.forEach((pill, idxPill) => {
      pill.addEventListener('pointerenter', () => updateDockMagnification(idxPill));
    });
    stationDock.onpointerleave = () => updateDockMagnification(null);
  }

  function syncFinderChrome() {
    const t = UI_COPY[lang];
    const st = getActiveStation();
    const stTitle = getStationTitle(st);
    const filtered = getFilteredCases(st.id);

    screenEl.classList.toggle('is-finder', screenView === 'finder');
    if (finderBackLbl) finderBackLbl.textContent = '';

    if (finderSideStationsHdr) finderSideStationsHdr.textContent = t.finderComputersHeading;
    if (finderSideTagsHdr) finderSideTagsHdr.textContent = t.finderTagsHeading;

    if (screenView === 'detail') {
      const current = filtered[idx];
      const cLoc = current ? resolveLocalizedCase(current) : null;
      finderCrumb.textContent = cLoc ? cLoc.title : stTitle;
      finderBackBtn.disabled = false;
      finderFwdBtn.disabled = true;
    } else {
      const tagText = selectedTagKey === 'ALL' ? t.finderAllTag : getSelectedTagLabel(st.id);
      finderCrumb.textContent = searchQuery
        ? `${stTitle} / “${searchQuery}”`
        : `${stTitle} / ${tagText}`;
      finderBackBtn.disabled = selectedTagKey === 'ALL' && stationIdx === 0 && !searchQuery;
      finderFwdBtn.disabled = filtered.length === 0;
    }

    if (finderCount) {
      finderCount.textContent = t.finderItemsCount(filtered.length);
    }
  }

  function applyLanguageUI() {
    const t = UI_COPY[lang];
    if (hintText) hintText.textContent = t.scrollHint;
    if (prevLbl) prevLbl.innerHTML = t.prevCaseHtml;
    if (nextLbl) nextLbl.innerHTML = t.nextCaseHtml;
    if (lbPrevBtn) {
      const lbl = lbPrevBtn.querySelector('.lbl');
      if (lbl) lbl.innerHTML = t.prevCaseHtml;
    }
    if (lbNextBtn) {
      const lbl = lbNextBtn.querySelector('.lbl');
      if (lbl) lbl.innerHTML = t.nextCaseHtml;
    }
    if (screenExpandBtn) {
      screenExpandBtn.setAttribute('aria-label', 'Fullscreen');
    }
    if (searchInputEl) {
      searchInputEl.placeholder = lang === 'zh' ? '搜尋關鍵字...' : 'Search keyword...';
    }
    renderBottomDock();
    syncFinderChrome();
    if (mode === 'case') {
      fillSidePanel();
      if (!busy) {
        if (screenView === 'finder') {
          void renderFinderView();
        } else {
          const filtered = getFilteredCases();
          if (filtered[idx]) {
            void renderCaseMedia(filtered[idx]);
            if (lightboxOpen) void populateLightbox(filtered[idx], false);
          } else {
            void enterFinder(false);
          }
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
    const bottomReserve = 68 * u;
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

    const stNum = String(stationIdx + 1).padStart(2, '0');
    const stTitle = getStationTitle(st);
    ticketTitle.textContent = stTitle;
    fitTicketTitle();
    requestAnimationFrame(() => fitTicketTitle());

    const r1 = 'ANASTASIA PORTFOLIO';
    const r2 = `STATION ${stNum}`;
    const r3 = `${filtered.length} ${t.finderWorksWord}`;
    [r1, r2, r3].forEach((txt, r) => {
      if (ticketRows[r]) ticketRows[r].textContent = txt;
    });

    descKey.textContent = searchQuery
      ? `// “${searchQuery}”`
      : selectedTagKey === 'ALL'
        ? `// ${t.finderAllTag}`
        : getSelectedTagLabel(st.id);
    descTxt.textContent = `— ${getStationSubtitle(st)}`;
    descNum.textContent =
      String(stationIdx + 1).padStart(2, '0') + ' / ' + String(stations.length).padStart(2, '0');
    prevBtn.classList.toggle('dim', stationIdx === 0 && filtered.length === 0);
    nextBtn.classList.toggle('dim', filtered.length === 0);
    descExtra.innerHTML = '';
  }

  function getPrimaryCaseLink(c: PortfolioCase): string {
    for (const lnk of c.links || []) {
      const safe = sanitizeHttpUrl(lnk.url);
      if (safe) return safe;
    }
    return '';
  }

  function isPdfAssetMeta(meta: PortfolioAssetMeta | null): boolean {
    if (!meta) return false;
    return (
      meta.name.toLowerCase().endsWith('.pdf') ||
      (meta.mime || '').toLowerCase() === 'application/pdf'
    );
  }

  function stopCurrentScreenMedia() {
    if (currentVideoEl) {
      currentVideoEl.pause();
      currentVideoEl = null;
    }
    screenEl.classList.remove('is-yt-playing', 'is-iframe-playing', 'is-pdf-playing', 'is-linked-image');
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

  function bindGlassCardInteraction(card: HTMLElement) {
    card.addEventListener('pointermove', (e) => {
      if (RM) return;
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const nx = (px / rect.width) * 2 - 1;
      const ny = (py / rect.height) * 2 - 1;
      const maxDeg = 3.6;
      const rotX = (-ny * maxDeg).toFixed(2);
      const rotY = (nx * maxDeg).toFixed(2);

      card.style.setProperty('--mx', `${px.toFixed(1)}px`);
      card.style.setProperty('--my', `${py.toFixed(1)}px`);
      card.style.setProperty('--spot-o', '1');
      card.style.transition = 'box-shadow 0.2s ease';
      card.style.transform = `perspective(720px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(4px)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--spot-o', '0');
      card.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease';
      card.style.transform = 'perspective(720px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
    });
  }

  async function renderFinderView() {
    const token = ++finderRenderToken;
    const t = UI_COPY[lang];
    const st = getActiveStation();
    const stCases = getStationCases(st.id);
    const stTags = getStationTags(st.id);
    const filtered = getFilteredCases(st.id);

    syncFinderChrome();

    // 1. Floating Glass Sidebar Stations with matching bottom Dock icons
    finderSideStations.innerHTML = '';
    stations.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'finder-side-item' + (i === stationIdx ? ' is-active' : '');
      const count = getStationCases(s.id).length;
      const iconHtml = STATION_ICONS[i % STATION_ICONS.length];
      btn.innerHTML = `<span class="lbl"><span class="side-ico">${iconHtml}</span><span>${escapeHtml(getStationTitle(s))}</span></span><span class="badge-num">${count}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (busy) return;
        if (i !== stationIdx) {
          void switchToStation(i, i > stationIdx ? 'down' : 'up', 'finder');
        } else if (selectedTagKey !== 'ALL' || searchQuery) {
          selectedTagKey = 'ALL';
          if (searchQuery && searchInputEl) {
            searchQuery = '';
            searchInputEl.value = '';
          }
          fillSidePanel();
          void renderFinderView();
        }
      });
      finderSideStations.appendChild(btn);
    });

    // 2. Sidebar Tags with sliding glass capsule + Top Filter Pills
    const tagEntries = [
      { key: 'ALL', label: t.finderAllTag, count: stCases.length },
      ...stTags,
    ];

    finderSideTags.innerHTML = '';
    finderTagsBar.innerHTML = '';

    tagEntries.forEach((entry) => {
      const active = selectedTagKey === entry.key;

      const sideBtn = document.createElement('button');
      sideBtn.type = 'button';
      sideBtn.className = 'finder-side-item' + (active ? ' is-active' : '');
      sideBtn.innerHTML = `<span class="lbl"><span>${escapeHtml(entry.label)}</span></span><span class="badge-num">${entry.count}</span>`;
      sideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectedTagKey === entry.key) return;
        selectedTagKey = entry.key;
        idx = 0;
        fillSidePanel();
        void renderFinderView();
      });
      finderSideTags.appendChild(sideBtn);

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'finder-tag-pill' + (active ? ' is-active' : '');
      pill.textContent = `${entry.label} (${entry.count})`;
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

    requestAnimationFrame(() => {
      prevStationPillRect = positionSidebarGlassCapsule(finderSideStations, prevStationPillRect);
      prevTagPillRect = positionSidebarGlassCapsule(finderSideTags, prevTagPillRect);
    });

    // 3. Finder Glass Cards
    finderGrid.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'finder-empty';
      const emptyLabel = searchQuery
        ? lang === 'zh'
          ? `找不到符合「${searchQuery}」的作品`
          : `No works matching "${searchQuery}"`
        : t.finderEmptyTitle;
      empty.innerHTML = `<h4>${escapeHtml(emptyLabel)}</h4>`;
      finderGrid.appendChild(empty);
      return;
    }

    const lastSelectedId = lastViewedCaseIdByStation.get(st.id);

    filtered.forEach((rawCase) => {
      const c = resolveLocalizedCase(rawCase);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'finder-card' + (lastSelectedId === rawCase.id ? ' is-selected' : '');
      bindGlassCardInteraction(card);

      card.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!busy) void openCaseFromFinder(rawCase.id, card);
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
          rawCase.imageAssetIds.length > 1 ? `×${rawCase.imageAssetIds.length}` : 'IMG';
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
            thumb.appendChild(createThumbGlyph('IMG', 'doc'));
          });
      } else if ((rawCase.mediaType === 'youtube' || rawCase.youtubeId) && rawCase.youtubeId) {
        kindBadge.textContent = 'YT';
        const img = document.createElement('img');
        img.alt = c.title;
        img.referrerPolicy = 'no-referrer';
        img.src =
          rawCase.youtubeThumb || `https://i.ytimg.com/vi/${rawCase.youtubeId}/hqdefault.jpg`;
        thumb.appendChild(img);
      } else if (rawCase.mediaType === 'video' && (assetVideoId || driveVideoId || safeVidUrl)) {
        kindBadge.textContent = 'VID';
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
              thumb.appendChild(createThumbGlyph('VID', 'vid'));
            };
            thumb.insertBefore(vid, kindBadge);
          };
          thumb.appendChild(img);
        } else if (assetVideoId) {
          const glyph = createThumbGlyph('VID', 'vid');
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
            .catch(() => {});
        } else if (safeVidUrl) {
          const vid = document.createElement('video');
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = 'metadata';
          vid.src = `${safeVidUrl}#t=0.2`;
          vid.onerror = () => {
            vid.remove();
            thumb.appendChild(createThumbGlyph('VID', 'vid'));
          };
          thumb.appendChild(vid);
        }
      } else if (rawCase.fileAssetIds.length > 0) {
        kindBadge.textContent = 'FILE';
        const glyph = createThumbGlyph('FILE', 'doc');
        thumb.appendChild(glyph);
        void Promise.all(rawCase.fileAssetIds.map((id) => getAssetMeta(id)))
          .then((metas) => {
            if (token !== finderRenderToken) return;
            const firstMeta = metas.find((m): m is PortfolioAssetMeta => Boolean(m));
            if (firstMeta) {
              const ext = getFileExtensionBadge(firstMeta.name);
              kindBadge.textContent = ext;
              const span = glyph.querySelector('span');
              if (span) span.textContent = ext;
            }
            const pdfIndex = metas.findIndex((m) => isPdfAssetMeta(m));
            if (pdfIndex >= 0) {
              kindBadge.textContent = 'PDF';
              const pdfAssetId = rawCase.fileAssetIds[pdfIndex];
              void loadPdfFirstPageThumbUrl(pdfAssetId)
                .then((res) => {
                  if (token !== finderRenderToken) return;
                  const img = document.createElement('img');
                  img.alt = c.title;
                  img.style.opacity = '0';
                  img.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
                  img.style.objectPosition = res.isLandscape ? 'center center' : 'center top';
                  img.onload = () => {
                    if (token !== finderRenderToken) return;
                    img.style.opacity = '1';
                    glyph.remove();
                  };
                  img.src = res.url;
                  thumb.insertBefore(img, kindBadge);
                })
                .catch(() => {});
            }
          })
          .catch(() => {});
      } else if (rawCase.links.length > 0) {
        const plat = detectLinkPlatform(rawCase.links[0].url);
        kindBadge.textContent = plat.toUpperCase().slice(0, 8);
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

    const assetVideoId = extractAssetVideoId(c.videoUrl);
    if (c.mediaType === 'video' && assetVideoId) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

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
            vid.style.opacity = '1';
            vid.play().catch(() => {});
          };
          vid.onloadeddata = reveal;
          vid.oncanplay = reveal;
          vid.src = loaded.url;
          vid.play().catch(() => {});
        })
        .catch(() => {});

      return wrap;
    }

    const driveVideoId = extractGoogleDriveId(c.videoUrl);
    if (c.mediaType === 'video' && driveVideoId) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const vid = createAutoplayVideo();
      vid.style.opacity = '0';
      vid.style.transition = 'opacity 0.25s ease';

      const reveal = () => {
        if (token !== activeRenderToken) return;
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
          <a href="${escapeHtml(safeVideoUrl)}" target="_blank" rel="noopener noreferrer" class="screen-vid-error-btn">↗</a>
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

    if (c.imageAssetIds.length > 0 && !(c.mediaType === 'file' && c.fileAssetIds.length > 0)) {
      const wrap = document.createElement('div');
      wrap.className = 'screen-gallery';

      const img = document.createElement('img');
      img.className = 'screen-cover-img';
      img.alt = c.title;
      img.style.opacity = '0';
      img.style.transition = 'opacity 0.25s ease';
      wrap.appendChild(img);

      const primaryLink = getPrimaryCaseLink(c);
      if (primaryLink) {
        screenEl.classList.add('is-linked-image');
        const linkCover = document.createElement('a');
        linkCover.className = 'screen-link-cover';
        linkCover.href = primaryLink;
        linkCover.target = '_blank';
        linkCover.rel = 'noopener noreferrer';
        linkCover.setAttribute('aria-label', c.title);
        linkCover.innerHTML = '<span class="screen-link-badge" aria-hidden="true">↗</span>';
        linkCover.addEventListener('click', (e) => e.stopPropagation());
        wrap.appendChild(linkCover);
      }

      let counterEl: HTMLSpanElement | null = null;

      const loadSlide = async (sIdx: number) => {
        galleryIdx = (sIdx + c.imageAssetIds.length) % c.imageAssetIds.length;
        const assetId = c.imageAssetIds[galleryIdx];
        img.style.opacity = '0';
        try {
          const loaded = await loadAssetBlobUrl(assetId);
          if (token !== activeRenderToken) return;
          img.onload = () => {
            img.style.opacity = '1';
          };
          img.src = loaded.url;
          if (counterEl) {
            counterEl.textContent = `${galleryIdx + 1} / ${c.imageAssetIds.length}`;
          }
        } catch {
          // ignore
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

    if (c.fileAssetIds.length > 0) {
      const metas = await Promise.all(c.fileAssetIds.map((id) => getAssetMeta(id)));
      if (token !== activeRenderToken) return screenStage;

      const pdfEntries = metas
        .map((meta, i) => ({ assetId: c.fileAssetIds[i], meta }))
        .filter((item): item is { assetId: string; meta: PortfolioAssetMeta } =>
          isPdfAssetMeta(item.meta)
        );

      if (pdfEntries.length > 0) {
        const pdfWrap = document.createElement('div');
        pdfWrap.className = 'screen-pdf-wrap';
        screenEl.classList.add('is-iframe-playing', 'is-pdf-playing');

        const nonPdfEntries = metas
          .map((meta, i) => ({ assetId: c.fileAssetIds[i], meta }))
          .filter(
            (item): item is { assetId: string; meta: PortfolioAssetMeta } =>
              Boolean(item.meta) && !isPdfAssetMeta(item.meta)
          );

        const bodyEl = document.createElement('div');
        bodyEl.className = 'screen-pdf-body';

        const loadingEl = document.createElement('div');
        loadingEl.className = 'screen-img-loading';
        loadingEl.textContent = 'PDF...';
        bodyEl.appendChild(loadingEl);

        const iframe = document.createElement('iframe');
        iframe.className = 'screen-pdf-iframe';
        iframe.style.display = 'none';
        bodyEl.appendChild(iframe);

        const loadPdfIntoScreen = async (entry: { assetId: string; meta: PortfolioAssetMeta }) => {
          loadingEl.style.display = 'flex';
          iframe.style.display = 'none';
          try {
            const loaded = await loadAssetBlobUrl(entry.assetId);
            if (token !== activeRenderToken) return;
            iframe.title = entry.meta.name;
            iframe.src = `${loaded.url}#toolbar=1&navpanes=0&view=FitH`;
            loadingEl.style.display = 'none';
            iframe.style.display = 'block';
          } catch {
            if (token !== activeRenderToken) return;
            loadingEl.textContent = 'PDF';
          }
        };

        if (pdfEntries.length > 1 || nonPdfEntries.length > 0 || c.links.length > 0) {
          const tabs = document.createElement('div');
          tabs.className = 'screen-pdf-tabs';
          pdfEntries.forEach((entry, pIdx) => {
            const tabBtn = document.createElement('button');
            tabBtn.type = 'button';
            tabBtn.className = 'screen-pdf-tab' + (pIdx === 0 ? ' is-active' : '');
            tabBtn.textContent = entry.meta.name;
            tabBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              tabs.querySelectorAll('.screen-pdf-tab').forEach((b) => b.classList.remove('is-active'));
              tabBtn.classList.add('is-active');
              void loadPdfIntoScreen(entry);
            });
            tabs.appendChild(tabBtn);
          });
          nonPdfEntries.forEach((entry) => {
            const dlBtn = document.createElement('button');
            dlBtn.type = 'button';
            dlBtn.className = 'screen-pdf-tab';
            dlBtn.textContent = `↓ ${entry.meta.name}`;
            dlBtn.addEventListener('click', async (e) => {
              e.stopPropagation();
              const loaded = await loadAssetBlobUrl(entry.assetId);
              const a = document.createElement('a');
              a.href = loaded.url;
              a.download = entry.meta.name;
              a.click();
            });
            tabs.appendChild(dlBtn);
          });
          c.links.forEach((lnk) => {
            const safe = sanitizeHttpUrl(lnk.url);
            if (!safe) return;
            const a = document.createElement('a');
            a.className = 'screen-pdf-tab';
            a.href = safe;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = `↗ ${lnk.label}`;
            a.addEventListener('click', (e) => e.stopPropagation());
            tabs.appendChild(a);
          });
          pdfWrap.appendChild(tabs);
        }

        pdfWrap.appendChild(bodyEl);
        screenStage.appendChild(pdfWrap);
        void loadPdfIntoScreen(pdfEntries[0]);
        return pdfWrap;
      }

      const docWrap = document.createElement('div');
      docWrap.className = 'screen-doc-board';

      const header = document.createElement('div');
      header.className = 'screen-doc-head';
      header.innerHTML = `<span class="screen-doc-kicker">${escapeHtml(c.keyLabel)}</span><h3>${escapeHtml(c.title)}</h3>`;
      docWrap.appendChild(header);

      const list = document.createElement('div');
      list.className = 'screen-doc-list';

      metas.forEach((meta: PortfolioAssetMeta | null, idxF) => {
        if (!meta) return;
        const row = document.createElement('div');
        row.className = 'screen-doc-item';
        const ext = getFileExtensionBadge(meta.name);
        row.innerHTML = `<span class="ext">${escapeHtml(ext)}</span><span class="fname">${escapeHtml(meta.name)}</span><span class="fsize">${escapeHtml(formatFileSize(meta.size))}</span>`;
        const actBtn = document.createElement('button');
        actBtn.type = 'button';
        actBtn.textContent = '↓';
        actBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const loaded = await loadAssetBlobUrl(c.fileAssetIds[idxF]);
          const a = document.createElement('a');
          a.href = loaded.url;
          a.download = meta.name;
          a.click();
        });
        row.appendChild(actBtn);
        list.appendChild(row);
      });

      c.links.forEach((lnk) => {
        const safe = sanitizeHttpUrl(lnk.url);
        if (!safe) return;
        const a = document.createElement('a');
        a.className = 'screen-link-item';
        a.href = safe;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.addEventListener('click', (e) => e.stopPropagation());
        a.innerHTML = `<span class="ext">↗</span><span class="fname">${escapeHtml(lnk.label)}</span>`;
        list.appendChild(a);
      });

      docWrap.appendChild(list);
      screenStage.appendChild(docWrap);
      return docWrap;
    }

    const docWrap = document.createElement('div');
    docWrap.className = 'screen-doc-board';

    const header = document.createElement('div');
    header.className = 'screen-doc-head';
    header.innerHTML = `<span class="screen-doc-kicker">${escapeHtml(c.keyLabel)}</span><h3>${escapeHtml(c.title)}</h3>`;
    docWrap.appendChild(header);

    const list = document.createElement('div');
    list.className = 'screen-doc-list';

    c.links.forEach((lnk) => {
      const safe = sanitizeHttpUrl(lnk.url);
      if (!safe) return;
      const a = document.createElement('a');
      a.className = 'screen-link-item';
      a.href = safe;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.addEventListener('click', (e) => e.stopPropagation());
      a.innerHTML = `<span class="ext">↗</span><span class="fname">${escapeHtml(lnk.label)}</span>`;
      list.appendChild(a);
    });

    docWrap.appendChild(list);
    screenStage.appendChild(docWrap);
    return docWrap;
  }

  // Recent.design FLIP Fullscreen Lightbox Helpers
  async function populateLightbox(rawCase: PortfolioCase, syncScreenToo = true) {
    const token = ++lightboxRenderToken;
    const c = resolveLocalizedCase(rawCase);
    const filtered = getFilteredCases();

    lbTitle.textContent = c.title;
    lbTicketRows.innerHTML = [c.row1, c.row2, c.row3]
      .filter(Boolean)
      .map((r) => `<div class="ana-lb-ticket-row"><span>${escapeHtml(r)}</span></div>`)
      .join('');
    lbKicker.textContent = c.keyLabel || '';
    lbDesc.textContent = c.description || '';
    lbCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(filtered.length).padStart(2, '0')}`;

    lbLinks.innerHTML = '';
    if (rawCase.fileAssetIds.length > 0) {
      const metas = await Promise.all(rawCase.fileAssetIds.map((id) => getAssetMeta(id)));
      if (token !== lightboxRenderToken) return;
      metas.forEach((meta, idxF) => {
        if (!meta) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ana-lb-link-btn';
        btn.innerHTML = `<span>${escapeHtml(meta.name)}</span><span>↓</span>`;
        btn.addEventListener('click', async () => {
          const loaded = await loadAssetBlobUrl(rawCase.fileAssetIds[idxF]);
          const a = document.createElement('a');
          a.href = loaded.url;
          a.download = meta.name;
          a.click();
        });
        lbLinks.appendChild(btn);
      });
    }
    rawCase.links.forEach((lnk) => {
      const safe = sanitizeHttpUrl(lnk.url);
      if (!safe) return;
      const a = document.createElement('a');
      a.className = 'ana-lb-link-btn';
      a.href = safe;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.innerHTML = `<span>${escapeHtml(lnk.label)}</span><span>↗</span>`;
      lbLinks.appendChild(a);
    });

    lbMediaBox.innerHTML = '';
    lightboxGalleryIdx = galleryIdx;

    const assetVideoId = extractAssetVideoId(rawCase.videoUrl);
    const driveVideoId = extractGoogleDriveId(rawCase.videoUrl);
    const safeVideoUrl = sanitizeHttpUrl(rawCase.videoUrl);

    if (rawCase.mediaType === 'video' && (assetVideoId || driveVideoId || safeVideoUrl)) {
      const vid = document.createElement('video');
      vid.controls = true;
      vid.autoplay = true;
      vid.loop = true;
      vid.playsInline = true;
      lbMediaBox.appendChild(vid);
      if (assetVideoId) {
        loadAssetBlobUrl(assetVideoId)
          .then((loaded) => {
            if (token !== lightboxRenderToken) return;
            vid.src = loaded.url;
            vid.play().catch(() => {});
          })
          .catch(() => {});
      } else if (driveVideoId) {
        vid.onerror = () => {
          if (token !== lightboxRenderToken) return;
          lbMediaBox.innerHTML = `<iframe src="https://drive.google.com/file/d/${driveVideoId}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
        };
        vid.src = `/api/drive-video/${encodeURIComponent(driveVideoId)}`;
        vid.play().catch(() => {});
      } else if (safeVideoUrl) {
        vid.src = safeVideoUrl;
        vid.play().catch(() => {});
      }
    } else if ((rawCase.mediaType === 'youtube' || rawCase.youtubeId) && rawCase.youtubeId) {
      lbMediaBox.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${rawCase.youtubeId}?autoplay=1&rel=0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else if (
      rawCase.imageAssetIds.length > 0 &&
      !(rawCase.mediaType === 'file' && rawCase.fileAssetIds.length > 0)
    ) {
      const img = document.createElement('img');
      img.alt = c.title;
      const primaryLink = getPrimaryCaseLink(rawCase);
      if (primaryLink) {
        const anchor = document.createElement('a');
        anchor.className = 'ana-lb-media-link';
        anchor.href = primaryLink;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.appendChild(img);
        lbMediaBox.appendChild(anchor);
      } else {
        lbMediaBox.appendChild(img);
      }

      let counterSpan: HTMLSpanElement | null = null;
      const loadLbSlide = async (sIdx: number) => {
        lightboxGalleryIdx = (sIdx + rawCase.imageAssetIds.length) % rawCase.imageAssetIds.length;
        try {
          const loaded = await loadAssetBlobUrl(rawCase.imageAssetIds[lightboxGalleryIdx]);
          if (token !== lightboxRenderToken) return;
          img.src = loaded.url;
          if (counterSpan) {
            counterSpan.textContent = `${lightboxGalleryIdx + 1} / ${rawCase.imageAssetIds.length}`;
          }
        } catch {
          // ignore
        }
      };

      if (rawCase.imageAssetIds.length > 1) {
        const bar = document.createElement('div');
        bar.className = 'ana-lb-gallery-bar';
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.textContent = '‹';
        pBtn.onclick = () => void loadLbSlide(lightboxGalleryIdx - 1);
        counterSpan = document.createElement('span');
        counterSpan.textContent = `${lightboxGalleryIdx + 1} / ${rawCase.imageAssetIds.length}`;
        const nBtn = document.createElement('button');
        nBtn.type = 'button';
        nBtn.textContent = '›';
        nBtn.onclick = () => void loadLbSlide(lightboxGalleryIdx + 1);
        bar.append(pBtn, counterSpan, nBtn);
        lbMediaBox.appendChild(bar);
      }
      await loadLbSlide(lightboxGalleryIdx);
    } else if (rawCase.fileAssetIds.length > 0) {
      const metas = await Promise.all(rawCase.fileAssetIds.map((id) => getAssetMeta(id)));
      if (token !== lightboxRenderToken) return;
      const pdfEntries = metas
        .map((meta, i) => ({ assetId: rawCase.fileAssetIds[i], meta }))
        .filter((item): item is { assetId: string; meta: PortfolioAssetMeta } =>
          isPdfAssetMeta(item.meta)
        );
      if (pdfEntries.length > 0) {
        let lbPdfIdx = 0;
        const iframe = document.createElement('iframe');
        iframe.title = pdfEntries[0].meta.name;
        lbMediaBox.appendChild(iframe);

        let counterSpan: HTMLSpanElement | null = null;
        const loadLbPdf = async (pIdx: number) => {
          lbPdfIdx = (pIdx + pdfEntries.length) % pdfEntries.length;
          try {
            const loaded = await loadAssetBlobUrl(pdfEntries[lbPdfIdx].assetId);
            if (token !== lightboxRenderToken) return;
            iframe.title = pdfEntries[lbPdfIdx].meta.name;
            iframe.src = `${loaded.url}#toolbar=1&navpanes=0&view=FitH`;
            if (counterSpan) {
              counterSpan.textContent = `${lbPdfIdx + 1} / ${pdfEntries.length}`;
            }
          } catch {
            // ignore
          }
        };

        if (pdfEntries.length > 1) {
          const bar = document.createElement('div');
          bar.className = 'ana-lb-gallery-bar';
          const pBtn = document.createElement('button');
          pBtn.type = 'button';
          pBtn.textContent = '‹';
          pBtn.onclick = () => void loadLbPdf(lbPdfIdx - 1);
          counterSpan = document.createElement('span');
          counterSpan.textContent = `1 / ${pdfEntries.length}`;
          const nBtn = document.createElement('button');
          nBtn.type = 'button';
          nBtn.textContent = '›';
          nBtn.onclick = () => void loadLbPdf(lbPdfIdx + 1);
          bar.append(pBtn, counterSpan, nBtn);
          lbMediaBox.appendChild(bar);
        }
        await loadLbPdf(0);
      } else {
        lbMediaBox.innerHTML = `<div style="color:#fff;font-size:18px;font-weight:700;">${escapeHtml(c.title)}</div>`;
      }
    } else {
      lbMediaBox.innerHTML = `<div style="color:#fff;font-size:18px;font-weight:700;">${escapeHtml(c.title)}</div>`;
    }

    if (syncScreenToo) {
      syncFinderChrome();
      fillSidePanel();
      void renderCaseMedia(rawCase);
    }
  }

  async function openLightbox() {
    if (lightboxOpen || mode !== 'case' || screenView !== 'detail') return;
    const filtered = getFilteredCases();
    const current = filtered[idx];
    if (!current) return;

    const originRect = (
      screenStage.querySelector('img, video, iframe, .screen-doc-board') || screenStage
    ).getBoundingClientRect();

    lightboxOpen = true;
    modalOpen = true;
    await populateLightbox(current, false);
    lightboxEl!.classList.add('is-open');

    if (!RM && originRect.width > 0 && originRect.height > 0) {
      requestAnimationFrame(() => {
        const targetRect = lbPanel.getBoundingClientRect();
        if (targetRect.width > 0 && targetRect.height > 0) {
          const dx = originRect.left + originRect.width / 2 - (targetRect.left + targetRect.width / 2);
          const dy = originRect.top + originRect.height / 2 - (targetRect.top + targetRect.height / 2);
          const sx = Math.max(0.24, originRect.width / targetRect.width);
          const sy = Math.max(0.24, originRect.height / targetRect.height);

          lbPanel.getAnimations().forEach((a) => a.cancel());
          lbPanel.animate(
            [
              {
                opacity: 0.4,
                transform: `translate(${dx}px, ${dy}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
              },
              { opacity: 1, transform: 'translate(0px, 0px) scale(1, 1)' },
            ],
            { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' }
          );
        }
      });
    }
  }

  function closeLightbox() {
    if (!lightboxOpen) return;
    const targetRect = (
      screenStage.querySelector('img, video, iframe, .screen-doc-board') || screenStage
    ).getBoundingClientRect();
    const currentRect = lbPanel.getBoundingClientRect();

    if (!RM && targetRect.width > 0 && currentRect.width > 0) {
      const dx = targetRect.left + targetRect.width / 2 - (currentRect.left + currentRect.width / 2);
      const dy = targetRect.top + targetRect.height / 2 - (currentRect.top + currentRect.height / 2);
      const sx = Math.max(0.22, targetRect.width / currentRect.width);
      const sy = Math.max(0.22, targetRect.height / currentRect.height);

      lbPanel.getAnimations().forEach((a) => a.cancel());
      lbPanel.animate(
        [
          { opacity: 1, transform: 'translate(0px, 0px) scale(1, 1)' },
          {
            opacity: 0,
            transform: `translate(${dx}px, ${dy}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
          },
        ],
        { duration: 340, easing: 'cubic-bezier(0.32, 0, 0.67, 0)', fill: 'forwards' }
      );
    }

    lightboxEl!.classList.remove('is-open');
    setTimeout(() => {
      lbMediaBox.innerHTML = '';
      lightboxOpen = false;
      modalOpen = false;
    }, d(340));
  }

  function navigateLightbox(delta: number) {
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    if (filtered.length <= 1) return;
    idx = (idx + delta + filtered.length) % filtered.length;
    lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
    void populateLightbox(filtered[idx], true);
  }

  lbCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeLightbox();
  });
  lightboxEl.addEventListener('click', (e) => {
    if (e.target === lightboxEl) closeLightbox();
  });
  lbPrevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateLightbox(-1);
  });
  lbNextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateLightbox(1);
  });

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
      screenView = targetView || 'finder';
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

    renderBottomDock();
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
    targetView: 'finder' | 'detail' = 'finder',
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

    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    screenView = filtered.length === 0 ? 'finder' : targetView;
    idx = Math.max(0, Math.min(targetIdx, Math.max(0, filtered.length - 1)));
    fillSidePanel();
    renderBottomDock();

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
    overrideView: 'finder' | 'detail' = 'finder',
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
      screenView = overrideView;
      if (screenView === 'detail' && filtered[idx]) {
        lastViewedCaseIdByStation.set(st.id, filtered[idx].id);
      }
    }

    renderBottomDock();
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

  async function openCaseFromFinder(caseId: string, originCard?: HTMLElement) {
    if (busy || mode !== 'case') return;
    const st = getActiveStation();
    const filtered = getFilteredCases(st.id);
    const targetIdx = filtered.findIndex((c) => c.id === caseId);
    if (targetIdx < 0) return;

    busy = true;
    document.body.classList.add('busy');
    idx = targetIdx;
    lastViewedCaseIdByStation.set(st.id, filtered[idx].id);

    let originOffset = { dx: 0, dy: 0, sx: 0.35 };
    if (originCard && screenEl) {
      const cRect = originCard.getBoundingClientRect();
      const sRect = screenEl.getBoundingClientRect();
      if (cRect.width > 0 && sRect.width > 0) {
        originOffset = {
          dx: cRect.left + cRect.width / 2 - (sRect.left + sRect.width / 2),
          dy: cRect.top + cRect.height / 2 - (sRect.top + sRect.height / 2),
          sx: Math.max(0.2, cRect.width / sRect.width),
        };
      }
    }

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
          {
            opacity: 0.2,
            transform: `translate(${originOffset.dx}px, ${originOffset.dy}px) scale(${originOffset.sx})`,
          },
          { opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
        ],
        { duration: d(440), easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' }
      );
    }

    caseIn(false);
    if (window.innerWidth <= 820) place('case');

    await wait(d(460));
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
    if (lightboxOpen) closeLightbox();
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
    renderBottomDock();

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
      void toCase(0, 'finder');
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
      if (stationIdx > 0) void switchToStation(stationIdx - 1, 'up', 'finder');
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
      void toCase(0, 'finder');
      return;
    }
    if (stationIdx < stations.length - 1) {
      void switchToStation(stationIdx + 1, 'down', 'finder');
    }
  }

  function scrollUpComputer() {
    if (mode !== 'case') return;
    if (stationIdx > 0) {
      void switchToStation(stationIdx - 1, 'up', 'finder');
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
        void toCase(0, 'finder');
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

  tag1?.addEventListener('click', () => {
    if (mode === 'hero') {
      setGaze(0);
      heroScrollPos = 0;
    } else {
      void toHero(0);
    }
  });
  tag2?.addEventListener('click', () => {
    if (mode === 'hero') void toCase(0, 'finder');
    else void enterFinder(true);
  });
  tag3?.addEventListener('click', () => callbacks.onToggleLanguage?.());
  tag4?.addEventListener('click', (e) => e.preventDefault());
  logo?.addEventListener('click', () => void toHero(0));
  prevBtn?.addEventListener('click', () => goPrevCase());
  nextBtn?.addEventListener('click', () => goNextCase());

  finderBackBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (busy || mode !== 'case') return;
    if (screenView === 'detail') {
      void enterFinder(true);
    } else if (searchQuery && searchInputEl) {
      searchQuery = '';
      searchInputEl.value = '';
      fillSidePanel();
      void renderFinderView();
    } else if (selectedTagKey !== 'ALL') {
      selectedTagKey = 'ALL';
      idx = 0;
      fillSidePanel();
      void renderFinderView();
    } else if (stationIdx > 0) {
      void switchToStation(stationIdx - 1, 'up', 'finder');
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

  // Clicking the expand button [ ] opens the Recent.design FLIP fullscreen Lightbox
  screenExpandBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (mode === 'case' && screenView === 'detail' && !busy) {
      void openLightbox();
    }
  });

  screenHit.addEventListener('click', () => {
    if (mode === 'case' && screenView === 'detail' && !busy) {
      void openLightbox();
    } else {
      goNextCase();
    }
  });
  screenHit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (mode === 'case' && screenView === 'detail' && !busy) {
        void openLightbox();
      } else {
        goNextCase();
      }
    }
  });

  function isPointerInsideComputerScreen(clientX: number, clientY: number, target: HTMLElement | null): boolean {
    if (target?.closest('.screen')) return true;
    if (!screenEl) return false;
    const rect = screenEl.getBoundingClientRect();
    return (
      rect.width > 0 &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  }

  let wheelLock = 0;
  window.addEventListener(
    'wheel',
    (e) => {
      if (modalOpen || lightboxOpen) return;

      const target = e.target as HTMLElement | null;

      // When cursor is inside the computer monitor screen in case mode,
      // scroll the Finder portfolio grid (or sidebar) ONLY—never switch to another computer!
      if (mode === 'case' && isPointerInsideComputerScreen(e.clientX, e.clientY, target)) {
        if (screenView === 'finder') {
          const sideEl = target?.closest('.finder-sidebar') as HTMLElement | null;
          if (sideEl && sideEl.scrollHeight > sideEl.clientHeight + 2) {
            return;
          }
          if (finderGrid) {
            if (!target?.closest('.finder-grid') && finderGrid.scrollHeight > finderGrid.clientHeight + 2) {
              finderGrid.scrollTop += e.deltaY;
            }
            return;
          }
        }
        e.preventDefault();
        return;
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
  let touchStartedInsideScreen = false;
  let touchStartGaze = 0;
  let touchStartHeroScroll = 0;

  window.addEventListener(
    'touchstart',
    (e) => {
      if (modalOpen || lightboxOpen || e.touches.length !== 1) return;
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
      tActive = true;
      touchStartedInsideScreen =
        mode === 'case' && isPointerInsideComputerScreen(tx, ty, e.target as HTMLElement | null);
      touchStartGaze = gazeIdx;
      touchStartHeroScroll = heroScrollPos;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (modalOpen || lightboxOpen) return;
      if (mode === 'case' && touchStartedInsideScreen) {
        return;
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
      if (modalOpen || lightboxOpen || !tActive || busy) return;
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
          void toCase(0, 'finder');
        }
        return;
      }
      if (touchStartedInsideScreen) {
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0) goNextCase();
          else goPrevCase();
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
    const activeTag = (e.target as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (lightboxOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateLightbox(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateLightbox(-1);
      }
      return;
    }

    if (e.shiftKey && (e.key === 'S' || e.key === 's')) {
      e.preventDefault();
      callbacks.onOpenAdmin?.();
      return;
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
          void toCase(0, 'finder');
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
        renderBottomDock();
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
      renderBottomDock();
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
        await toCase(0, 'finder');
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
        await toCase(targetStIdx, 'finder');
      } else if (targetStIdx !== stationIdx) {
        await switchToStation(targetStIdx, targetStIdx > stationIdx ? 'down' : 'up', 'finder');
      }
    },
    toHero: () => toHero(0),
    toCase: () => toCase(0, 'finder'),
  };
}