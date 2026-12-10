import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Box,
  Building2,
  Calendar,
  Car,
  ChartColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Droplet,
  EllipsisVertical,
  ExternalLink,
  Eye,
  EyeOff,
  Factory,
  FileText,
  FlaskConical,
  History,
  ImagePlus,
  Hospital,
  House,
  Info,
  Landmark,
  Layers,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  Mail,
  Map,
  MapPin,
  Minus,
  Maximize,
  Menu,
  Motorbike,
  MousePointer2,
  Package,
  Paperclip,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Route,
  Save,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
  CircleAlert,
  Truck,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from 'lucide-react';

/**
 * Iconos de la app (lucide-react). Se referencian por nombre para mantener
 * la API `<Icon name="..." />` en todas las pantallas.
 *
 * Para añadir uno: impórtalo de 'lucide-react' y agrégalo al mapa.
 * Catálogo: https://lucide.dev/icons
 */
export const icons = {
  home: House,
  box: Package,
  warehouse: Warehouse,
  receive: PackagePlus,
  orders: ClipboardList,
  cart: ShoppingCart,
  truck: Truck,
  car: Car,
  motorcycle: Motorbike,
  users: Users,
  chart: ChartColumn,
  settings: Settings,
  search: Search,
  chevron: ChevronRight,
  'chevron-left': ChevronLeft,
  arrow: ArrowRight,
  back: ArrowLeft,
  bell: Bell,
  calendar: Calendar,
  plus: Plus,
  close: X,
  check: Check,
  pin: MapPin,
  minus: Minus,
  spark: Sparkles,
  route: Route,
  history: History,
  swap: ArrowLeftRight,
  alert: TriangleAlert,
  download: Download,
  edit: Pencil,
  trash: Trash2,
  save: Save,
  file: FileText,
  refresh: RefreshCw,
  menu: Menu,
  more: EllipsisVertical,
  cube: Box,
  map: Map,
  layers: Layers,
  grid: LayoutGrid,
  expand: Maximize,
  cursor: MousePointer2,
  eye: Eye,
  'eye-off': EyeOff,
  external: ExternalLink,
  shield: ShieldCheck,
  building: Building2,
  hospital: Hospital,
  factory: Factory,
  landmark: Landmark,
  flask: FlaskConical,
  droplet: Droplet,
  mail: Mail,
  info: Info,
  scan: ScanLine,
  loader: LoaderCircle,
  logout: LogOut,
  upload: Upload,
  clip: Paperclip,
  image: ImagePlus,
  stop: CircleAlert,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

/**
 * Icono estándar. El tamaño y grosor de trazo los controla `.icon` en
 * global.css (y las reglas de cada contexto), no props.
 * `name` acepta string para nombres que vienen de datos; si no existe se
 * muestra `box`.
 */
export function Icon({
  name,
  className = '',
}: {
  name: IconName | (string & {});
  className?: string;
}) {
  const Cmp = (icons as Record<string, LucideIcon>)[name] ?? icons.box;
  return <Cmp className={`icon ${className}`.trim()} aria-hidden />;
}

/** Spinner de carga (gira con `.spinner` en global.css). */
export function Spinner({ className = '' }: { className?: string }) {
  return <LoaderCircle className={`icon spinner ${className}`.trim()} aria-hidden />;
}

/** Isotipo AIBox (marca de la app). */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <img
      className={`brand-logo ${className}`.trim()}
      src="/brand/aibox-mark.png"
      srcSet="/brand/aibox-mark.png 1x, /brand/aibox-mark@2x.png 2x"
      alt=""
      width={32}
      height={32}
      decoding="async"
      aria-hidden
    />
  );
}
