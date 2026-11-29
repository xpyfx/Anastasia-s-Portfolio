export type Lang = 'zh' | 'en';

export const UI_COPY: Record<
  Lang,
  {
    navStudio: string;
    navPortfolio: string;
    navLanguage: string;
    navDiscuss: string;
    scrollHint: string;
    prevCaseHtml: string;
    nextCaseHtml: string;
    viewFullPost: string;
    openAttachments: string;
    playYouTube: string;
    playYouTubeBtn: string;
    previewOrDownload: string;
    downloadFile: string;
    loadingMedia: string;
    attachmentsTitle: string;
    linksTitle: string;
    previewLabel: string;
    collapseLabel: string;
    downloadLabel: string;
    imageUnit: string;
    fileUnit: string;
    linkUnit: string;
    fullscreenOpen: string;
    fullscreenExit: string;
    closeLabel: string;
    finderBack: string;
    finderForward: string;
    finderAllTag: string;
    finderEmptyTitle: string;
    finderEmptySub: string;
    finderItemsCount: (n: number) => string;
    finderComputersHeading: string;
    finderTagsHeading: string;
    finderWorksWord: string;
    stationPrefix: string;
  }
> = {
  zh: {
    navStudio: 'HOME',
    navPortfolio: 'WORKS',
    navLanguage: 'En',
    navDiscuss: 'CONTACT',
    scrollHint: 'SCROLL',
    prevCaseHtml: '‹',
    nextCaseHtml: '›',
    viewFullPost: '',
    openAttachments: '',
    playYouTube: 'PLAY',
    playYouTubeBtn: 'PLAY',
    previewOrDownload: '',
    downloadFile: '',
    loadingMedia: '...',
    attachmentsTitle: 'FILES',
    linksTitle: 'LINKS',
    previewLabel: '',
    collapseLabel: '',
    downloadLabel: '',
    imageUnit: '',
    fileUnit: '',
    linkUnit: '',
    fullscreenOpen: 'FULLSCREEN',
    fullscreenExit: 'EXIT',
    closeLabel: '',
    finderBack: '',
    finderForward: '',
    finderAllTag: 'ALL',
    finderEmptyTitle: 'EMPTY',
    finderEmptySub: '',
    finderItemsCount: (n: number) => `${n}`,
    finderComputersHeading: 'STATIONS',
    finderTagsHeading: '// TAGS',
    finderWorksWord: 'WORKS',
    stationPrefix: '0',
  },
  en: {
    navStudio: 'HOME',
    navPortfolio: 'WORKS',
    navLanguage: '中',
    navDiscuss: 'CONTACT',
    scrollHint: 'SCROLL',
    prevCaseHtml: '‹',
    nextCaseHtml: '›',
    viewFullPost: '',
    openAttachments: '',
    playYouTube: 'PLAY',
    playYouTubeBtn: 'PLAY',
    previewOrDownload: '',
    downloadFile: '',
    loadingMedia: '...',
    attachmentsTitle: 'FILES',
    linksTitle: 'LINKS',
    previewLabel: '',
    collapseLabel: '',
    downloadLabel: '',
    imageUnit: '',
    fileUnit: '',
    linkUnit: '',
    fullscreenOpen: 'FULLSCREEN',
    fullscreenExit: 'EXIT',
    closeLabel: '',
    finderBack: '',
    finderForward: '',
    finderAllTag: 'ALL',
    finderEmptyTitle: 'EMPTY',
    finderEmptySub: '',
    finderItemsCount: (n: number) => `${n}`,
    finderComputersHeading: 'STATIONS',
    finderTagsHeading: '// TAGS',
    finderWorksWord: 'WORKS',
    stationPrefix: '0',
  },
};

export const STARTER_CASE_ZH: Record<
  string,
  { title: string; row1: string; row2: string; keyLabel: string; description: string }
> = {
  'vell-lookbook': {
    title: 'VELL LOOKBOOK',
    row1: 'STUDIO VELL',
    row2: '電商動態展示',
    keyLabel: '// vell lookbook',
    description: '— 隨頁面滾動逐步推進造型、讓購物車流暢跟隨的伸展台型錄體驗。',
  },
  'vasari-shelf': {
    title: 'VASARI SHELF',
    row1: 'VASARI ARCHIVE',
    row2: '影像典藏作品集',
    keyLabel: '// vasari shelf',
    description: '— 以錄影帶書架呈現導演影像庫，抽出任一捲帶子即可播放。',
  },
  'mina-portrait': {
    title: 'MINA PORTRAIT',
    row1: 'MINA 3D',
    row2: '個人互動網站',
    keyLabel: '// mina portrait',
    description: '— 3D 創作者首頁，立體肖像即時追隨游標並變化表情。',
  },
};