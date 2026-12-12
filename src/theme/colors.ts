export const Radius = { md: 14, lg: 18, xl: 24 };

/** Soft elevation shared by cards and buttons. */
export const shadow = (color = '#000', opacity = 0.28, radius = 12, elevation = 6) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});

export const Colors = {
  bg: '#1E1B4B',
  card: '#12122E',
  glass: 'rgba(255,255,255,0.13)',
  glassBorder: 'rgba(255,255,255,0.20)',
  glassBorderFocus: '#818CF8',
  // Opaque elevated surface: required for Android `elevation` shadows, which
  // render a dark smear behind translucent backgrounds.
  surface: '#2A2660',
  surfaceBorder: 'rgba(255,255,255,0.10)',
  surfaceFeatured: '#3730A3',
  text: '#FFFFFF',
  textMuted: 'rgba(255,255,255,0.72)',
  textSubtle: 'rgba(255,255,255,0.42)',
  // Sampled from the app launcher icon so the home screen matches it.
  brand: '#CD2A28',
  primary: '#7C3AED',
  secondary: '#06B6D4',
  accent: '#E94560',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',

  tools: {
    view: { color: '#06B6D4', bg: 'rgba(6,182,212,0.14)', icon: '\u{1F441}\u{FE0F}' },
    unlock: { color: '#10B981', bg: 'rgba(16,185,129,0.14)', icon: '\u{1F513}' },
    merge: { color: '#7C3AED', bg: 'rgba(124,58,237,0.14)', icon: '\u{1F517}' },
    split: { color: '#F59E0B', bg: 'rgba(245,158,11,0.14)', icon: '\u2702\uFE0F' },
    protect: { color: '#E94560', bg: 'rgba(233,69,96,0.14)', icon: '\u{1F512}' },
    images: { color: '#06B6D4', bg: 'rgba(6,182,212,0.14)', icon: '\u{1F5BC}\uFE0F' },
    organize: { color: '#F59E0B', bg: 'rgba(245,158,11,0.14)', icon: '\u{1F4D1}' },
    optimize: { color: '#10B981', bg: 'rgba(16,185,129,0.14)', icon: '\u{1F5DC}\uFE0F' },
  },
};
