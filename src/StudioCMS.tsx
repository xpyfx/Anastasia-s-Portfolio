import { useEffect, useMemo, useRef, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
  Laptop,
  Link2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
  Youtube,
} from 'lucide-react';
import { auth, checkEditorAccess, googleProvider, OWNER_EMAIL } from './firebase';
import {
  addAuthorizedEditor,
  buildYouTubeThumb,
  compressImageToCanvasFile,
  deletePortfolioCase,
  detectLinkPlatform,
  extractAssetVideoId,
  extractGoogleDriveId,
  extractYouTubeId,
  formatFileSize,
  getAssetMeta,
  getFileExtensionBadge,
  loadAssetBlobUrl,
  removeAuthorizedEditor,
  sanitizeHttpUrl,
  savePortfolioCase,
  saveStation,
  seedDefaultStationsIfNeeded,
  seedStarterCasesIfNeeded,
  subscribeEditors,
  updateCaseSortOrder,
  updateStationSortOrder,
  type AuthorizedEditor,
  type CloudLinkItem,
  type ComputerStation,
  type MediaType,
  type PortfolioAssetMeta,
  type PortfolioCase,
  type StationViewMode,
} from './portfolio-store';

interface StudioCMSProps {
  open: boolean;
  onClose: () => void;
  onOpenSelf: () => void;
  user: User | null;
  isOwner: boolean;
  isRootOwner: boolean;
  cases: PortfolioCase[];
  stations: ComputerStation[];
  onCaseDeleted?: (caseId: string) => void;
  onPreviewCase: (caseId: string) => void;
  onPreviewStation?: (stationId: string) => void;
}

interface ExistingAssetItem {
  id: string;
  meta: PortfolioAssetMeta | null;
  previewUrl?: string;
}

function formatCmsError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '未知錯誤');
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.path ? `${parsed.error}（${parsed.path}）` : parsed.error;
    }
  } catch {
    // Not a JSON-wrapped Firestore error
  }
  return raw;
}

const SAVED_ROW2_STORAGE_KEY = 'haldoren_saved_row2_v1';
const SAVED_KEYLABEL_STORAGE_KEY = 'haldoren_saved_keylabels_v1';

function readSavedFieldHistory(storageKey: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === 'string')
      .map((v) => v.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function appendSavedFieldHistory(storageKey: string, value: string): string[] {
  const trimmed = value.trim();
  const existing = readSavedFieldHistory(storageKey);
  if (!trimmed) return existing;
  const deduped = [
    trimmed,
    ...existing.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
  ].slice(0, 50);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(deduped));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  return deduped;
}

export function StudioCMS({
  open,
  onClose,
  onOpenSelf,
  user,
  isOwner,
  isRootOwner,
  cases,
  stations,
  onCaseDeleted,
  onPreviewCase,
  onPreviewStation,
}: StudioCMSProps) {
  const [tab, setTab] = useState<'list' | 'compose' | 'stations' | 'access'>('list');
  const [listStationFilter, setListStationFilter] = useState<string>('ALL');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Station editor state
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [isCreatingStation, setIsCreatingStation] = useState(false);
  const [stTitleZh, setStTitleZh] = useState('');
  const [stTitleEn, setStTitleEn] = useState('');
  const [stSubtitleZh, setStSubtitleZh] = useState('');
  const [stSubtitleEn, setStSubtitleEn] = useState('');
  const [stDefaultView, setStDefaultView] = useState<StationViewMode>('finder');
  const [stVisible, setStVisible] = useState(true);
  const [savingStation, setSavingStation] = useState(false);
  const [seedingStations, setSeedingStations] = useState(false);
  const [stationError, setStationError] = useState<string | null>(null);

  // Access management state (Root Owner only)
  const [editors, setEditors] = useState<AuthorizedEditor[]>([]);
  const [newEditorEmail, setNewEditorEmail] = useState('');
  const [editorError, setEditorError] = useState<string | null>(null);
  const [addingEditor, setAddingEditor] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);

  // Form state
  const [editingItem, setEditingItem] = useState<PortfolioCase | null>(null);
  const [stationId, setStationId] = useState<string>('station_1');
  const [title, setTitle] = useState('');
  const [row1, setRow1] = useState('');
  const [row2, setRow2] = useState('');
  const [row3, setRow3] = useState(String(new Date().getFullYear()));
  const [keyLabel, setKeyLabel] = useState('');
  const [isCustomRow2, setIsCustomRow2] = useState(false);
  const [isCustomKeyLabel, setIsCustomKeyLabel] = useState(false);
  const [localRow2History, setLocalRow2History] = useState<string[]>(() =>
    readSavedFieldHistory(SAVED_ROW2_STORAGE_KEY)
  );
  const [localKeyLabelHistory, setLocalKeyLabelHistory] = useState<string[]>(() =>
    readSavedFieldHistory(SAVED_KEYLABEL_STORAGE_KEY)
  );
  const [description, setDescription] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('image');
  const [videoUrl, setVideoUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [published, setPublished] = useState(true);

  const [keptImages, setKeptImages] = useState<ExistingAssetItem[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);

  const [keptFiles, setKeptFiles] = useState<ExistingAssetItem[]>([]);
  const [newDocFiles, setNewDocFiles] = useState<File[]>([]);
  const [removedAssetIds, setRemovedAssetIds] = useState<string[]>([]);
  const [newVideoFile, setNewVideoFile] = useState<File | null>(null);
  const [existingVideoMeta, setExistingVideoMeta] = useState<PortfolioAssetMeta | null>(null);

  const [links, setLinks] = useState<CloudLinkItem[]>([]);
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [linkUrlInput, setLinkUrlInput] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveStepText, setSaveStepText] = useState('');
  const [compressingImages, setCompressingImages] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<'image' | 'doc' | 'video' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingCaseId, setDeletingCaseId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const imgInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const row2InputRef = useRef<HTMLInputElement>(null);
  const keyLabelInputRef = useRef<HTMLInputElement>(null);

  const savedRow2Options = useMemo(() => {
    const live = cases.filter((c) => !c.isStarterFallback);
    const orderedCandidates = [
      ...live.filter((c) => (c.stationId || 'station_1') === stationId).map((c) => c.row2),
      ...live.filter((c) => (c.stationId || 'station_1') !== stationId).map((c) => c.row2),
      ...localRow2History,
    ];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of orderedCandidates) {
      const trimmed = (raw || '').trim();
      if (!trimmed) continue;
      const norm = trimmed.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      result.push(trimmed);
    }
    return result;
  }, [cases, stationId, localRow2History]);

  const savedKeyLabelOptions = useMemo(() => {
    const live = cases.filter((c) => !c.isStarterFallback);
    const orderedCandidates = [
      ...live.filter((c) => (c.stationId || 'station_1') === stationId).map((c) => c.keyLabel),
      ...live.filter((c) => (c.stationId || 'station_1') !== stationId).map((c) => c.keyLabel),
      ...localKeyLabelHistory,
    ];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of orderedCandidates) {
      const trimmed = (raw || '').trim();
      if (!trimmed) continue;
      const norm = trimmed.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      result.push(trimmed);
    }
    return result;
  }, [cases, stationId, localKeyLabelHistory]);

  const ytPreviewId = useMemo(() => extractYouTubeId(youtubeUrl), [youtubeUrl]);
  const ytPreviewThumb = useMemo(() => buildYouTubeThumb(ytPreviewId), [ytPreviewId]);
  const driveVideoPreviewId = useMemo(() => extractGoogleDriveId(videoUrl), [videoUrl]);
  const assetVideoId = useMemo(() => extractAssetVideoId(videoUrl), [videoUrl]);
  const [driveStreamStatus, setDriveStreamStatus] = useState<'idle' | 'checking' | 'streamable' | 'private'>('idle');

  useEffect(() => {
    if (!driveVideoPreviewId) {
      setDriveStreamStatus('idle');
      return;
    }
    let cancelled = false;
    setDriveStreamStatus('checking');
    const controller = new AbortController();
    fetch(`/api/drive-video/${encodeURIComponent(driveVideoPreviewId)}`, {
      method: 'GET',
      headers: { Range: 'bytes=0-1' },
      signal: controller.signal,
    })
      .then((r) => {
        if (cancelled) return;
        const ct = (r.headers.get('content-type') || '').toLowerCase();
        setDriveStreamStatus(r.ok && ct.startsWith('video/') ? 'streamable' : 'private');
      })
      .catch(() => {
        if (!cancelled) setDriveStreamStatus('private');
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [driveVideoPreviewId]);

  useEffect(() => {
    const urls = newImageFiles.map((f) => URL.createObjectURL(f));
    setNewImagePreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [newImageFiles]);

  useEffect(() => {
    if (!isRootOwner) {
      setEditors([]);
      if (tab === 'access') setTab('list');
      return;
    }
    const unsub = subscribeEditors(
      (list) => setEditors(list),
      () => setEditors([])
    );
    return () => unsub();
  }, [isRootOwner, tab]);

  const resetForm = () => {
    setEditingItem(null);
    setStationId(
      listStationFilter !== 'ALL'
        ? listStationFilter
        : stations[0]?.id || 'station_1'
    );
    setTitle('');
    setRow1('');
    setRow2('');
    setRow3(String(new Date().getFullYear()));
    setKeyLabel('');
    setIsCustomRow2(false);
    setIsCustomKeyLabel(false);
    setDescription('');
    setMediaType('image');
    setVideoUrl('');
    setYoutubeUrl('');
    setPublished(true);
    setKeptImages([]);
    setNewImageFiles([]);
    setKeptFiles([]);
    setNewDocFiles([]);
    setRemovedAssetIds([]);
    setNewVideoFile(null);
    setExistingVideoMeta(null);
    setLinks([]);
    setLinkLabelInput('');
    setLinkUrlInput('');
    setFormError(null);
    setActionAlert(null);
    setSaveStepText('');
    setDragTarget(null);
  };

  const startEdit = async (item: PortfolioCase) => {
    setEditingItem(item);
    setStationId(item.stationId || stations[0]?.id || 'station_1');
    setTitle(item.title);
    setRow1(item.row1);
    const trimmedRow2 = (item.row2 || '').trim();
    const trimmedKeyLabel = (item.keyLabel || '').trim();
    setRow2(item.row2);
    setRow3(item.row3);
    setKeyLabel(item.keyLabel);
    setIsCustomRow2(
      Boolean(
        trimmedRow2 &&
          !savedRow2Options.some((opt) => opt.toLowerCase() === trimmedRow2.toLowerCase())
      )
    );
    setIsCustomKeyLabel(
      Boolean(
        trimmedKeyLabel &&
          !savedKeyLabelOptions.some((opt) => opt.toLowerCase() === trimmedKeyLabel.toLowerCase())
      )
    );
    setDescription(item.description);
    setMediaType(item.mediaType);
    setVideoUrl(item.videoUrl);
    setYoutubeUrl(item.youtubeUrl);
    setPublished(item.published);
    setNewImageFiles([]);
    setNewDocFiles([]);
    setNewVideoFile(null);
    setExistingVideoMeta(null);
    setRemovedAssetIds([]);
    setLinks(item.links || []);
    setFormError(null);
    setActionAlert(null);
    setTab('compose');

    try {
      const imgItems = await Promise.all(
        item.imageAssetIds.map(async (id) => {
          const loaded = await loadAssetBlobUrl(id).catch(() => null);
          return {
            id,
            meta: loaded?.meta || (await getAssetMeta(id).catch(() => null)),
            previewUrl: loaded?.url,
          };
        })
      );
      setKeptImages(imgItems);

      const docItems = await Promise.all(
        item.fileAssetIds.map(async (id) => ({
          id,
          meta: await getAssetMeta(id).catch(() => null),
        }))
      );
      setKeptFiles(docItems);

      const vidAssetId = extractAssetVideoId(item.videoUrl);
      if (vidAssetId) {
        const vidMeta = await getAssetMeta(vidAssetId).catch(() => null);
        setExistingVideoMeta(vidMeta);
      }
    } catch (err) {
      console.error(err);
      const msg = `讀取作品附件失敗：${formatCmsError(err)}`;
      setFormError(msg);
      setActionAlert(msg);
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const access = await checkEditorAccess(cred.user);
      if (!access.authorized) {
        await signOut(auth);
        setAuthError(
          `此帳號 (${cred.user.email || '未知'}) 沒被邀請。`
        );
      }
    } catch (err) {
      console.error(err);
      setAuthError(formatCmsError(err) || 'You are NOT invited.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleAddEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isRootOwner) return;
    setEditorError(null);
    const normalized = newEditorEmail.trim().toLowerCase();
    if (!normalized) return;
    if (normalized === OWNER_EMAIL.toLowerCase()) {
      setEditorError('擁有者帳號已具備最高權限，無須重複加入');
      return;
    }
    setAddingEditor(true);
    try {
      await addAuthorizedEditor(normalized, user.uid);
      setNewEditorEmail('');
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setEditorError(msg);
      setActionAlert(msg);
    } finally {
      setAddingEditor(false);
    }
  };

  const handleRemoveEditor = async (email: string) => {
    if (!user || !isRootOwner) return;
    setRevokingEmail(email);
    setEditorError(null);
    try {
      await removeAuthorizedEditor(email);
      setConfirmRevokeEmail(null);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setEditorError(msg);
      setActionAlert(msg);
    } finally {
      setRevokingEmail(null);
    }
  };

  const handleAddImages = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid = Array.from(fileList).filter((f) => {
      const lower = f.name.toLowerCase();
      return (
        ['image/png', 'image/jpeg', 'image/webp'].includes(f.type) ||
        ['.png', '.jpg', '.jpeg', '.webp'].some((ext) => lower.endsWith(ext))
      );
    });
    const maxAllowed = Math.max(0, 8 - keptImages.length - newImageFiles.length);
    if (valid.length === 0) {
      setFormError('請選擇 PNG、JPG 或 WEBP 格式的圖片');
      return;
    }
    if (maxAllowed === 0) {
      setFormError('圖片最多可上傳 8 張');
      return;
    }
    setFormError(null);
    setCompressingImages(true);
    try {
      const selected = valid.slice(0, maxAllowed);
      const compressedFiles = await Promise.all(
        selected.map((file) =>
          compressImageToCanvasFile(file, {
            maxWidth: 1200,
            quality: 0.75,
            maxBytes: 600_000,
          })
        )
      );
      setNewImageFiles((prev) => [...prev, ...compressedFiles]);
    } catch (err) {
      console.error(err);
      const msg = `圖片處理失敗：${formatCmsError(err)}`;
      setFormError(msg);
      setActionAlert(msg);
    } finally {
      setCompressingImages(false);
    }
  };

  const handleAddDocs = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const exts = ['.pdf', '.docx', '.xlsx', '.doc', '.xls'];
    const valid = Array.from(fileList).filter((f) =>
      exts.some((e) => f.name.toLowerCase().endsWith(e))
    );
    if (valid.length === 0) {
      setFormError('僅支援 PDF、DOCX、XLSX（含 DOC/XLS）檔案');
      return;
    }
    const oversized = valid.find((f) => f.size > 25 * 1024 * 1024);
    if (oversized) {
      setFormError(`檔案「${oversized.name}」超過 25MB 上限`);
      return;
    }
    const maxAllowed = Math.max(0, 6 - keptFiles.length - newDocFiles.length);
    if (maxAllowed === 0) {
      setFormError('檔案最多可上傳 6 份');
      return;
    }
    setFormError(null);
    setNewDocFiles((prev) => [...prev, ...valid.slice(0, maxAllowed)]);
  };

  const createDropZoneHandlers = (
    target: 'image' | 'doc' | 'video',
    onFiles: (files: FileList | null) => void
  ) => ({
    onDragEnter: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      setDragTarget(target);
    },
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      if (dragTarget !== target) setDragTarget(target);
    },
    onDragLeave: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
      setDragTarget((prev) => (prev === target ? null : prev));
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragTarget(null);
      onFiles(e.dataTransfer?.files || null);
    },
  });

  const handleSelectVideo = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    const lower = file.name.toLowerCase();
    const validExt = ['.mp4', '.webm', '.mov'].some((e) => lower.endsWith(e));
    if (!validExt && !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setFormError('僅支援 MP4、WEBM 或 MOV 影片格式');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setFormError(`影片「${file.name}」超過 25MB 上限（建議壓縮成短循環 MP4，或改用 YouTube 連結）`);
      return;
    }
    setFormError(null);
    if (assetVideoId) {
      setRemovedAssetIds((p) => (p.includes(assetVideoId) ? p : [...p, assetVideoId]));
    }
    setExistingVideoMeta(null);
    setVideoUrl('');
    setNewVideoFile(file);
  };

  const handleAddCloudLink = () => {
    const safeUrl = sanitizeHttpUrl(linkUrlInput);
    if (!safeUrl) {
      setFormError('請輸入有效的 http:// 或 https:// 連結網址');
      return;
    }
    if (links.length >= 5) {
      setFormError('最多可附加 5 組雲端連結');
      return;
    }
    const label = linkLabelInput.trim() || detectLinkPlatform(safeUrl);
    setLinks((prev) => [...prev, { label: label.slice(0, 80), url: safeUrl.slice(0, 600) }]);
    setLinkLabelInput('');
    setLinkUrlInput('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    setFormError(null);

    if (!title.trim()) {
      setFormError('請輸入作品標題');
      return;
    }
    if (!description.trim()) {
      setFormError('請輸入作品說明內容');
      return;
    }
    if (mediaType === 'youtube' && !ytPreviewId) {
      setFormError('請輸入有效的 YouTube 影片網址');
      return;
    }
    if (mediaType === 'video' && !newVideoFile && !assetVideoId && !sanitizeHttpUrl(videoUrl)) {
      setFormError('請上傳 MP4/WEBM 影片檔，或輸入有效的影片網址');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = '操作失敗：目前裝置處於離線狀態，請確認網路連線後再試';
      setFormError(msg);
      setActionAlert(msg);
      return;
    }

    setSaving(true);
    setSaveStepText('準備上傳資料...');
    setActionAlert(null);
    try {
      const activeUid = auth.currentUser?.uid || user.uid;
      const nextSortOrder = editingItem
        ? editingItem.sortOrder
        : cases.reduce((min, c) => Math.min(min, c.sortOrder), 1) - 1;

      const trimmedRow2 = row2.trim();
      const trimmedKeyLabel = keyLabel.trim();

      await savePortfolioCase(
        {
          id: editingItem?.id,
          title,
          row1: row1 || 'HALDOREN STUDIO',
          row2: trimmedRow2 || mediaType.toUpperCase(),
          row3: row3 || String(new Date().getFullYear()),
          keyLabel: trimmedKeyLabel || `// ${title.trim().toLowerCase().slice(0, 28)}`,
          description: description.trim().startsWith('—')
            ? description.trim()
            : `— ${description.trim()}`,
          mediaType,
          stationId,
          videoUrl,
          newVideoFile,
          youtubeUrl,
          keptImageAssetIds: keptImages.map((i) => i.id),
          newImageFiles,
          keptFileAssetIds: keptFiles.map((f) => f.id),
          newDocFiles,
          removedAssetIds,
          links,
          published,
          wasPublished: editingItem?.published,
          sortOrder: nextSortOrder,
          onProgress: (label) => setSaveStepText(label),
        },
        activeUid,
        Boolean(editingItem)
      );

      if (trimmedRow2) {
        setLocalRow2History(appendSavedFieldHistory(SAVED_ROW2_STORAGE_KEY, trimmedRow2));
      }
      if (trimmedKeyLabel) {
        setLocalKeyLabelHistory(
          appendSavedFieldHistory(SAVED_KEYLABEL_STORAGE_KEY, trimmedKeyLabel)
        );
      }

      resetForm();
      setTab('list');
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setFormError(msg);
      setActionAlert(msg);
    } finally {
      setSaving(false);
      setSaveStepText('');
    }
  };

  const liveCasesOnly = cases.filter((c) => !c.isStarterFallback);
  const filteredListCases =
    listStationFilter === 'ALL'
      ? liveCasesOnly
      : liveCasesOnly.filter((c) => (c.stationId || 'station_1') === listStationFilter);

  const handleDeleteCase = async (item: PortfolioCase) => {
    if (deletingCaseId) return;
    setDeletingCaseId(item.id);
    setListError(null);
    setActionAlert(null);
    try {
      await deletePortfolioCase(item);
      onCaseDeleted?.(item.id);
      setConfirmDeleteId(null);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setListError(msg);
      setActionAlert(msg);
    } finally {
      setDeletingCaseId(null);
    }
  };

  const handleMoveOrder = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= filteredListCases.length) return;
    const a = filteredListCases[index];
    const b = filteredListCases[targetIdx];
    try {
      await Promise.all([
        updateCaseSortOrder(a.id, b.sortOrder),
        updateCaseSortOrder(b.id, a.sortOrder),
      ]);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setListError(msg);
      setActionAlert(msg);
    }
  };

  const handleSeedStarters = async () => {
    if (!user || !isOwner) return;
    setSeeding(true);
    setListError(null);
    try {
      await seedStarterCasesIfNeeded(user.uid, true);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setListError(msg);
      setActionAlert(msg);
    } finally {
      setSeeding(false);
    }
  };

  const startEditStation = (st: ComputerStation) => {
    setIsCreatingStation(false);
    setEditingStationId(st.id);
    setStTitleZh(st.titleZh);
    setStTitleEn(st.titleEn);
    setStSubtitleZh(st.subtitleZh);
    setStSubtitleEn(st.subtitleEn);
    setStDefaultView(st.defaultView);
    setStVisible(st.visible);
    setStationError(null);
  };

  const startNewStation = () => {
    setEditingStationId(null);
    setIsCreatingStation(true);
    setStTitleZh('');
    setStTitleEn('');
    setStSubtitleZh('');
    setStSubtitleEn('');
    setStDefaultView('finder');
    setStVisible(true);
    setStationError(null);
  };

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;
    if (!stTitleZh.trim()) {
      setStationError('請輸入電腦展示區中文名稱');
      return;
    }
    setSavingStation(true);
    setStationError(null);
    setActionAlert(null);
    try {
      const existing = editingStationId
        ? stations.find((s) => s.id === editingStationId)
        : undefined;
      const isPersisted = Boolean(existing && existing.ownerId !== 'starter');
      const maxOrder = stations.reduce((m, s) => Math.max(m, s.sortOrder), 0);
      await saveStation(
        {
          id: existing?.id || '',
          titleZh: stTitleZh.trim(),
          titleEn: (stTitleEn.trim() || stTitleZh.trim()).toUpperCase(),
          subtitleZh: stSubtitleZh.trim(),
          subtitleEn: stSubtitleEn.trim(),
          defaultView: stDefaultView,
          visible: stVisible,
          sortOrder: existing ? existing.sortOrder : maxOrder + 1,
        },
        user.uid,
        isPersisted
      );
      setEditingStationId(null);
      setIsCreatingStation(false);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setStationError(msg);
      setActionAlert(msg);
    } finally {
      setSavingStation(false);
    }
  };

  const handleMoveStationOrder = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= stations.length || !user) return;
    try {
      // Ensure starter stations are persisted before swapping order
      const hasStarterOnly = stations.some((s) => s.ownerId === 'starter');
      if (hasStarterOnly) {
        await seedDefaultStationsIfNeeded(user.uid, false);
      }
      const a = stations[index];
      const b = stations[targetIdx];
      await Promise.all([
        updateStationSortOrder(a.id, b.sortOrder),
        updateStationSortOrder(b.id, a.sortOrder),
      ]);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setStationError(msg);
      setActionAlert(msg);
    }
  };

  const handleSeedStations = async () => {
    if (!user || !isOwner) return;
    setSeedingStations(true);
    setStationError(null);
    try {
      await seedDefaultStationsIfNeeded(user.uid, true);
    } catch (err) {
      console.error(err);
      const msg = `操作失敗：${formatCmsError(err)}`;
      setStationError(msg);
      setActionAlert(msg);
    } finally {
      setSeedingStations(false);
    }
  };

  const stationNameMap = useMemo(() => {
    const m = new Map<string, string>();
    stations.forEach((s, i) => {
      m.set(s.id, `${String(i + 1).padStart(2, '0')} ${s.titleZh}`);
    });
    return m;
  }, [stations]);

  return (
    <>
      {/* Discreet corner trigger — invisible clutter to visitors, instant access for owner */}
      <div className="fixed right-3 bottom-3 z-30 flex items-center gap-2">
        {isOwner ? (
          <button
            type="button"
            onClick={onOpenSelf}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#092242]/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-[#0f325c]"
          >
            <Sparkles className="h-3.5 w-3.5 text-sky-300" />
            <span>Studio 管理 ({liveCasesOnly.length})</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSelf}
            title="Studio Owner Access (Shift+S)"
            aria-label="Studio Owner Login"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/25 text-white/45 opacity-35 backdrop-blur-sm transition hover:opacity-100 hover:text-white focus:opacity-100"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {!open ? null : !isOwner ? (
        /* Owner / Authorized Editor Login Gate */
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Studio Owner Sign In"
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 bg-[#081d38] p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-400/15 text-sky-300">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">Haldoren Studio 後台</h3>
                  <p className="text-xs text-white/55">跨裝置作品集發佈與權限管控</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-white/75">
              This is a secret route. And you r NOT invited!
            </p>

            {authError && (
              <div className="mt-3 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-[#081d38] transition hover:bg-[#cfe5ff] disabled:opacity-50"
            >
              {signingIn ? '驗證身分中...' : '使用 Google 帳號登入管理'}
            </button>
          </div>
        </div>
      ) : (
        /* Owner Studio CMS Drawer */
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Studio CMS"
        >
          <aside
            className="flex h-full w-full max-w-2xl flex-col border-l border-white/15 bg-[#071931] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-white">
                  Haldoren Studio 作品發佈台
                </h2>
                <p className="text-xs text-sky-300/85">
                  已登入：{user?.email}
                  {isRootOwner ? '（最高擁有者）' : '（授權編輯者）'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setTab('compose');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#081d38] transition hover:bg-[#cfe5ff]"
                >
                  <Plus className="h-3.5 w-3.5" /> 新增作品
                </button>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
                  title="登出"
                >
                  <LogOut className="h-3.5 w-3.5" /> 登出
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                  aria-label="Close Studio"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-5 py-2.5">
              <button
                type="button"
                onClick={() => setTab('list')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === 'list' ? 'bg-sky-400/20 text-sky-200' : 'text-white/60 hover:text-white'
                }`}
              >
                所有作品 ({liveCasesOnly.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('compose')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === 'compose'
                    ? 'bg-sky-400/20 text-sky-200'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {editingItem ? '編輯作品' : '發佈新作品'}
              </button>
              <button
                type="button"
                onClick={() => setTab('stations')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === 'stations'
                    ? 'bg-sky-400/20 text-sky-200'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                電腦展示區 ({stations.length})
              </button>
              {isRootOwner && (
                <button
                  type="button"
                  onClick={() => setTab('access')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    tab === 'access'
                      ? 'bg-sky-400/20 text-sky-200'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  權限管理 ({editors.length + 1})
                </button>
              )}
            </div>

            {actionAlert && (
              <div
                role="alert"
                className="mx-5 mt-3 flex shrink-0 items-start justify-between gap-3 rounded-xl border border-red-400/45 bg-red-500/20 px-3.5 py-2.5 text-xs text-red-100 shadow-lg"
              >
                <span className="leading-relaxed font-medium">{actionAlert}</span>
                <button
                  type="button"
                  onClick={() => setActionAlert(null)}
                  className="shrink-0 rounded p-0.5 text-red-200 hover:bg-red-500/30 hover:text-white"
                  aria-label="關閉錯誤提示"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {tab === 'access' && isRootOwner ? (
                <div className="space-y-5">
                  <div className="rounded-xl border border-sky-300/20 bg-sky-400/10 p-4 text-xs leading-relaxed text-white/85">
                    <div className="flex items-center gap-2 font-bold text-sky-200">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Firebase 權限控管說明</span>
                    </div>
                    <p className="mt-1.5 text-white/75">
                      資料庫的「寫入／上傳／刪除」權限已經部署於 Firebase Firestore Security Rules。只有您（
                      <span className="font-mono text-sky-200">{OWNER_EMAIL}</span>
                      ）可以直接在此新增或移除其他協作帳號，無須手動進入 Firebase Console 修改規則，且任何未授權帳號都無法編輯此網頁或存取權限名單。
                    </p>
                  </div>

                  {/* Fixed Root Owner */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold tracking-wider text-white/60 uppercase">
                      最高擁有者（不可移除）
                    </h4>
                    <div className="flex items-center justify-between rounded-xl border border-sky-300/25 bg-white/5 px-4 py-3">
                      <div>
                        <div className="font-mono text-sm font-semibold text-white">
                          {OWNER_EMAIL}
                        </div>
                        <div className="text-[11px] text-sky-300">
                          Root Owner · 可上傳作品並管理授權名單
                        </div>
                      </div>
                      <span className="rounded bg-sky-400/20 px-2 py-0.5 text-[11px] font-bold text-sky-200">
                        擁有者
                      </span>
                    </div>
                  </div>

                  {/* Add Authorized Editor */}
                  <form
                    onSubmit={handleAddEditor}
                    className="space-y-3 rounded-xl border border-white/12 bg-white/5 p-4"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <UserPlus className="h-4 w-4 text-sky-300" />
                      <span>授權其他 Google 帳號上傳與編輯作品</span>
                    </div>
                    {editorError && (
                      <div className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                        {editorError}
                      </div>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="email"
                        required
                        value={newEditorEmail}
                        onChange={(e) => setNewEditorEmail(e.target.value)}
                        placeholder="輸入對方的 Google Gmail 地址..."
                        className="flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={addingEditor}
                        className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#081d38] transition hover:bg-[#cfe5ff] disabled:opacity-50"
                      >
                        {addingEditor ? '授權中...' : '加入授權'}
                      </button>
                    </div>
                  </form>

                  {/* Authorized Editors List */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold tracking-wider text-white/60 uppercase">
                      已授權編輯者 ({editors.length})
                    </h4>
                    {editors.length === 0 ? (
                      <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-center text-xs text-white/55">
                        目前僅有您本人擁有上傳與編輯權限。
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {editors.map((ed) => (
                          <div
                            key={ed.email}
                            className="flex items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-mono text-xs font-semibold text-white">
                                {ed.email}
                              </div>
                              <div className="text-[11px] text-white/50">
                                可登入上傳圖片、檔案與編輯作品（無法變更權限名單）
                              </div>
                            </div>
                            {confirmRevokeEmail === ed.email ? (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={revokingEmail === ed.email}
                                  onClick={() => void handleRemoveEditor(ed.email)}
                                  className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-60"
                                >
                                  {revokingEmail === ed.email ? '處理中...' : '確認撤銷'}
                                </button>
                                <button
                                  type="button"
                                  disabled={revokingEmail === ed.email}
                                  onClick={() => setConfirmRevokeEmail(null)}
                                  className="rounded-lg border border-white/20 px-2 py-1 text-xs text-white/75 hover:bg-white/10 disabled:opacity-50"
                                >
                                  取消
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeEmail(ed.email)}
                                className="shrink-0 rounded-lg border border-red-400/30 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                              >
                                撤銷權限
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : tab === 'stations' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300/20 bg-sky-400/10 p-4 text-xs text-white/85">
                    <div className="max-w-md leading-relaxed">
                      <div className="font-bold text-sky-200">
                        多台電腦展示區排序與預設畫面設定
                      </div>
                      <p className="mt-1 text-white/75">
                        訪客向下滾動時會依序切換這裡排列的每台筆電（1 → 2 → 3 → 4）。可隨時調整上下順序、中英文名稱及進入時預設顯示 Finder 縮圖或直接全畫面展示。
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={startNewStation}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#081d38] hover:bg-[#cfe5ff]"
                      >
                        <Plus className="h-3.5 w-3.5" /> 新增電腦展示區
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSeedStations()}
                        disabled={seedingStations}
                        className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10 disabled:opacity-50"
                      >
                        {seedingStations ? '還原中...' : '重置預設 4 台'}
                      </button>
                    </div>
                  </div>

                  {(editingStationId || isCreatingStation) && (
                    <form
                      onSubmit={handleSaveStation}
                      className="space-y-3 rounded-xl border border-sky-300/35 bg-white/8 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-white">
                          {isCreatingStation ? '新增電腦展示區' : '編輯電腦展示區'}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStationId(null);
                            setIsCreatingStation(false);
                          }}
                          className="text-xs text-white/60 hover:text-white"
                        >
                          取消
                        </button>
                      </div>

                      {stationError && (
                        <div className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                          {stationError}
                        </div>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-white/70">
                            中文展示名稱 *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={40}
                            value={stTitleZh}
                            onChange={(e) => setStTitleZh(e.target.value)}
                            placeholder="例如：網頁設計"
                            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-white/70">
                            英文名稱（Language EN）
                          </label>
                          <input
                            type="text"
                            maxLength={40}
                            value={stTitleEn}
                            onChange={(e) => setStTitleEn(e.target.value)}
                            placeholder="例如：WEB DESIGN"
                            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-white/70">
                            中文副標說明
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={stSubtitleZh}
                            onChange={(e) => setStSubtitleZh(e.target.value)}
                            placeholder="互動網頁・UI/UX 與數位體驗"
                            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-white/70">
                            英文副標說明
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={stSubtitleEn}
                            onChange={(e) => setStSubtitleEn(e.target.value)}
                            placeholder="Interactive web builds & UI/UX"
                            className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-white/70">
                            切換至此電腦時的預設顯示方式
                          </label>
                          <select
                            value={stDefaultView}
                            onChange={(e) => setStDefaultView(e.target.value as StationViewMode)}
                            className="mt-1 w-full rounded-lg border border-white/15 bg-[#091c36] px-3 py-2 text-xs text-white focus:border-sky-300 focus:outline-none"
                          >
                            <option value="finder">Finder 縮圖總覽（點擊作品後放大）</option>
                            <option value="featured">直接展示第一件作品（可點左上角回前頁）</option>
                          </select>
                        </div>
                        <div className="flex items-end pb-1.5">
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white/85">
                            <input
                              type="checkbox"
                              checked={stVisible}
                              onChange={(e) => setStVisible(e.target.checked)}
                              className="h-4 w-4 accent-sky-400"
                            />
                            <span>在前台顯示此電腦展示區</span>
                          </label>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={savingStation}
                          className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#081d38] hover:bg-[#cfe5ff] disabled:opacity-50"
                        >
                          {savingStation ? '儲存中...' : '儲存電腦設定'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2.5">
                    {stations.map((st, sIdx) => {
                      const count = liveCasesOnly.filter(
                        (c) => (c.stationId || 'station_1') === st.id
                      ).length;
                      return (
                        <div
                          key={st.id}
                          className="flex flex-col gap-3 rounded-xl border border-white/12 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                              <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-white">
                                MAC {String(sIdx + 1).padStart(2, '0')}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 ${
                                  st.visible
                                    ? 'bg-sky-400/20 text-sky-200'
                                    : 'bg-amber-400/20 text-amber-200'
                                }`}
                              >
                                {st.visible ? '已顯示' : '隱藏'}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-white/75">
                                {st.defaultView === 'finder' ? '預設 Finder 縮圖' : '預設直接播放'}
                              </span>
                              <span className="text-white/60">· {count} 件作品</span>
                            </div>
                            <h3 className="mt-1 text-base font-bold text-white">
                              {st.titleZh}{' '}
                              <span className="text-xs font-medium text-white/55">
                                / {st.titleEn}
                              </span>
                            </h3>
                            <p className="mt-0.5 truncate text-xs text-white/65">
                              {st.subtitleZh}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleMoveStationOrder(sIdx, -1)}
                              disabled={sIdx === 0}
                              className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:bg-white/10 disabled:opacity-30"
                              title="上移順序"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleMoveStationOrder(sIdx, 1)}
                              disabled={sIdx === stations.length - 1}
                              className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:bg-white/10 disabled:opacity-30"
                              title="下移順序"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            {st.visible && onPreviewStation && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onPreviewStation(st.id);
                                }}
                                className="rounded-lg border border-white/15 p-1.5 text-white/80 hover:bg-white/10"
                                title="前往此電腦預覽"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditStation(st)}
                              className="rounded-lg border border-white/15 p-1.5 text-sky-200 hover:bg-white/10"
                              title="編輯此電腦"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : tab === 'list' ? (
                <div className="space-y-3">
                  {listError && (
                    <div className="rounded-lg border border-red-400/35 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                      {listError}
                    </div>
                  )}
                  {/* Station Filter Bar */}
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    <button
                      type="button"
                      onClick={() => setListStationFilter('ALL')}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        listStationFilter === 'ALL'
                          ? 'bg-white text-[#081d38]'
                          : 'border border-white/15 bg-white/5 text-white/75 hover:text-white'
                      }`}
                    >
                      全部電腦 ({liveCasesOnly.length})
                    </button>
                    {stations.map((st, sIdx) => {
                      const cnt = liveCasesOnly.filter(
                        (c) => (c.stationId || 'station_1') === st.id
                      ).length;
                      const active = listStationFilter === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setListStationFilter(st.id)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            active
                              ? 'bg-white text-[#081d38]'
                              : 'border border-white/15 bg-white/5 text-white/75 hover:text-white'
                          }`}
                        >
                          {String(sIdx + 1).padStart(2, '0')} {st.titleZh} ({cnt})
                        </button>
                      );
                    })}
                  </div>

                  {liveCasesOnly.length === 0 && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-5 text-center">
                      <p className="text-sm text-white/80">
                        雲端尚無自訂作品（目前前台顯示 3 件預設展示作品）。
                      </p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            resetForm();
                            setTab('compose');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#081d38]"
                        >
                          <Plus className="h-3.5 w-3.5" /> 發佈第一件作品
                        </button>
                        <button
                          type="button"
                          onClick={handleSeedStarters}
                          disabled={seeding}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
                        >
                          {seeding ? '匯入中...' : '匯入預設 3 件示範作品以便編輯'}
                        </button>
                      </div>
                    </div>
                  )}

                  {filteredListCases.length === 0 && liveCasesOnly.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-white/5 p-5 text-center text-xs text-white/70">
                      此電腦展示區尚未加入作品，點擊上方「新增作品」即可指派至此電腦。
                    </div>
                  )}

                  {filteredListCases.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-white/12 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                          <span
                            className={`rounded px-1.5 py-0.5 ${
                              item.published
                                ? 'bg-sky-400/20 text-sky-200'
                                : 'bg-amber-400/20 text-amber-200'
                            }`}
                          >
                            {item.published ? '已公開' : '草稿'}
                          </span>
                          <span className="rounded bg-white/12 px-1.5 py-0.5 text-sky-100">
                            {stationNameMap.get(item.stationId || 'station_1') || '01 動態與視覺'}
                          </span>
                          <span className="text-white/55 uppercase">{item.mediaType}</span>
                          {item.imageAssetIds.length > 0 && (
                            <span className="text-white/60">· {item.imageAssetIds.length} 圖</span>
                          )}
                          {item.fileAssetIds.length > 0 && (
                            <span className="text-white/60">· {item.fileAssetIds.length} 檔</span>
                          )}
                          {item.links.length > 0 && (
                            <span className="text-white/60">· {item.links.length} 連結</span>
                          )}
                        </div>
                        <h3 className="mt-1 truncate text-base font-bold text-white">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-xs text-white/70">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:bg-white/10 disabled:opacity-30"
                          title="上移"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(idx, 1)}
                          disabled={idx === filteredListCases.length - 1}
                          className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:bg-white/10 disabled:opacity-30"
                          title="下移"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        {item.published && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPreviewCase(item.id);
                            }}
                            className="rounded-lg border border-white/15 p-1.5 text-white/80 hover:bg-white/10"
                            title="在筆電畫面預覽"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void startEdit(item)}
                          className="rounded-lg border border-white/15 p-1.5 text-sky-200 hover:bg-white/10"
                          title="編輯"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingCaseId === item.id}
                              onClick={() => void handleDeleteCase(item)}
                              className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-60"
                            >
                              {deletingCaseId === item.id ? '刪除中...' : '確認刪除'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingCaseId === item.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-white/20 px-2 py-1 text-xs text-white/75 hover:bg-white/10 disabled:opacity-50"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="rounded-lg border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                            title="刪除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Instagram / Blog-style Post Composer */
                <form
                  onSubmit={handleSubmit}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget(null);
                  }}
                  className="space-y-5"
                >
                  {formError && (
                    <div className="rounded-lg border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
                      {formError}
                    </div>
                  )}

                  {/* Station Assignment */}
                  <div>
                    <label className="block text-xs font-semibold text-white/70">
                      所屬電腦展示區 *
                    </label>
                    <select
                      value={stationId}
                      onChange={(e) => setStationId(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#091c36] px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                    >
                      {stations.map((st, sIdx) => (
                        <option key={st.id} value={st.id}>
                          MAC {String(sIdx + 1).padStart(2, '0')} · {st.titleZh}（{st.titleEn}）
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Primary Media Format */}
                  <div>
                    <label className="block text-xs font-semibold text-white/70">
                      主要展示型態
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {(
                        [
                          { id: 'image', label: '圖片集', icon: ImageIcon },
                          { id: 'youtube', label: 'YouTube', icon: Youtube },
                          { id: 'file', label: '檔案文件', icon: FileText },
                          { id: 'link', label: '雲端連結', icon: Link2 },
                          { id: 'video', label: '影片播放', icon: Film },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = mediaType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMediaType(opt.id)}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                              active
                                ? 'border-sky-300 bg-sky-400/20 text-white'
                                : 'border-white/15 bg-white/5 text-white/65 hover:text-white'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ticket Info */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-white/70">
                        作品標題（票卡主標題） *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="例如：SPRING MOTION REEL"
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/70">
                        客戶 / 單位（票卡第 1 行）
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={row1}
                        onChange={(e) => setRow1(e.target.value)}
                        placeholder="HALDOREN STUDIO"
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/70">
                        年份（第 3 行）
                      </label>
                      <input
                        type="text"
                        maxLength={24}
                        value={row3}
                        onChange={(e) => setRow3(e.target.value)}
                        placeholder="2026"
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-white/70">
                          分類（第 2 行）
                        </label>
                        {savedRow2Options.length > 0 && (
                          <span className="text-[11px] text-sky-300/75">
                            已記憶 {savedRow2Options.length} 組分類
                          </span>
                        )}
                      </div>
                      {savedRow2Options.length > 0 && (
                        <select
                          value={
                            isCustomRow2
                              ? '__CUSTOM__'
                              : savedRow2Options.find(
                                  (opt) => opt.toLowerCase() === row2.trim().toLowerCase()
                                ) || ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__CUSTOM__') {
                              setIsCustomRow2(true);
                              if (
                                savedRow2Options.some(
                                  (opt) => opt.toLowerCase() === row2.trim().toLowerCase()
                                )
                              ) {
                                setRow2('');
                              }
                              window.setTimeout(() => row2InputRef.current?.focus(), 20);
                            } else {
                              setIsCustomRow2(false);
                              setRow2(val);
                            }
                          }}
                          className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#091c36] px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                        >
                          <option value="">選擇已記憶分類...</option>
                          {savedRow2Options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          <option value="__CUSTOM__">+ 新增分類（直接輸入）</option>
                        </select>
                      )}
                      {(savedRow2Options.length === 0 || isCustomRow2) && (
                        <input
                          ref={row2InputRef}
                          type="text"
                          maxLength={48}
                          value={row2}
                          onChange={(e) => setRow2(e.target.value)}
                          placeholder="輸入新分類（例如：SHOWREEL），儲存後會自動記憶"
                          className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                        />
                      )}
                    </div>
                  </div>

                  {/* Caption / Blog Description */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-white/70">
                          左側索引標籤
                        </label>
                        {savedKeyLabelOptions.length > 0 && (
                          <span className="text-[11px] text-sky-300/75">
                            已記憶 {savedKeyLabelOptions.length} 組 // 索引
                          </span>
                        )}
                      </div>
                      {savedKeyLabelOptions.length > 0 && (
                        <select
                          value={
                            isCustomKeyLabel
                              ? '__CUSTOM__'
                              : savedKeyLabelOptions.find(
                                  (opt) => opt.toLowerCase() === keyLabel.trim().toLowerCase()
                                ) || ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__CUSTOM__') {
                              setIsCustomKeyLabel(true);
                              if (
                                savedKeyLabelOptions.some(
                                  (opt) => opt.toLowerCase() === keyLabel.trim().toLowerCase()
                                )
                              ) {
                                setKeyLabel('');
                              }
                              window.setTimeout(() => keyLabelInputRef.current?.focus(), 20);
                            } else {
                              setIsCustomKeyLabel(false);
                              setKeyLabel(val);
                            }
                          }}
                          className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#091c36] px-3 py-2 text-sm text-white focus:border-sky-300 focus:outline-none"
                        >
                          <option value="">選擇已記憶 // 索引標籤...</option>
                          {savedKeyLabelOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          <option value="__CUSTOM__">+ 新增 // 索引標籤（直接輸入）</option>
                        </select>
                      )}
                      {(savedKeyLabelOptions.length === 0 || isCustomKeyLabel) && (
                        <input
                          ref={keyLabelInputRef}
                          type="text"
                          maxLength={48}
                          value={keyLabel}
                          onChange={(e) => setKeyLabel(e.target.value)}
                          placeholder="// project name（儲存後會自動記憶）"
                          className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-white/70">
                        作品介紹 / 貼文內文 *
                      </label>
                      <textarea
                        required
                        rows={3}
                        maxLength={1200}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="描述這個作品的設計理念、製作過程或專案背景..."
                        className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* YouTube URL + Auto Thumbnail Preview */}
                  <div className="rounded-xl border border-white/12 bg-white/5 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Youtube className="h-4 w-4 text-red-400" />
                      <span>YouTube 影片連結（自動產生縮圖）</span>
                    </div>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... 或 https://youtu.be/..."
                      className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                    />
                    {ytPreviewThumb && (
                      <div className="mt-3 flex items-center gap-3 rounded-lg border border-white/10 bg-black/40 p-2">
                        <img
                          src={ytPreviewThumb}
                          alt="YouTube Thumbnail"
                          referrerPolicy="no-referrer"
                          className="h-16 w-28 rounded object-cover"
                        />
                        <div className="text-xs text-sky-300">
                          已自動擷取 YouTube ID：{ytPreviewId}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Image Upload (PNG / JPG) */}
                  <div
                    {...createDropZoneHandlers('image', handleAddImages)}
                    className={`rounded-xl border p-4 transition ${
                      dragTarget === 'image'
                        ? 'border-sky-300 bg-sky-400/15 ring-2 ring-sky-300/35'
                        : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <ImageIcon className="h-4 w-4 text-sky-300" />
                        <span>圖片上傳（自動壓縮 ≤1200px，最多 8 張）</span>
                      </div>
                      <button
                        type="button"
                        disabled={compressingImages}
                        onClick={() => imgInputRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
                      >
                        <Upload className="h-3.5 w-3.5" />{' '}
                        {compressingImages ? '壓縮處理中...' : '選擇圖片'}
                      </button>
                      <input
                        ref={imgInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => {
                          void handleAddImages(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={compressingImages}
                      onClick={() => imgInputRef.current?.click()}
                      className={`mt-3 flex w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-4 text-center transition disabled:opacity-60 ${
                        dragTarget === 'image'
                          ? 'border-sky-300 bg-sky-400/15 text-sky-100'
                          : 'border-white/20 bg-black/20 text-white/65 hover:border-sky-300/60 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Upload className="h-4 w-4 text-sky-300" />
                      <span className="mt-1.5 text-xs font-medium">
                        {compressingImages
                          ? '正在依 1200px 等比例壓縮圖片，請稍候...'
                          : dragTarget === 'image'
                            ? '放開滑鼠即可加入圖片'
                            : '將圖片拖曳到此處，或點擊選擇（PNG / JPG / WEBP，自動壓縮）'}
                      </span>
                      {newImageFiles.length > 0 && (
                        <span className="mt-1 text-[11px] text-sky-300/80">
                          本次新增 {newImageFiles.length} 張 · 壓縮後合計{' '}
                          {formatFileSize(newImageFiles.reduce((sum, f) => sum + f.size, 0))}
                        </span>
                      )}
                    </button>

                    {(keptImages.length > 0 || newImageFiles.length > 0) && (
                      <div className="mt-3 grid grid-cols-4 gap-2">
                        {keptImages.map((img) => (
                          <div
                            key={img.id}
                            className="group relative aspect-square overflow-hidden rounded-lg border border-white/15 bg-black"
                          >
                            {img.previewUrl && (
                              <img
                                src={img.previewUrl}
                                alt={img.meta?.name || 'image'}
                                className="h-full w-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setKeptImages((p) => p.filter((x) => x.id !== img.id));
                                setRemovedAssetIds((p) => [...p, img.id]);
                              }}
                              className="absolute top-1 right-1 rounded-full bg-black/80 p-1 text-white hover:bg-red-500"
                              aria-label="Remove image"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                        {newImageFiles.map((file, idx) => (
                          <div
                            key={idx}
                            className="group relative aspect-square overflow-hidden rounded-lg border border-sky-400/40 bg-black"
                          >
                            {newImagePreviews[idx] && (
                              <img
                                src={newImagePreviews[idx]}
                                alt={file.name}
                                className="h-full w-full object-cover"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setNewImageFiles((p) => p.filter((_, i) => i !== idx))
                              }
                              className="absolute top-1 right-1 rounded-full bg-black/80 p-1 text-white hover:bg-red-500"
                              aria-label="Remove image"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Document Upload (PDF / DOCX / XLSX) */}
                  <div
                    {...createDropZoneHandlers('doc', handleAddDocs)}
                    className={`rounded-xl border p-4 transition ${
                      dragTarget === 'doc'
                        ? 'border-sky-300 bg-sky-400/15 ring-2 ring-sky-300/35'
                        : 'border-white/12 bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <FileSpreadsheet className="h-4 w-4 text-sky-300" />
                        <span>檔案上傳（PDF / DOCX / XLSX，單檔 25MB 內）</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        <Upload className="h-3.5 w-3.5" /> 選擇檔案
                      </button>
                      <input
                        ref={docInputRef}
                        type="file"
                        multiple
                        accept=".pdf,.docx,.xlsx,.doc,.xls"
                        onChange={(e) => {
                          handleAddDocs(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className={`mt-3 flex w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-4 text-center transition ${
                        dragTarget === 'doc'
                          ? 'border-sky-300 bg-sky-400/15 text-sky-100'
                          : 'border-white/20 bg-black/20 text-white/65 hover:border-sky-300/60 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Upload className="h-4 w-4 text-sky-300" />
                      <span className="mt-1.5 text-xs font-medium">
                        {dragTarget === 'doc'
                          ? '放開滑鼠即可加入檔案'
                          : '將 PDF / DOCX / XLSX 拖曳到此處，或點擊選擇（最多 6 份）'}
                      </span>
                    </button>

                    {(keptFiles.length > 0 || newDocFiles.length > 0) && (
                      <div className="mt-3 space-y-2">
                        {keptFiles.map((f) => (
                          <div
                            key={f.id}
                            className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="rounded bg-sky-400/20 px-1.5 py-0.5 font-bold text-sky-200">
                                {getFileExtensionBadge(f.meta?.name || '')}
                              </span>
                              <span className="truncate">{f.meta?.name || f.id}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setKeptFiles((p) => p.filter((x) => x.id !== f.id));
                                setRemovedAssetIds((p) => [...p, f.id]);
                              }}
                              className="text-red-300 hover:text-red-200"
                            >
                              移除
                            </button>
                          </div>
                        ))}
                        {newDocFiles.map((file, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-lg border border-sky-400/30 bg-black/30 px-3 py-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="rounded bg-sky-400/20 px-1.5 py-0.5 font-bold text-sky-200">
                                {getFileExtensionBadge(file.name)}
                              </span>
                              <span className="truncate">{file.name}</span>
                              <span className="text-white/50">({formatFileSize(file.size)})</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setNewDocFiles((p) => p.filter((_, i) => i !== idx))
                              }
                              className="text-red-300 hover:text-red-200"
                            >
                              移除
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Cloud Links */}
                  <div className="rounded-xl border border-white/12 bg-white/5 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Link2 className="h-4 w-4 text-sky-300" />
                      <span>雲端連結 / 外部連結（Google Drive、Dropbox、Figma 等）</span>
                    </div>
                    <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        maxLength={80}
                        value={linkLabelInput}
                        onChange={(e) => setLinkLabelInput(e.target.value)}
                        placeholder="連結名稱（選填，自動辨識平台）"
                        className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none sm:w-44"
                      />
                      <input
                        type="url"
                        value={linkUrlInput}
                        onChange={(e) => setLinkUrlInput(e.target.value)}
                        placeholder="https://drive.google.com/..."
                        className="flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCloudLink}
                        className="rounded-lg border border-white/25 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        加入連結
                      </button>
                    </div>
                    {links.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {links.map((lnk, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-sky-200">{lnk.label}</span>
                              <span className="ml-2 truncate text-white/55">{lnk.url}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setLinks((p) => p.filter((_, idx) => idx !== i))}
                              className="shrink-0 text-red-300 hover:text-red-200"
                            >
                              移除
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Video Upload or Direct URL / Google Drive (when mediaType === 'video') */}
                  {mediaType === 'video' && (
                    <div
                      {...createDropZoneHandlers('video', handleSelectVideo)}
                      className={`space-y-3 rounded-xl border p-4 transition ${
                        dragTarget === 'video'
                          ? 'border-sky-300 bg-sky-400/15 ring-2 ring-sky-300/35'
                          : 'border-white/12 bg-white/5'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Film className="h-4 w-4 text-sky-300" />
                          <span>影片上傳（MP4 / WEBM，25MB 內可自動循環播放）</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/10"
                        >
                          <Upload className="h-3.5 w-3.5" /> 選擇影片檔
                        </button>
                        <input
                          ref={videoInputRef}
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                          onChange={(e) => {
                            handleSelectVideo(e.target.files);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className={`flex w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-3.5 text-center transition ${
                          dragTarget === 'video'
                            ? 'border-sky-300 bg-sky-400/15 text-sky-100'
                            : 'border-white/20 bg-black/20 text-white/65 hover:border-sky-300/60 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <Upload className="h-4 w-4 text-sky-300" />
                        <span className="mt-1.5 text-xs font-medium">
                          {dragTarget === 'video'
                            ? '放開滑鼠即可加入影片'
                            : '將 MP4 / WEBM / MOV 影片拖曳到此處，或點擊選擇'}
                        </span>
                      </button>

                      {(newVideoFile || assetVideoId) && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-sky-200">
                              {newVideoFile
                                ? `${newVideoFile.name} (${formatFileSize(newVideoFile.size)})`
                                : existingVideoMeta
                                  ? `${existingVideoMeta.name} (${formatFileSize(existingVideoMeta.size)})`
                                  : `已上傳雲端影片 (${assetVideoId})`}
                            </div>
                            <div className="mt-0.5 text-[11px] text-white/70">
                              將像示範作品一樣無邊框自動靜音循環播放於筆電螢幕中。
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (assetVideoId) {
                                setRemovedAssetIds((p) =>
                                  p.includes(assetVideoId) ? p : [...p, assetVideoId]
                                );
                              }
                              setNewVideoFile(null);
                              setExistingVideoMeta(null);
                              setVideoUrl('');
                            }}
                            className="shrink-0 text-red-300 hover:text-red-200"
                          >
                            移除
                          </button>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-white/70">
                          或貼上 MP4 檔案直連網址 / Google Drive 影片連結
                        </label>
                        <input
                          type="url"
                          value={assetVideoId ? '' : videoUrl}
                          onChange={(e) => {
                            if (assetVideoId) {
                              setRemovedAssetIds((p) =>
                                p.includes(assetVideoId) ? p : [...p, assetVideoId]
                              );
                            }
                            setNewVideoFile(null);
                            setExistingVideoMeta(null);
                            setVideoUrl(e.target.value);
                          }}
                          placeholder="https://.../video.mp4 或 https://drive.google.com/file/d/.../view"
                          className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-sky-300 focus:outline-none"
                        />
                      </div>

                      {driveVideoPreviewId && (
                        <div
                          className={`rounded-lg border px-3 py-2.5 text-[11px] leading-relaxed ${
                            driveStreamStatus === 'streamable'
                              ? 'border-sky-300/35 bg-sky-500/10 text-sky-100'
                              : 'border-amber-300/30 bg-amber-500/10 text-amber-100'
                          }`}
                        >
                          {driveStreamStatus === 'checking'
                            ? `正在驗證 Google Drive 影片串流權限（ID：${driveVideoPreviewId}）...`
                            : driveStreamStatus === 'streamable'
                              ? `✓ 已偵測並連線至 Google Drive 公開影片（ID：${driveVideoPreviewId}）：將像示範作品一樣無邊框自動靜音循環播放，並完整等比適配在筆電螢幕內。`
                              : `偵測到 Google Drive 影片（ID：${driveVideoPreviewId}），但目前無法直接串流（可能尚未開啟「知道連結的任何人均可檢視」權限）。請在 Google Drive 將此檔案共用權限設為「知道連結的任何人均可檢視」，即可立即自動循環播放且不裁切畫面；否則前台會暫時顯示 Drive 內嵌播放器。`}
                        </div>
                      )}
                    </div>
                  )}

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-400/35 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200"
                    >
                      {formError}
                    </div>
                  )}

                  {/* Publish toggle & Submit */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white/85">
                      <input
                        type="checkbox"
                        checked={published}
                        onChange={(e) => setPublished(e.target.checked)}
                        className="h-4 w-4 accent-sky-400"
                      />
                      <span>公開發佈至作品集網站（取消勾選則存為草稿）</span>
                    </label>

                    <div className="flex items-center gap-2">
                      {editingItem && (
                        <button
                          type="button"
                          onClick={() => {
                            resetForm();
                            setTab('list');
                          }}
                          className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                        >
                          取消編輯
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={saving || compressingImages}
                        className="rounded-lg bg-white px-5 py-2 text-xs font-bold text-[#081d38] transition hover:bg-[#cfe5ff] disabled:opacity-50"
                      >
                        {compressingImages
                          ? '圖片壓縮中...'
                          : saving
                            ? saveStepText || '上傳與儲存中...'
                            : editingItem
                              ? '儲存更新'
                              : '發佈作品'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
