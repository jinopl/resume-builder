import type { SVGProps } from 'react';

/**
 * The "R" mark. Drawn as strokes (not text) so it looks identical everywhere.
 * The same shape is inlined as the favicon in index.html.
 */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="var(--brand)" />
      <path
        d="M11.5 23.5V8.5h5.25a4.25 4.25 0 0 1 0 8.5H11.5M16.5 17l5 6.5"
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

/** 20×20 line icons, 1.75px stroke, inherit the text colour. */
function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconDownload = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 3v10M5.5 8.5 10 13l4.5-4.5M4 16.5h12" />
  </Icon>
);

export const IconExpand = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5h4.5V8M8 16.5H3.5V12M16.5 3.5 11.5 8.5M3.5 16.5l5-5" />
  </Icon>
);

export const IconCollapse = (p: IconProps) => (
  <Icon {...p}>
    <path d="M16.5 8H12V3.5M3.5 12H8v4.5M12 8l4.5-4.5M8 12l-4.5 4.5" />
  </Icon>
);

export const IconChevronDown = (p: IconProps) => (
  <Icon width="14" height="14" {...p}>
    <path d="m5 7.5 5 5 5-5" />
  </Icon>
);

export const IconFile = (p: IconProps) => (
  <Icon {...p}>
    <path d="M11.5 2.5H5.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5V7z" />
    <path d="M11.5 2.5V7H16" />
  </Icon>
);

export const IconNew = (p: IconProps) => (
  <Icon {...p}>
    <path d="M11.5 2.5H5.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5V7z" />
    <path d="M11.5 2.5V7H16M10 10v5M7.5 12.5h5" />
  </Icon>
);

export const IconSparkle = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 2.5 11.6 8.4 17.5 10l-5.9 1.6L10 17.5l-1.6-5.9L2.5 10l5.9-1.6z" />
  </Icon>
);

export const IconOpen = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.5 15.5v-10A1.5 1.5 0 0 1 4 4h3.5l2 2H15a1.5 1.5 0 0 1 1.5 1.5V9" />
    <path d="M2.5 15.5 4.6 10a1.5 1.5 0 0 1 1.4-1h11a1 1 0 0 1 .9 1.4l-2 5.1H2.5z" />
  </Icon>
);

export const IconSave = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 3.5h9.5L16.5 6.5V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15V5A1.5 1.5 0 0 1 5 3.5" />
    <path d="M6.5 3.5v4h6v-4M6.5 16.5v-5h7v5" />
  </Icon>
);

export const IconSun = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="3.5" />
    <path d="M10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1" />
  </Icon>
);

export const IconMoon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M16.5 11.8A6.8 6.8 0 0 1 8.2 3.5a6.8 6.8 0 1 0 8.3 8.3z" />
  </Icon>
);

/** Half-filled circle: "follow the device". */
export const IconAuto = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10" cy="10" r="7" />
    <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconLock = (p: IconProps) => (
  <Icon width="14" height="14" {...p}>
    <rect x="4.5" y="9" width="11" height="8" rx="1.75" />
    <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
  </Icon>
);

export const IconChevronRight = (p: IconProps) => (
  <Icon width="14" height="14" {...p}>
    <path d="m7.5 5 5 5-5 5" />
  </Icon>
);

export const IconArrowUp = (p: IconProps) => (
  <Icon width="16" height="16" {...p}>
    <path d="M10 16V4M5.5 8.5 10 4l4.5 4.5" />
  </Icon>
);

export const IconArrowDown = (p: IconProps) => (
  <Icon width="16" height="16" {...p}>
    <path d="M10 4v12M5.5 11.5 10 16l4.5-4.5" />
  </Icon>
);

export const IconClose = (p: IconProps) => (
  <Icon width="16" height="16" {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Icon>
);

/** Cloud: Google Drive actions. */
export const IconCloud = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 15.5a3.5 3.5 0 0 1-.4-6.98A4.75 4.75 0 0 1 14.8 7.6 3.95 3.95 0 0 1 14.5 15.5z" />
  </Icon>
);

export const IconCloudUp = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 15.5H6a3.5 3.5 0 0 1-.4-6.98A4.75 4.75 0 0 1 14.8 7.6a3.95 3.95 0 0 1-.8 7.9h-.5" />
    <path d="M10 17.5v-7M7.5 12.5 10 10l2.5 2.5" />
  </Icon>
);

export const IconCloudDown = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 15.5H6a3.5 3.5 0 0 1-.4-6.98A4.75 4.75 0 0 1 14.8 7.6a3.95 3.95 0 0 1-.8 7.9h-.5" />
    <path d="M10 10v7.5M7.5 15 10 17.5l2.5-2.5" />
  </Icon>
);

export const IconUnlink = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8.5 11.5 6.8 13.2a2.5 2.5 0 0 1-3.5-3.5L5 8M11.5 8.5l1.7-1.7a2.5 2.5 0 0 1 3.5 3.5L15 12M3 3l14 14" />
  </Icon>
);

export const IconCloudCheck = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 15.5a3.5 3.5 0 0 1-.4-6.98A4.75 4.75 0 0 1 14.8 7.6 3.95 3.95 0 0 1 14.5 15.5z" />
    <path d="m7.75 11.5 1.6 1.6 3-3.2" />
  </Icon>
);
