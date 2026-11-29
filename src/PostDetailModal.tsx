import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Play,
  X,
} from 'lucide-react';
import { UI_COPY, type Lang } from './i18n';
import {
  detectLinkPlatform,
  extractAssetVideoId,
  extractGoogleDriveId,
  formatFileSize,
  getFileExtensionBadge,
  loadAssetBlobUrl,
  sanitizeHttpUrl,
  type LoadedAsset,
  type PortfolioCase,
} from './portfolio-store';

interface PostDetailModalProps {
  item: PortfolioCase | null;
  lang: Lang;
  onClose: () => void;
}

function getOriginTransform(panelEl: HTMLElement | null) {
  const originEl =
    document.querySelector<HTMLElement>('.finder-card.is-origin-active') ||
    document.querySelector<HTMLElement>('.screen');
  if (!panelEl || !originEl) {
    return { dx: 0, dy: 0, sx: 0.65, sy: 0.65 };
  }
  const panelRect = panelEl.getBoundingClientRect();
  const originRect = originEl.getBoundingClientRect();
  if (panelRect.width === 0 || panelRect.height === 0 || originRect.width === 0) {
    return { dx: 0, dy: 0, sx: 0.65, sy: 0.65 };
  }
  const dx = originRect.left + originRect.width / 2 - (panelRect.left + panelRect.width / 2);
  const dy = originRect.top + originRect.height / 2 - (panelRect.top + panelRect.height / 2);
  const sx = Math.max(0.14, originRect.width / panelRect.width);
  const sy = Math.max(0.14, originRect.height / panelRect.height);
  return { dx, dy, sx, sy };
}

export function PostDetailModal({ item, lang, onClose }: PostDetailModalProps) {
  const [images, setImages] = useState<LoadedAsset[]>([]);
  const [files, setFiles] = useState<LoadedAsset[]>([]);
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const [imgIndex, setImgIndex] = useState(0);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [playYt, setPlayYt] = useState(true);
  const [driveStreamFailed, setDriveStreamFailed] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);

  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);

  const t = UI_COPY[lang];

  const handleAnimatedClose = useCallback(() => {
    if (closingRef.current) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;

    if (prefersReduced || !panel || !backdrop) {
      document.querySelector('.finder-card.is-origin-active')?.classList.remove('is-origin-active');
      onClose();
      return;
    }

    closingRef.current = true;
    const { dx, dy, sx, sy } = getOriginTransform(panel);

    const backdropAnim = backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 360,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      fill: 'forwards',
    });

    const panelAnim = panel.animate(
      [
        {
          transform: 'translate3d(0px, 0px, 0) scale(1, 1)',
          opacity: 1,
          borderRadius: '18px',
          offset: 0,
        },
        {
          transform: `translate3d(${dx * 0.92}px, ${dy * 0.92}px, 0) scale(${sx + (1 - sx) * 0.08}, ${sy + (1 - sy) * 0.08})`,
          opacity: 0.96,
          borderRadius: '12px',
          offset: 0.82,
        },
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
          opacity: 0,
          borderRadius: '10px',
          offset: 1,
        },
      ],
      {
        duration: 380,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
        fill: 'forwards',
      }
    );

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      backdropAnim.cancel();
      panelAnim.cancel();
      closingRef.current = false;
      document.querySelector('.finder-card.is-origin-active')?.classList.remove('is-origin-active');
      onClose();
    };

    panelAnim.addEventListener('finish', done, { once: true });
    setTimeout(done, 420);
  }, [onClose]);

  useEffect(() => {
    if (!item) return;
    closingRef.current = false;
    let cancelled = false;
    setImgIndex(0);
    setPreviewPdfUrl(null);
    setPlayYt(true);
    setDriveStreamFailed(false);
    setImages([]);
    setFiles([]);
    setUploadedVideoUrl(null);

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!prefersReduced && panel && backdrop) {
      requestAnimationFrame(() => {
        if (cancelled) return;
        const { dx, dy, sx, sy } = getOriginTransform(panel);
        backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 300,
          easing: 'ease-out',
        });
        panel.animate(
          [
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
              opacity: 0.35,
              borderRadius: '10px',
            },
            {
              transform: 'translate3d(0px, 0px, 0) scale(1, 1)',
              opacity: 1,
              borderRadius: '18px',
            },
          ],
          {
            duration: 380,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          }
        );
      });
    }

    const assetVidId = extractAssetVideoId(item.videoUrl);
    if (item.imageAssetIds.length === 0 && item.fileAssetIds.length === 0 && !assetVidId) {
      return () => {
        cancelled = true;
      };
    }

    setLoadingAssets(true);
    Promise.all([
      Promise.all(item.imageAssetIds.map((id) => loadAssetBlobUrl(id).catch(() => null))),
      Promise.all(item.fileAssetIds.map((id) => loadAssetBlobUrl(id).catch(() => null))),
      assetVidId ? loadAssetBlobUrl(assetVidId).catch(() => null) : Promise.resolve(null),
    ]).then(([imgs, docs, vid]) => {
      if (cancelled) return;
      setImages(imgs.filter((x): x is LoadedAsset => x !== null));
      setFiles(docs.filter((x): x is LoadedAsset => x !== null));
      setUploadedVideoUrl(vid?.url || null);
      setLoadingAssets(false);
    });

    return () => {
      cancelled = true;
    };
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleAnimatedClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, handleAnimatedClose]);

  if (!item) return null;

  const activeImg = images[imgIndex];
  const driveVideoId = extractGoogleDriveId(item.videoUrl);
  const safeVideo = uploadedVideoUrl || sanitizeHttpUrl(item.videoUrl);
  const hasSecondaryContent =
    Boolean(item.description?.trim()) || files.length > 0 || item.links.length > 0;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 backdrop-blur-xl sm:p-5"
      onClick={handleAnimatedClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        ref={panelRef}
        className="relative flex h-[92vh] w-[96vw] max-w-6xl flex-col overflow-hidden rounded-[18px] border border-white/20 bg-[#081d38]/82 text-white shadow-2xl backdrop-blur-2xl will-change-transform"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar with Icon-Only Close */}
        <div className="flex items-center justify-between gap-4 border-b border-white/12 px-5 py-3.5">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold tracking-wider text-sky-300/85 uppercase">
              {[item.row1, item.row2, item.row3].filter(Boolean).join(' · ') || item.keyLabel}
            </div>
            <h3 className="mt-0.5 truncate text-lg font-bold tracking-tight text-white sm:text-xl">
              {item.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleAnimatedClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white hover:text-[#081d38]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Fullscreen Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {images.length > 0 && activeImg && (
            <div className="relative overflow-hidden rounded-xl bg-black/90">
              <img
                src={activeImg.url}
                alt={activeImg.meta.name}
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[72vh] w-full object-contain"
              />
              {images.length > 1 && (
                <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setImgIndex((imgIndex - 1 + images.length) % images.length)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-md transition hover:bg-black"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="rounded-full border border-white/15 bg-black/65 px-3.5 py-1 text-xs font-semibold tabular-nums backdrop-blur-md">
                    {imgIndex + 1} / {images.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setImgIndex((imgIndex + 1) % images.length)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/65 text-white backdrop-blur-md transition hover:bg-black"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleAnimatedClose}
                aria-label="Exit fullscreen"
                className="absolute right-3.5 bottom-3.5 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#08162a]/75 text-white backdrop-blur-md transition hover:scale-105 hover:border-white/60 hover:bg-[#0f325c]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                  <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                </svg>
              </button>
            </div>
          )}

          {item.youtubeId && (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
              {playYt ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}?autoplay=1&mute=1&loop=1&playlist=${item.youtubeId}&playsinline=1&rel=0`}
                  title={item.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlayYt(true)}
                  className="group relative h-full w-full"
                  aria-label="Play"
                >
                  <img
                    src={item.youtubeThumb || `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#081d38] shadow-lg transition group-hover:scale-105">
                      <Play className="h-6 w-6 fill-current" />
                    </span>
                  </div>
                </button>
              )}
            </div>
          )}

          {!images.length && !item.youtubeId && driveVideoId && driveStreamFailed && (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://drive.google.com/file/d/${driveVideoId}/preview`}
                title={item.title}
                className="h-full w-full border-0"
                allow="autoplay; fullscreen"
                allowFullScreen
              />
            </div>
          )}

          {!images.length && !item.youtubeId && driveVideoId && !driveStreamFailed && (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video
                src={`/api/drive-video/${encodeURIComponent(driveVideoId)}`}
                controls
                autoPlay
                muted
                loop
                playsInline
                onError={() => setDriveStreamFailed(true)}
                className="mx-auto max-h-[72vh] w-full object-contain"
              />
              <button
                type="button"
                onClick={handleAnimatedClose}
                aria-label="Exit fullscreen"
                className="absolute right-3.5 bottom-3.5 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#08162a]/75 text-white backdrop-blur-md transition hover:scale-105 hover:border-white/60 hover:bg-[#0f325c]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                  <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                </svg>
              </button>
            </div>
          )}

          {!images.length && !item.youtubeId && !driveVideoId && safeVideo && (
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video
                src={safeVideo}
                controls
                autoPlay
                muted
                loop
                playsInline
                className="mx-auto max-h-[72vh] w-full object-contain"
              />
              <button
                type="button"
                onClick={handleAnimatedClose}
                aria-label="Exit fullscreen"
                className="absolute right-3.5 bottom-3.5 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#08162a]/75 text-white backdrop-blur-md transition hover:scale-105 hover:border-white/60 hover:bg-[#0f325c]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                  <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                </svg>
              </button>
            </div>
          )}

          {loadingAssets && (
            <div className="flex justify-center py-4">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            </div>
          )}

          {hasSecondaryContent && item.description?.trim() && (
            <div className="rounded-xl border border-white/15 bg-white/6 p-4 backdrop-blur-md">
              <div className="text-xs font-semibold text-sky-300/85">{item.keyLabel}</div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-white/90">
                {item.description}
              </p>
            </div>
          )}

          {files.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold tracking-wider text-white/60 uppercase">
                {t.attachmentsTitle}
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {files.map((f) => {
                  const ext = getFileExtensionBadge(f.meta.name);
                  const isPdf = ext === 'PDF';
                  return (
                    <div
                      key={f.meta.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/6 px-3.5 py-2.5 backdrop-blur-md"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded bg-sky-400/20 text-[11px] font-bold text-sky-200">
                          {ext}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-white">
                            {f.meta.name}
                          </div>
                          <div className="text-xs text-white/50">{formatFileSize(f.meta.size)}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isPdf && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPdfUrl(previewPdfUrl === f.url ? null : f.url)
                            }
                            aria-label="Preview"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white hover:bg-white/15"
                          >
                            {previewPdfUrl === f.url ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <a
                          href={f.url}
                          download={f.meta.name}
                          aria-label="Download"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#081d38] hover:bg-[#cfe5ff]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>

              {previewPdfUrl && (
                <div className="mt-3 overflow-hidden rounded-xl border border-white/15 bg-black">
                  <iframe
                    src={previewPdfUrl}
                    title="PDF Preview"
                    className="h-[55vh] w-full border-0"
                  />
                </div>
              )}
            </div>
          )}

          {item.links.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold tracking-wider text-white/60 uppercase">
                {t.linksTitle}
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {item.links.map((lnk, idx) => {
                  const safe = sanitizeHttpUrl(lnk.url);
                  if (!safe) return null;
                  return (
                    <a
                      key={idx}
                      href={safe}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/6 px-3.5 py-2.5 backdrop-blur-md transition hover:border-sky-300/40 hover:bg-white/12"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-white">{lnk.label}</div>
                        <div className="truncate text-xs text-sky-300/80">
                          {detectLinkPlatform(safe)}
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-white/70" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}