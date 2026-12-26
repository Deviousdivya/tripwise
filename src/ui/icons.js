import {
  ArrowUpDown,
  Bike,
  Bus,
  CalendarDays,
  Car,
  CarTaxiFront,
  Check,
  Maximize2,
  ChevronDown,
  CircleQuestionMark,
  Clock,
  ExternalLink,
  Footprints,
  IndianRupee,
  Info,
  Leaf,
  LocateFixed,
  MapPin,
  Minus,
  Moon,
  Motorbike,
  Navigation,
  Plane,
  Plus,
  Route,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrainFront,
  TrainFrontTunnel,
  TramFront,
  Users,
  X,
  Zap,
} from 'lucide';

const ICONS = {
  swap: ArrowUpDown,
  cycle: Bike,
  bus: Bus,
  calendar: CalendarDays,
  car: Car,
  cab: CarTaxiFront,
  check: Check,
  expand: Maximize2,
  chevron: ChevronDown,
  help: CircleQuestionMark,
  clock: Clock,
  external: ExternalLink,
  walk: Footprints,
  rupee: IndianRupee,
  info: Info,
  leaf: Leaf,
  locate: LocateFixed,
  pin: MapPin,
  minus: Minus,
  moon: Moon,
  bike: Motorbike,
  navigate: Navigation,
  flight: Plane,
  plus: Plus,
  route: Route,
  search: Search,
  share: Share2,
  shield: ShieldCheck,
  filters: SlidersHorizontal,
  sparkles: Sparkles,
  star: Star,
  train: TrainFront,
  metro: TramFront,
  rrts: TrainFrontTunnel,
  users: Users,
  close: X,
  zap: Zap,
};

/** Inline SVG markup for a Lucide icon (stroke follows currentColor). */
export function icon(name, { size = 20, cls = '' } = {}) {
  const node = ICONS[name] ?? ICONS.help;
  const inner = node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ');
      return `<${tag} ${a}></${tag}>`;
    })
    .join('');
  return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
}

/** Map a transport mode id to its icon name. */
export const MODE_ICON = {
  cab: 'cab',
  bus: 'bus',
  govbus: 'bus',
  train: 'train',
  metro: 'metro',
  rrts: 'rrts',
  flight: 'flight',
};
