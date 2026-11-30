// Simple line icons drawn for this admin panel.
type P = { className?: string; size?: number };
const svg = (d: React.ReactNode) =>
  function Icon({ className, size = 20 }: P) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        {d}
      </svg>
    );
  };

export const IconDashboard = svg(<><path d="M4 13a8 8 0 1 1 16 0" /><path d="M12 13l4-4" /><circle cx="12" cy="13" r="1.4" /><path d="M4 17h16" /></>);
export const IconPosts = svg(<><path d="M5 20l1-5L16 5l4 4-10 10-5 1z" /><path d="M14 7l3 3" /></>);
export const IconMedia = svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-8 8" /></>);
export const IconPages = svg(<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M5 7v16h12" /></>);
export const IconComments = svg(<><path d="M4 5h16v11H9l-5 4z" /></>);
export const IconAppearance = svg(<><path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7.5" r="1" /></>);
export const IconUsers = svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18 14a6 6 0 0 1 3.5 6" /></>);
export const IconTools = svg(<><path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z" /><path d="M14.5 6.5L17 4l3 3-2.5 2.5" /></>);
export const IconSettings = svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>);
export const IconProduct = svg(<><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>);
export const IconSeo = svg(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /><path d="M8 12l2 2 4-4" /></>);
export const IconHome = svg(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>);
export const IconPlus = svg(<><path d="M12 5v14M5 12h14" /></>);
export const IconCollapse = svg(<><circle cx="12" cy="12" r="9" /><path d="M14 8l-4 4 4 4" /></>);
export const IconMenu = svg(<><path d="M4 6h16M4 12h16M4 18h16" /></>);
export const IconUp = svg(<><path d="M6 15l6-6 6 6" /></>);
export const IconDown = svg(<><path d="M6 9l6 6 6-6" /></>);
export const IconTrash = svg(<><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13" /><path d="M9 7V4h6v3" /></>);
export const IconUndo = svg(<><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>);
export const IconRedo = svg(<><path d="M15 14l5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h3" /></>);
export const IconSidebar = svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M15 4v16" /></>);
export const IconParagraph = svg(<><path d="M13 4v16M17 4v16M19 4H9.5a4.5 4.5 0 0 0 0 9H13" /></>);
export const IconHeading = svg(<><path d="M6 4v16M18 4v16M6 12h12" /></>);
export const IconList = svg(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>);
export const IconQuote = svg(<><path d="M7 8h4v5c0 2-1 3.5-3 4" /><path d="M14 8h4v5c0 2-1 3.5-3 4" /></>);
export const IconImage = IconMedia;
export const IconGallery = svg(<><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></>);
export const IconColumns = svg(<><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M12 4v16" /></>);
export const IconButton = svg(<><rect x="3" y="8" width="18" height="8" rx="4" /><path d="M8 12h8" /></>);
export const IconCode = svg(<><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></>);
export const IconSeparator = svg(<><path d="M3 12h18" /><path d="M8 6h8M8 18h8" /></>);
export const IconTable = svg(<><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M3 10h18M3 15h18M9 4v16" /></>);
export const IconVideo = svg(<><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></>);
export const IconMarkdown = svg(<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 15V9l2.5 3L11 9v6M15 9v6M13 13l2 2 2-2" /></>);
export const IconToc = svg(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h1M4 12h1M4 18h1" /></>);
export const IconExternal = svg(<><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v6H4V6h6" /></>);
export const IconClose = svg(<><path d="M6 6l12 12M18 6L6 18" /></>);
export const IconCrop = svg(<><path d="M6 2v16h16" /><path d="M2 6h16v16" /></>);
export const IconRotate = svg(<><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>);
