import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  GraduationCap,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  Star,
  Trash2,
  Users,
  X,
  createElement,
} from 'lucide';

const ICONS = {
  alert: AlertCircle,
  analytics: BarChart3,
  bell: Bell,
  book: BookOpen,
  check: CheckCircle2,
  chevronRight: ChevronRight,
  eye: Eye,
  graduationCap: GraduationCap,
  dashboard: LayoutDashboard,
  menu: Menu,
  message: MessageSquare,
  pencil: Pencil,
  plus: Plus,
  reset: RotateCcw,
  search: Search,
  send: Send,
  settings: Settings,
  star: Star,
  trash: Trash2,
  users: Users,
  x: X,
};

export function iconHtml(name, { size = 16, className = '' } = {}) {
  const def = ICONS[name];
  if (!def) return '';
  const el = createElement(def);
  el.setAttribute('width', String(size));
  el.setAttribute('height', String(size));
  el.setAttribute('aria-hidden', 'true');
  if (className) el.setAttribute('class', className);
  return el.outerHTML;
}
