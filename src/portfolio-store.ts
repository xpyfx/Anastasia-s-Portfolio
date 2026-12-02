import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { db, handleFirestoreError, OperationType } from './firebase';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type MediaType = 'video' | 'image' | 'youtube' | 'file' | 'link';

export interface CloudLinkItem {
  label: string;
  url: string;
}

export type StationViewMode = 'finder' | 'featured';

export interface ComputerStation {
  id: string;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  defaultView: StationViewMode;
  visible: boolean;
  sortOrder: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PortfolioCase {
  id: string;
  title: string;
  row1: string;
  row2: string;
  row3: string;
  keyLabel: string;
  description: string;
  mediaType: MediaType;
  stationId: string;
  videoUrl: string;
  youtubeUrl: string;
  youtubeId: string;
  youtubeThumb: string;
  imageAssetIds: string[];
  fileAssetIds: string[];
  links: CloudLinkItem[];
  published: boolean;
  sortOrder: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isStarterFallback?: boolean;
}

export interface PortfolioAssetMeta {
  id: string;
  caseId: string;
  kind: 'image' | 'file';
  name: string;
  mime: string;
  size: number;
  chunkCount: number;
  isPublic: boolean;
  ownerId: string;
  createdAt?: unknown;
}

export interface LoadedAsset {
  meta: PortfolioAssetMeta;
  url: string;
}

export interface AuthorizedEditor {
  email: string;
  addedBy: string;
  createdAt?: unknown;
}

const R2 = 'https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/aaaf/';

export const DEFAULT_STATIONS: ComputerStation[] = [
  {
    id: 'station_1',
    titleZh: '動態與視覺',
    titleEn: 'MOTION & VISUAL',
    subtitleZh: '動態海報・平面視覺・品牌動態展示',
    subtitleEn: 'Motion graphics, dynamic posters & visual studies',
    defaultView: 'featured',
    visible: true,
    sortOrder: 1,
    ownerId: 'starter',
  },
  {
    id: 'station_2',
    titleZh: '網頁設計',
    titleEn: 'WEB DESIGN',
    subtitleZh: '互動網頁・UI / UX 介面與數位體驗',
    subtitleEn: 'Interactive web builds, UI/UX & digital experiences',
    defaultView: 'finder',
    visible: true,
    sortOrder: 2,
    ownerId: 'starter',
  },
  {
    id: 'station_3',
    titleZh: '簡報設計',
    titleEn: 'PRESENTATIONS',
    subtitleZh: '品牌提案・簡報排版與視覺敘事系統',
    subtitleEn: 'Pitch decks, slide systems & visual storytelling',
    defaultView: 'finder',
    visible: true,
    sortOrder: 3,
    ownerId: 'starter',
  },
  {
    id: 'station_4',
    titleZh: '專案企劃',
    titleEn: 'PROJECTS',
    subtitleZh: '完整專案・跨媒體整合與企劃執行紀錄',
    subtitleEn: 'End-to-end projects & cross-media case studies',
    defaultView: 'finder',
    visible: true,
    sortOrder: 4,
    ownerId: 'starter',
  },
];

export const STARTER_CASES: PortfolioCase[] = [
  {
    id: 'vell-lookbook',
    title: 'VELL LOOKBOOK',
    row1: 'STUDIO VELL',
    row2: 'E-COMMERCE',
    row3: '2026',
    keyLabel: '// vell lookbook',
    description:
      '— a runway lookbook where every look steps forward on scroll and the cart follows along.',
    mediaType: 'video',
    stationId: 'station_1',
    videoUrl: R2 + 'vell-lookbook.mp4',
    youtubeUrl: '',
    youtubeId: '',
    youtubeThumb: '',
    imageAssetIds: [],
    fileAssetIds: [],
    links: [],
    published: true,
    sortOrder: 1,
    ownerId: 'starter',
    isStarterFallback: true,
  },
  {
    id: 'vasari-shelf',
    title: 'VASARI SHELF',
    row1: 'VASARI ARCHIVE',
    row2: 'PORTFOLIO',
    row3: '2026',
    keyLabel: '// vasari shelf',
    description:
      '— a director’s archive told as a shelf of tapes: pull one out and its story plays.',
    mediaType: 'video',
    stationId: 'station_1',
    videoUrl: R2 + 'vasari-vhs-hero.mp4',
    youtubeUrl: '',
    youtubeId: '',
    youtubeThumb: '',
    imageAssetIds: [],
    fileAssetIds: [],
    links: [],
    published: true,
    sortOrder: 2,
    ownerId: 'starter',
    isStarterFallback: true,
  },
  {
    id: 'mina-portrait',
    title: 'MINA PORTRAIT',
    row1: 'MINA 3D',
    row2: 'PERSONAL SITE',
    row3: '2025',
    keyLabel: '// mina portrait',
    description:
      '— a 3D creator’s homepage where the portrait follows your cursor and pulls faces.',
    mediaType: 'video',
    stationId: 'station_1',
    videoUrl: R2 + 'living-portrait-hero.mp4',
    youtubeUrl: '',
    youtubeId: '',
    youtubeThumb: '',
    imageAssetIds: [],
    fileAssetIds: [],
    links: [],
    published: true,
    sortOrder: 3,
    ownerId: 'starter',
    isStarterFallback: true,
  },
];

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractYouTubeId(raw: string): string {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return '';
  }
  return '';
}

export function buildYouTubeThumb(videoId: string): string {
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
}

export function extractGoogleDriveId(raw: string): string {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'drive.google.com') return '';
    const fileMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (fileMatch?.[1]) return fileMatch[1];
    const idParam = u.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) return idParam;
    return '';
  } catch {
    return '';
  }
}

export function extractAssetVideoId(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^asset:\/\/([a-zA-Z0-9_-]{1,128})$/);
  return match?.[1] || '';
}

export function detectLinkPlatform(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes('drive.google.com') || host.includes('docs.google.com')) return 'Google Drive';
    if (host.includes('dropbox.com')) return 'Dropbox';
    if (host.includes('onedrive.live.com') || host.includes('1drv.ms')) return 'OneDrive';
    if (host.includes('figma.com')) return 'Figma';
    if (host.includes('notion.so') || host.includes('notion.site')) return 'Notion';
    if (host.includes('vimeo.com')) return 'Vimeo';
    if (host.includes('youtube.com') || host.includes('youtu.be')) return 'YouTube';
    if (host.includes('behance.net')) return 'Behance';
    if (host.includes('instagram.com')) return 'Instagram';
    return host.replace(/^www\./, '');
  } catch {
    return 'Cloud Link';
  }
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

const assetCache = new Map<string, Promise<LoadedAsset>>();
const assetMetaCache = new Map<string, PortfolioAssetMeta>();

export function withTimeout<T>(promise: Promise<T>, ms: number, stepLabel: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      reject(
        new Error(
          `「${stepLabel}」連線逾時（超過 ${Math.round(ms / 1000)} 秒未回應），請確認網路連線或重新整理後再試`
        )
      );
    }, ms);
    promise.then(
      (val) => {
        globalThis.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        globalThis.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function getAssetMeta(assetId: string): Promise<PortfolioAssetMeta | null> {
  if (assetMetaCache.has(assetId)) return assetMetaCache.get(assetId)!;
  const path = `caseAssets/${assetId}`;
  try {
    const snap = await getDoc(doc(db, 'caseAssets', assetId));
    if (!snap.exists()) return null;
    const meta = snap.data() as PortfolioAssetMeta;
    assetMetaCache.set(assetId, meta);
    return meta;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function loadAssetBlobUrl(assetId: string): Promise<LoadedAsset> {
  const cached = assetCache.get(assetId);
  if (cached) return cached;

  const promise = (async () => {
    const metaPath = `caseAssets/${assetId}`;
    let meta: PortfolioAssetMeta;
    try {
      const metaSnap = await getDoc(doc(db, 'caseAssets', assetId));
      if (!metaSnap.exists()) {
        throw new Error(`Asset ${assetId} not found`);
      }
      meta = metaSnap.data() as PortfolioAssetMeta;
      assetMetaCache.set(assetId, meta);
    } catch (error) {
      assetCache.delete(assetId);
      handleFirestoreError(error, OperationType.GET, metaPath);
    }

    const chunksPath = `caseAssets/${assetId}/chunks`;
    try {
      // Fetch each chunk directly by deterministic ID c_0..c_{n-1} using O(1) getDoc
      // This works cleanly for both logged-in owners and logged-out visitors with zero query mismatch
      const chunkIndices = Array.from({ length: meta.chunkCount }, (_, i) => i);
      const chunkSnaps = [];
      for (let i = 0; i < chunkIndices.length; i += 15) {
        const batchIndices = chunkIndices.slice(i, i + 15);
        const batchSnaps = await Promise.all(
          batchIndices.map((idxChunk) =>
            getDoc(doc(db, 'caseAssets', assetId, 'chunks', `c_${idxChunk}`))
          )
        );
        chunkSnaps.push(...batchSnaps);
      }

      const b64Parts: string[] = [];
      let allFound = true;
      chunkSnaps.forEach((snap) => {
        if (snap.exists()) {
          const chunk = snap.data() as { index: number; data: string };
          b64Parts[chunk.index] = chunk.data;
        } else {
          allFound = false;
        }
      });

      // Fallback to public-filtered list if legacy chunk IDs existed
      if (!allFound) {
        const q = query(
          collection(db, 'caseAssets', assetId, 'chunks'),
          where('isPublic', '==', true)
        );
        const listSnap = await getDocs(q);
        listSnap.forEach((d) => {
          const chunk = d.data() as { index: number; data: string };
          b64Parts[chunk.index] = chunk.data;
        });
      }

      const fullB64 = b64Parts.join('');
      const binStr = atob(fullB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const lowerName = (meta.name || '').toLowerCase();
      const resolvedMime = lowerName.endsWith('.pdf')
        ? 'application/pdf'
        : meta.mime || 'application/octet-stream';
      const blob = new Blob([bytes], { type: resolvedMime });
      return { meta, url: URL.createObjectURL(blob) };
    } catch (error) {
      assetCache.delete(assetId);
      handleFirestoreError(error, OperationType.GET, chunksPath);
    }
  })();

  assetCache.set(assetId, promise);
  return promise;
}

export interface PdfThumbResult {
  url: string;
  isLandscape: boolean;
}

const pdfThumbCache = new Map<string, Promise<PdfThumbResult>>();

export function loadPdfFirstPageThumbUrl(assetId: string): Promise<PdfThumbResult> {
  const cached = pdfThumbCache.get(assetId);
  if (cached) return cached;

  const promise = (async (): Promise<PdfThumbResult> => {
    const loaded = await loadAssetBlobUrl(assetId);
    const loadingTask = pdfjsLib.getDocument({ url: loaded.url });
    const pdfDoc = await loadingTask.promise;
    try {
      const page = await pdfDoc.getPage(1);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(2, Math.max(0.4, 560 / Math.max(1, baseVp.width)));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas 2D context unavailable');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        background: '#ffffff',
      }).promise;

      const thumbBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.9)
      );
      const thumbUrl = thumbBlob
        ? URL.createObjectURL(thumbBlob)
        : canvas.toDataURL('image/png');
      return {
        url: thumbUrl,
        isLandscape: viewport.width >= viewport.height,
      };
    } finally {
      await loadingTask.destroy().catch(() => {});
    }
  })().catch((err) => {
    pdfThumbCache.delete(assetId);
    throw err;
  });

  pdfThumbCache.set(assetId, promise);
  return promise;
}

const CHUNK_CHAR_SIZE = 600_000;
const MAX_CHUNKS = 65;
const MAX_RAW_FILE_BYTES = 25 * 1024 * 1024;

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function resolveImageMime(file: File): string {
  if (['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`無法讀取圖片「${file.name}」`));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

export async function compressImageToCanvasFile(
  file: File,
  options?: { maxWidth?: number; quality?: number; maxBytes?: number }
): Promise<File> {
  const srcMime = resolveImageMime(file);
  if (!srcMime) {
    throw new Error('僅支援 PNG、JPG 或 WEBP 圖片格式');
  }

  const maxWidth = options?.maxWidth ?? 1200;
  const baseQuality = options?.quality ?? 0.75;
  const maxBytes = options?.maxBytes ?? 600_000;

  const img = await loadImageElement(file);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) {
    throw new Error(`圖片「${file.name}」尺寸無效`);
  }

  let targetW = naturalW;
  let targetH = naturalH;
  if (targetW > maxWidth) {
    const ratio = maxWidth / targetW;
    targetW = maxWidth;
    targetH = Math.max(1, Math.round(naturalH * ratio));
  }

  const preferredMime = srcMime === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
  let blob: Blob | null = null;
  let finalMime = preferredMime;

  const renderAt = async (w: number, h: number, mime: string, q: number): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvasToBlob(canvas, mime, q);
  };

  blob = await renderAt(targetW, targetH, preferredMime, baseQuality);
  if (!blob || (preferredMime === 'image/webp' && blob.type !== 'image/webp')) {
    finalMime = 'image/jpeg';
    blob = await renderAt(targetW, targetH, finalMime, baseQuality);
  }

  if (blob && blob.size > maxBytes) {
    for (const q of [0.62, 0.5]) {
      const nextBlob = await renderAt(targetW, targetH, finalMime, q);
      if (nextBlob && nextBlob.size < blob.size) {
        blob = nextBlob;
      }
      if (blob.size <= maxBytes) break;
    }
  }

  if (!blob) {
    return file;
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
  const ext = finalMime === 'image/webp' ? '.webp' : '.jpg';
  return new File([blob], `${baseName}${ext}`, {
    type: finalMime,
    lastModified: Date.now(),
  });
}

async function compressImageIfNeeded(
  file: File
): Promise<{ bytes: ArrayBuffer; mime: string; name: string }> {
  const srcMime = resolveImageMime(file);
  if (!srcMime) {
    throw new Error('僅支援 PNG、JPG 或 WEBP 圖片格式');
  }
  if (file.size <= 550_000 && (srcMime === 'image/webp' || srcMime === 'image/jpeg')) {
    return { bytes: await file.arrayBuffer(), mime: srcMime, name: file.name };
  }
  const compressed = await compressImageToCanvasFile(file, {
    maxWidth: 1200,
    quality: 0.75,
    maxBytes: 600_000,
  });
  return {
    bytes: await compressed.arrayBuffer(),
    mime: compressed.type || srcMime,
    name: compressed.name,
  };
}

async function storeChunkedAsset(params: {
  caseId: string;
  kind: 'image' | 'file';
  name: string;
  mime: string;
  bytes: ArrayBuffer;
  ownerId: string;
  isPublic: boolean;
}): Promise<string> {
  const b64 = arrayBufferToBase64(params.bytes);
  const chunkCount = Math.ceil(b64.length / CHUNK_CHAR_SIZE);
  if (chunkCount > MAX_CHUNKS || params.bytes.byteLength > MAX_RAW_FILE_BYTES) {
    throw new Error(`檔案「${params.name}」過大，請控制在 25MB 以內`);
  }

  const assetId = makeSafeId(params.kind === 'image' ? 'img' : 'doc');
  const assetPath = `caseAssets/${assetId}`;

  try {
    await withTimeout(
      setDoc(doc(db, 'caseAssets', assetId), {
        id: assetId,
        caseId: params.caseId,
        kind: params.kind,
        name: params.name.slice(0, 200),
        mime: params.mime.slice(0, 150) || 'application/octet-stream',
        size: params.bytes.byteLength,
        chunkCount,
        isPublic: params.isPublic,
        ownerId: params.ownerId,
        createdAt: serverTimestamp(),
      }),
      25_000,
      `建立檔案索引 (${params.name})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, assetPath);
  }

  const chunkPath = `caseAssets/${assetId}/chunks`;
  try {
    for (let i = 0; i < chunkCount; i += 4) {
      const batch = writeBatch(db);
      for (let j = i; j < Math.min(i + 4, chunkCount); j++) {
        const slice = b64.slice(j * CHUNK_CHAR_SIZE, (j + 1) * CHUNK_CHAR_SIZE);
        const cRef = doc(db, 'caseAssets', assetId, 'chunks', `c_${j}`);
        batch.set(cRef, {
          index: j,
          data: slice,
          isPublic: params.isPublic,
          ownerId: params.ownerId,
        });
      }
      await withTimeout(batch.commit(), 45_000, `上傳檔案資料 (${params.name})`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, chunkPath);
  }

  return assetId;
}

export async function uploadImageAsset(
  caseId: string,
  file: File,
  ownerId: string,
  isPublic: boolean
): Promise<string> {
  const prepared = await compressImageIfNeeded(file);
  return storeChunkedAsset({
    caseId,
    kind: 'image',
    name: prepared.name,
    mime: prepared.mime,
    bytes: prepared.bytes,
    ownerId,
    isPublic,
  });
}

const ALLOWED_DOC_EXTS = ['.pdf', '.docx', '.xlsx', '.doc', '.xls'];
const EXT_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.doc': 'application/msword',
  '.xls': 'application/vnd.ms-excel',
};

export async function uploadDocumentAsset(
  caseId: string,
  file: File,
  ownerId: string,
  isPublic: boolean
): Promise<string> {
  const lower = file.name.toLowerCase();
  const ext = ALLOWED_DOC_EXTS.find((e) => lower.endsWith(e));
  if (!ext) {
    throw new Error('僅支援 PDF、DOCX、XLSX（含 DOC/XLS）檔案格式');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error(`檔案「${file.name}」超過 25MB 上限`);
  }
  const bytes = await file.arrayBuffer();
  const mime =
    ext === '.pdf' ? 'application/pdf' : file.type || EXT_TO_MIME[ext] || 'application/octet-stream';
  return storeChunkedAsset({
    caseId,
    kind: 'file',
    name: file.name,
    mime,
    bytes,
    ownerId,
    isPublic,
  });
}

const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm', '.mov'];
const VIDEO_EXT_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

export async function uploadVideoAsset(
  caseId: string,
  file: File,
  ownerId: string,
  isPublic: boolean
): Promise<string> {
  const lower = file.name.toLowerCase();
  const ext = ALLOWED_VIDEO_EXTS.find((e) => lower.endsWith(e));
  if (!ext && !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
    throw new Error('僅支援 MP4、WEBM 或 MOV 影片格式');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error(`影片「${file.name}」超過 25MB 上限`);
  }
  const bytes = await file.arrayBuffer();
  const mime = file.type || (ext ? VIDEO_EXT_TO_MIME[ext] : 'video/mp4');
  return storeChunkedAsset({
    caseId,
    kind: 'file',
    name: file.name,
    mime,
    bytes,
    ownerId,
    isPublic,
  });
}

export async function updateAssetVisibility(assetId: string, isPublic: boolean): Promise<void> {
  const assetPath = `caseAssets/${assetId}`;
  try {
    const metaSnap = await withTimeout(
      getDoc(doc(db, 'caseAssets', assetId)),
      15_000,
      '讀取附件公開狀態'
    );
    if (!metaSnap.exists()) return;
    const meta = metaSnap.data() as PortfolioAssetMeta;
    if (meta.isPublic === isPublic) return;
    await withTimeout(
      updateDoc(doc(db, 'caseAssets', assetId), { isPublic }),
      20_000,
      '更新附件公開狀態'
    );
    const batch = writeBatch(db);
    for (let i = 0; i < meta.chunkCount; i++) {
      batch.update(doc(db, 'caseAssets', assetId, 'chunks', `c_${i}`), { isPublic });
    }
    await withTimeout(batch.commit(), 25_000, '同步附件區塊狀態');
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, assetPath);
  }
}

export async function deleteAssetAndChunks(assetId: string): Promise<void> {
  const assetPath = `caseAssets/${assetId}`;
  try {
    const chunksSnap = await getDocs(collection(db, 'caseAssets', assetId, 'chunks'));
    const batch = writeBatch(db);
    chunksSnap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    await deleteDoc(doc(db, 'caseAssets', assetId));
    assetCache.delete(assetId);
    pdfThumbCache.delete(assetId);
    assetMetaCache.delete(assetId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, assetPath);
  }
}

function sortCases(list: PortfolioCase[]): PortfolioCase[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

function sortStations(list: ComputerStation[]): ComputerStation[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeCase(raw: PortfolioCase): PortfolioCase {
  return {
    ...raw,
    stationId: raw.stationId && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.stationId) ? raw.stationId : 'station_1',
    imageAssetIds: Array.isArray(raw.imageAssetIds) ? raw.imageAssetIds : [],
    fileAssetIds: Array.isArray(raw.fileAssetIds) ? raw.fileAssetIds : [],
    links: Array.isArray(raw.links) ? raw.links : [],
  };
}

export function subscribePublicCases(
  onUpdate: (cases: PortfolioCase[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'cases'), where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: PortfolioCase[] = [];
      snap.forEach((d) => items.push(normalizeCase(d.data() as PortfolioCase)));
      onUpdate(sortCases(items));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'cases');
    }
  );
}

export function subscribeOwnerCases(
  onUpdate: (cases: PortfolioCase[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'cases'),
    (snap) => {
      const items: PortfolioCase[] = [];
      snap.forEach((d) => items.push(normalizeCase(d.data() as PortfolioCase)));
      onUpdate(sortCases(items));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'cases');
    }
  );
}

export function subscribePublicStations(
  onUpdate: (stations: ComputerStation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'stations'), where('visible', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const items: ComputerStation[] = [];
      snap.forEach((d) => items.push(d.data() as ComputerStation));
      onUpdate(sortStations(items));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'stations');
    }
  );
}

export function subscribeOwnerStations(
  onUpdate: (stations: ComputerStation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'stations'),
    (snap) => {
      const items: ComputerStation[] = [];
      snap.forEach((d) => items.push(d.data() as ComputerStation));
      onUpdate(sortStations(items));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'stations');
    }
  );
}

export async function seedDefaultStationsIfNeeded(ownerId: string, force = false): Promise<void> {
  try {
    if (!force) {
      const existing = await getDocs(collection(db, 'stations'));
      if (!existing.empty) return;
    }
    for (const st of DEFAULT_STATIONS) {
      await setDoc(doc(db, 'stations', st.id), {
        id: st.id,
        titleZh: st.titleZh,
        titleEn: st.titleEn,
        subtitleZh: st.subtitleZh,
        subtitleEn: st.subtitleEn,
        defaultView: st.defaultView,
        visible: st.visible,
        sortOrder: st.sortOrder,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stations');
  }
}

export async function saveStation(
  station: Omit<ComputerStation, 'ownerId' | 'createdAt' | 'updatedAt'>,
  ownerId: string,
  isExisting: boolean
): Promise<void> {
  const stationId =
    station.id && /^[a-zA-Z0-9_-]{1,64}$/.test(station.id)
      ? station.id
      : makeSafeId('station').slice(0, 64);
  const path = `stations/${stationId}`;
  const titleZh = station.titleZh.trim().slice(0, 40) || '未命名展示區';
  const titleEn = station.titleEn.trim().slice(0, 40) || 'UNTITLED';
  const subtitleZh = station.subtitleZh.trim().slice(0, 80);
  const subtitleEn = station.subtitleEn.trim().slice(0, 80);

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'stations', stationId), {
        titleZh,
        titleEn,
        subtitleZh,
        subtitleEn,
        defaultView: station.defaultView,
        visible: station.visible,
        sortOrder: station.sortOrder,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'stations', stationId), {
        id: stationId,
        titleZh,
        titleEn,
        subtitleZh,
        subtitleEn,
        defaultView: station.defaultView,
        visible: station.visible,
        sortOrder: station.sortOrder,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateStationSortOrder(stationId: string, sortOrder: number): Promise<void> {
  const path = `stations/${stationId}`;
  try {
    await updateDoc(doc(db, 'stations', stationId), {
      sortOrder,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeEditors(
  onUpdate: (editors: AuthorizedEditor[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'editors'),
    (snap) => {
      const list: AuthorizedEditor[] = [];
      snap.forEach((d) => list.push(d.data() as AuthorizedEditor));
      onUpdate(list.sort((a, b) => a.email.localeCompare(b.email)));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'editors');
    }
  );
}

export async function addAuthorizedEditor(email: string, addedByUid: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized) || normalized.length > 128) {
    throw new Error('請輸入有效的 Email 地址');
  }
  const path = `editors/${normalized}`;
  try {
    await setDoc(doc(db, 'editors', normalized), {
      email: normalized,
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAuthorizedEditor(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const path = `editors/${normalized}`;
  try {
    await deleteDoc(doc(db, 'editors', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterCasesIfNeeded(ownerId: string, force = false): Promise<boolean> {
  const settingsRef = doc(db, 'settings', 'portfolio');
  try {
    if (!force) {
      const snap = await getDoc(settingsRef);
      if (snap.exists() && snap.data()?.seeded === true) {
        return false;
      }
      const existingCases = await getDocs(collection(db, 'cases'));
      if (!existingCases.empty) {
        await setDoc(settingsRef, {
          seeded: true,
          ownerId,
          updatedAt: serverTimestamp(),
        });
        return false;
      }
    }

    for (const starter of STARTER_CASES) {
      const cRef = doc(db, 'cases', starter.id);
      await setDoc(cRef, {
        id: starter.id,
        title: starter.title,
        row1: starter.row1,
        row2: starter.row2,
        row3: starter.row3,
        keyLabel: starter.keyLabel,
        description: starter.description,
        mediaType: starter.mediaType,
        stationId: starter.stationId,
        videoUrl: starter.videoUrl,
        youtubeUrl: '',
        youtubeId: '',
        youtubeThumb: '',
        imageAssetIds: [],
        fileAssetIds: [],
        links: [],
        published: true,
        sortOrder: starter.sortOrder,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(settingsRef, {
      seeded: true,
      ownerId,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/portfolio');
  }
}

export interface SaveCasePayload {
  id?: string;
  title: string;
  row1: string;
  row2: string;
  row3: string;
  keyLabel: string;
  description: string;
  mediaType: MediaType;
  stationId: string;
  videoUrl: string;
  newVideoFile?: File | null;
  youtubeUrl: string;
  keptImageAssetIds: string[];
  newImageFiles: File[];
  keptFileAssetIds: string[];
  newDocFiles: File[];
  removedAssetIds: string[];
  links: CloudLinkItem[];
  published: boolean;
  wasPublished?: boolean;
  sortOrder: number;
  onProgress?: (label: string) => void;
}

export async function savePortfolioCase(
  payload: SaveCasePayload,
  ownerId: string,
  isEdit: boolean
): Promise<string> {
  const report = payload.onProgress;
  const caseId = payload.id && /^[a-zA-Z0-9_-]+$/.test(payload.id) ? payload.id : makeSafeId('case');
  const stationId =
    payload.stationId && /^[a-zA-Z0-9_-]{1,64}$/.test(payload.stationId)
      ? payload.stationId
      : 'station_1';

  const visibilityUnchanged = isEdit && payload.wasPublished === payload.published;

  const existingVideoAssetId = extractAssetVideoId(payload.videoUrl);
  let safeVideoUrl = existingVideoAssetId
    ? `asset://${existingVideoAssetId}`
    : sanitizeHttpUrl(payload.videoUrl).slice(0, 500);

  if (payload.newVideoFile) {
    report?.('上傳影片中...');
    const uploadedVidId = await uploadVideoAsset(
      caseId,
      payload.newVideoFile,
      ownerId,
      payload.published
    );
    safeVideoUrl = `asset://${uploadedVidId}`;
  } else if (existingVideoAssetId && !visibilityUnchanged) {
    await updateAssetVisibility(existingVideoAssetId, payload.published);
  }

  const safeYtUrl = sanitizeHttpUrl(payload.youtubeUrl).slice(0, 300);
  const youtubeId = extractYouTubeId(safeYtUrl);
  const youtubeThumb = buildYouTubeThumb(youtubeId);

  const safeLinks = payload.links
    .map((l) => ({
      label: l.label.trim().slice(0, 80),
      url: sanitizeHttpUrl(l.url).slice(0, 600),
    }))
    .filter((l) => l.label && l.url)
    .slice(0, 5);

  const imgFilesToUpload = payload.newImageFiles.slice(
    0,
    Math.max(0, 8 - payload.keptImageAssetIds.length)
  );
  let imgDone = 0;
  if (imgFilesToUpload.length > 0) {
    report?.(`上傳圖片中 (0/${imgFilesToUpload.length})...`);
  }
  const uploadedImgIds = await Promise.all(
    imgFilesToUpload.map(async (imgFile) => {
      const aid = await uploadImageAsset(caseId, imgFile, ownerId, payload.published);
      imgDone += 1;
      report?.(`上傳圖片中 (${imgDone}/${imgFilesToUpload.length})...`);
      return aid;
    })
  );

  const docFilesToUpload = payload.newDocFiles.slice(
    0,
    Math.max(0, 6 - payload.keptFileAssetIds.length)
  );
  let docDone = 0;
  if (docFilesToUpload.length > 0) {
    report?.(`上傳檔案中 (0/${docFilesToUpload.length})...`);
  }
  const uploadedDocIds = await Promise.all(
    docFilesToUpload.map(async (docFile) => {
      const aid = await uploadDocumentAsset(caseId, docFile, ownerId, payload.published);
      docDone += 1;
      report?.(`上傳檔案中 (${docDone}/${docFilesToUpload.length})...`);
      return aid;
    })
  );

  const imageAssetIds = [...payload.keptImageAssetIds, ...uploadedImgIds].slice(0, 8);
  const fileAssetIds = [...payload.keptFileAssetIds, ...uploadedDocIds].slice(0, 6);

  if (!visibilityUnchanged) {
    const keptIds = [...payload.keptImageAssetIds, ...payload.keptFileAssetIds];
    if (keptIds.length > 0) {
      report?.('同步附件公開設定中...');
      await Promise.all(keptIds.map((aid) => updateAssetVisibility(aid, payload.published)));
    }
  }

  if (payload.removedAssetIds.length > 0) {
    await Promise.all(
      payload.removedAssetIds.map((rid) =>
        deleteAssetAndChunks(rid).catch((err) => {
          console.warn('清理已移除附件時發生非致命錯誤:', rid, err);
        })
      )
    );
  }

  const title = payload.title.trim().slice(0, 60) || 'UNTITLED CASE';
  const keyLabel = payload.keyLabel.trim().slice(0, 48) || `// ${title.toLowerCase().slice(0, 30)}`;
  const description = payload.description.trim().slice(0, 1200) || '— portfolio work.';

  report?.('寫入作品資料中...');
  const path = `cases/${caseId}`;
  try {
    if (isEdit) {
      await withTimeout(
        updateDoc(doc(db, 'cases', caseId), {
          title,
          row1: payload.row1.trim().slice(0, 48),
          row2: payload.row2.trim().slice(0, 48),
          row3: payload.row3.trim().slice(0, 24),
          keyLabel,
          description,
          mediaType: payload.mediaType,
          stationId,
          videoUrl: safeVideoUrl,
          youtubeUrl: safeYtUrl,
          youtubeId,
          youtubeThumb,
          imageAssetIds,
          fileAssetIds,
          links: safeLinks,
          published: payload.published,
          sortOrder: payload.sortOrder,
          updatedAt: serverTimestamp(),
        }),
        25_000,
        '儲存作品更新'
      );
    } else {
      await withTimeout(
        setDoc(doc(db, 'cases', caseId), {
          id: caseId,
          title,
          row1: payload.row1.trim().slice(0, 48),
          row2: payload.row2.trim().slice(0, 48),
          row3: payload.row3.trim().slice(0, 24),
          keyLabel,
          description,
          mediaType: payload.mediaType,
          stationId,
          videoUrl: safeVideoUrl,
          youtubeUrl: safeYtUrl,
          youtubeId,
          youtubeThumb,
          imageAssetIds,
          fileAssetIds,
          links: safeLinks,
          published: payload.published,
          sortOrder: payload.sortOrder,
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        25_000,
        '發佈新作品'
      );
    }
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return caseId;
}

export async function updateCaseSortOrder(caseId: string, sortOrder: number): Promise<void> {
  const path = `cases/${caseId}`;
  try {
    await withTimeout(
      updateDoc(doc(db, 'cases', caseId), {
        sortOrder,
        updatedAt: serverTimestamp(),
      }),
      15_000,
      '更新排序'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePortfolioCase(item: PortfolioCase): Promise<void> {
  const path = `cases/${item.id}`;
  try {
    await withTimeout(deleteDoc(doc(db, 'cases', item.id)), 20_000, '刪除作品');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  const videoAssetId = extractAssetVideoId(item.videoUrl);
  const allAssetIds = [
    ...item.imageAssetIds,
    ...item.fileAssetIds,
    ...(videoAssetId ? [videoAssetId] : []),
  ];
  await Promise.all(
    allAssetIds.map((aid) =>
      deleteAssetAndChunks(aid).catch((err) => {
        console.warn('清理作品附件時發生非致命錯誤:', aid, err);
      })
    )
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtensionBadge(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.docx') || lower.endsWith('.doc')) return 'DOCX';
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'XLSX';
  return 'FILE';
}
