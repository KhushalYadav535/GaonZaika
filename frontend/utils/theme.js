// =====================================================================
// Gaon Zaika — Dual-Mode Design System
// Food Delivery: Warm Saffron-Orange (Swiggy / Zomato editorial feel)
// Gaon Mart:     Fresh Emerald-Mint (Blinkit / Instamart quick-commerce)
// Single source of truth for colors, gradients, typography & shadows.
// =====================================================================

export const theme = {
  colors: {
    // Surfaces
    background: '#FFFFFF',       // App background (pure clean white)
    backgroundAlt: '#F4F5F7',    // Subtle cool-gray section canvas
    surface: '#FFFFFF',          // Cards
    surfaceVariant: '#F1F3F6',   // Inputs / search / chips background

    // Brand — Food Delivery (Swiggy/Zomato warm saffron-orange)
    primary: '#FC8019',
    primaryDark: '#E26D07',
    primaryLight: '#FFF4EB',
    primaryTint: '#FFEAD9',
    secondary: '#FF5200',
    secondaryLight: '#FFF1E8',
    accent: '#1BA672',
    dark: '#0F172A',

    // Brand — Gaon Mart (Quick-Commerce fresh emerald)
    martPrimary: '#0C831F',
    martPrimaryDark: '#096718',
    martPrimaryLight: '#ECFBF4',
    martPrimaryTint: '#D1F5E0',
    martAccent: '#16A34A',
    martSurface: '#F5FBF6',
    martBg: '#F4F6F4',
    martBorder: '#E3ECE5',

    // Brand — Vendor Partner (Light Kitchen-Ready Clarity)
    partnerPrimary: '#FC8019',
    partnerPrimaryDark: '#DC6505',
    partnerPrimaryLight: '#FFF4EB',
    partnerCanvas: '#F6F7F9',
    partnerBorder: '#E8EBEF',
    partnerReady: '#0C831F',
    partnerReadyLight: '#ECFBF4',
    partnerPending: '#D97706',
    partnerPendingLight: '#FFFBEB',
    partnerDanger: '#DC2626',
    partnerDangerLight: '#FEF2F2',
    partnerInfo: '#2563EB',
    partnerInfoLight: '#EFF6FF',

    // Brand — Delivery Rider (Sunlight-Legible Outdoor Light Theme)
    riderPrimary: '#0C831F',
    riderPrimaryDark: '#096718',
    riderPrimaryLight: '#ECFBF4',
    riderAccent: '#FC8019',
    riderAccentLight: '#FFF4EB',
    riderInfo: '#2563EB',
    riderInfoLight: '#EFF6FF',
    riderCanvas: '#F6F7F9',
    riderBorder: '#E6EAEF',

    // Shared soft light canvas & card border
    canvas: '#F6F7F9',
    cardBorder: '#ECEEF2',
    warningLight: '#FFFBEB',
    errorLight: '#FEF2F2',
    info: '#2563EB',
    infoLight: '#EFF6FF',

    // Rating & Quality
    rating: '#1B803F',
    ratingLight: '#E7F5EC',
    ratingStar: '#0F8A3C',

    // Text hierarchy
    text: '#0F172A',
    textSecondary: '#5B6270',
    textTertiary: '#8E96A4',
    textInverse: '#FFFFFF',

    // Lines & states
    border: '#E8EBEF',
    divider: '#F1F3F6',
    error: '#E43B4F',
    success: '#0C831F',
    warning: '#F59E0B',
    veg: '#0F8A3C',
    nonVeg: '#E43B4F',

    // Misc
    shadow: '#0F172A',
    overlay: 'rgba(15, 23, 42, 0.6)',
    star: '#FFB300',
    gold: '#D97706',
    goldLight: '#FFF8E6',
  },

  // Soft pastel tints for quick-commerce category squircles
  martPastels: [
    '#ECFDF3',
    '#FFF7E6',
    '#EEF4FF',
    '#FDF2F8',
    '#F3EFFE',
    '#ECFEFF',
    '#FEF2F2',
    '#F4FCE3',
  ],

  // Gradients (use with expo-linear-gradient)
  gradients: {
    primary: ['#FC8019', '#FF9F43'],
    swiggyOrange: ['#FF5200', '#FC8019'],
    sunset: ['#FF5200', '#FF7E5F'],
    foodHeader: ['#FFF1E3', '#FFF9F3', '#FFFFFF'],
    martHeader: ['#E2F7EB', '#F3FCF7', '#FFFFFF'],
    martHero: ['#0C831F', '#149E3B', '#1DB954'],
    martCart: ['#0A721B', '#0C831F'],
    darkHero: ['#0F172A', '#1E293B'],
    cardOverlay: ['transparent', 'rgba(15,23,42,0.78)'],
    cardTopOverlay: ['rgba(15,23,42,0.45)', 'transparent'],
    discountBanner: ['rgba(15,23,42,0)', 'rgba(15,23,42,0.88)'],
    gold: ['#D97706', '#F59E0B'],
    onePass: ['#171A29', '#282C3F'],
    partnerHeader: ['#FFF2E5', '#FFF9F4', '#F6F7F9'],
    riderHeader: ['#E6F7ED', '#F3FCF7', '#F6F7F9'],
    riderOnline: ['#0C831F', '#16A34A'],
    riderBlue: ['#2563EB', '#3B82F6'],
    lightCard: ['#FFFFFF', '#FAFBFC'],
    savingsPill: ['#ECFBF4', '#DCFCE7'],
  },

  typography: {
    fontFamily: 'System',
    h1: { fontSize: 28, fontWeight: '900', letterSpacing: -0.6 },
    h2: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
    h3: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
    title: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
    body: { fontSize: 14, fontWeight: '500' },
    caption: { fontSize: 12, fontWeight: '600' },
    tiny: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.2 },
  },

  spacing: {
    xs: 4,
    s: 8,
    m: 16,
    l: 24,
    xl: 32,
    xxl: 40,
  },

  borderRadius: {
    xs: 6,
    s: 10,
    m: 14,
    l: 18,
    xl: 22,
    round: 9999,
  },

  // Reusable elevation presets
  shadow: {
    sm: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 2,
    },
    md: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 4,
    },
    lg: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.14,
      shadowRadius: 20,
      elevation: 9,
    },
  },
};

export default theme;
