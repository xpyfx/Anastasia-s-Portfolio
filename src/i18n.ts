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
    navStudio: '我的工作室',
    navPortfolio: '作品集',
    navLanguage: 'Language · 中文',
    navDiscuss: '專案洽談',
    scrollHint: '向下滾動探索作品',
    prevCaseHtml: '上一個 <br>作品',
    nextCaseHtml: '下一個 <br>作品',
    viewFullPost: '檢視完整內容',
    openAttachments: '開啟附件 / 連結',
    playYouTube: '播放 YOUTUBE',
    playYouTubeBtn: '播放 YouTube 影片',
    previewOrDownload: '預覽 / 下載',
    downloadFile: '下載檔案',
    loadingMedia: '正在載入檔案與圖片資源...',
    attachmentsTitle: '附件檔案',
    linksTitle: '雲端與外部連結',
    previewLabel: '預覽',
    collapseLabel: '收合',
    downloadLabel: '下載',
    imageUnit: '圖',
    fileUnit: '檔',
    linkUnit: '連結',
    fullscreenOpen: '全螢幕檢視',
    fullscreenExit: '退出全螢幕',
    closeLabel: '關閉',
    finderBack: '回前頁',
    finderForward: '前進',
    finderAllTag: '全部作品',
    finderEmptyTitle: '此分類尚無公開作品',
    finderEmptySub: '可點選左側其他電腦展示區或 // 分類標籤',
    finderItemsCount: (n: number) => `${n} 件作品`,
    finderComputersHeading: '電腦展示區',
    finderTagsHeading: '// 分類篩選',
    finderWorksWord: 'WORKS',
    stationPrefix: 'MAC',
  },
  en: {
    navStudio: 'my studio',
    navPortfolio: 'portfolio',
    navLanguage: 'Language · EN',
    navDiscuss: 'discuss a project',
    scrollHint: 'scroll into the work',
    prevCaseHtml: 'previous <br>case',
    nextCaseHtml: 'next <br>case',
    viewFullPost: 'View Full Post',
    openAttachments: 'Attachments & Links',
    playYouTube: 'PLAY YOUTUBE',
    playYouTubeBtn: 'Play YouTube Video',
    previewOrDownload: 'Preview / Download',
    downloadFile: 'Download',
    loadingMedia: 'Loading images and attachments...',
    attachmentsTitle: 'Attachments',
    linksTitle: 'Cloud & External Links',
    previewLabel: 'Preview',
    collapseLabel: 'Collapse',
    downloadLabel: 'Download',
    imageUnit: 'img',
    fileUnit: 'file',
    linkUnit: 'link',
    fullscreenOpen: 'Fullscreen view',
    fullscreenExit: 'Exit fullscreen',
    closeLabel: 'Close',
    finderBack: 'Back',
    finderForward: 'Forward',
    finderAllTag: 'All Works',
    finderEmptyTitle: 'No published works yet',
    finderEmptySub: 'Choose another computer or // tag from the sidebar',
    finderItemsCount: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`,
    finderComputersHeading: 'Computers',
    finderTagsHeading: '// Categories',
    finderWorksWord: 'WORKS',
    stationPrefix: 'MAC',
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
    description: '— 一款隨頁面滾動逐步推進造型、並讓購物車流暢跟隨的伸展台型錄體驗。',
  },
  'vasari-shelf': {
    title: 'VASARI SHELF',
    row1: 'VASARI ARCHIVE',
    row2: '影像典藏作品集',
    keyLabel: '// vasari shelf',
    description: '— 以錄影帶書架呈現導演的影像檔案庫：抽出任一捲帶子即可播放其故事。',
  },
  'mina-portrait': {
    title: 'MINA PORTRAIT',
    row1: 'MINA 3D',
    row2: '個人互動網站',
    keyLabel: '// mina portrait',
    description: '— 3D 創作者首頁，畫面中的立體肖像會即時追隨你的游標並做出表情變化。',
  },
};
