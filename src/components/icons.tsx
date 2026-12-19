interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
});

export const Play = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M4 3.2 12.4 8 4 12.8z" fill="currentColor" stroke="none" /></svg>
);

export const Stop = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><rect x="4" y="4" width="8" height="8" rx="1" fill="currentColor" stroke="none" /></svg>
);

export const Plus = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M8 3.4v9.2M3.4 8h9.2" /></svg>
);

export const Trash = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M3 5h10M6.4 5V3.6h3.2V5M4.4 5l.6 7.4h6l.6-7.4" /></svg>
);

export const Check = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M3.2 8.4 6.2 11.4 12.8 4.8" /></svg>
);

export const Cross = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M4 4l8 8M12 4l-8 8" /></svg>
);

export const Chevron = ({ size = 12, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M4 6.2 8 10.2 12 6.2" /></svg>
);

export const Copy = ({ size = 13, className }: IconProps) => (
  <svg {...base(size)} className={className}><rect x="5.4" y="5.4" width="7.2" height="7.2" rx="1" /><path d="M10.6 5.4V4.2a1 1 0 0 0-1-1H4.2a1 1 0 0 0-1 1v5.4a1 1 0 0 0 1 1h1.2" /></svg>
);

export const Download = ({ size = 13, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M8 2.8v7.6M4.8 7.2 8 10.4l3.2-3.2M3 13h10" /></svg>
);

export const Search = ({ size = 13, className }: IconProps) => (
  <svg {...base(size)} className={className}><circle cx="7" cy="7" r="4.1" /><path d="m10.2 10.2 2.9 2.9" /></svg>
);

export const Gauge = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M2.6 11.4a6 6 0 1 1 10.8 0" /><path d="M8 11.4 10.6 7" /></svg>
);

export const Shield = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M8 2.2 13 4v4.2c0 2.6-2 4.6-5 5.6-3-1-5-3-5-5.6V4z" /></svg>
);

export const Branch = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><circle cx="4.6" cy="4.4" r="1.7" /><circle cx="4.6" cy="11.6" r="1.7" /><circle cx="11.4" cy="6.6" r="1.7" /><path d="M4.6 6.1v3.8M11.4 8.3c0 2-1.6 3.3-5 3.3" /></svg>
);

export const Layers = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M8 2.2 14 5.4 8 8.6 2 5.4z" /><path d="M2 8.6 8 11.8l6-3.2M2 11.6 8 14.8l6-3.2" /></svg>
);

export const Clock = ({ size = 13, className }: IconProps) => (
  <svg {...base(size)} className={className}><circle cx="8" cy="8" r="5.6" /><path d="M8 4.8V8l2.2 1.6" /></svg>
);

export const Alert = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><path d="M8 2.8 14 13H2z" /><path d="M8 6.4v3M8 11.2v.2" /></svg>
);

export const Info = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><circle cx="8" cy="8" r="5.8" /><path d="M8 7.2v4M8 4.9v.2" /></svg>
);

export const Key = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><circle cx="5.6" cy="10.4" r="2.6" /><path d="m7.6 8.4 5.6-5.6M10.8 5.2l1.6 1.6M12.4 3.6l1.4 1.4" /></svg>
);

export const Terminal = ({ size = 14, className }: IconProps) => (
  <svg {...base(size)} className={className}><rect x="2.2" y="3" width="11.6" height="10" rx="1.2" /><path d="m5 7 1.8 1.8L5 10.6M8.6 10.8h3" /></svg>
);

export const Mark = ({ size = 26, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path d="M6 9.5 16 4l10 5.5v13L16 28 6 22.5z" fill="none" stroke="#4a3f2f" strokeWidth="1.4" />
    <path d="M6 9.5 16 15l10-5.5M16 15v13" stroke="#4a3f2f" strokeWidth="1.4" fill="none" />
    <path d="M16 9.6 21.4 12.4 16 15.2 10.6 12.4z" fill="#ff5c28" opacity="0.92" />
    <circle cx="16" cy="15" r="1.5" fill="#f3ecdd" />
  </svg>
);
