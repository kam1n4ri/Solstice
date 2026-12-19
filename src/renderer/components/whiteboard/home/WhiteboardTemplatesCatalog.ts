import {
  GitBranch,
  Kanban,
  LayoutGrid,
  Milestone,
  Network,
  PenTool,
  StickyNote,
  LucideIcon,
} from 'lucide-react';

export type WhiteboardTemplateCategory =
  | 'all'
  | 'general'
  | 'diagrams'
  | 'planning'
  | 'design';

export const WHITEBOARD_TEMPLATE_CATEGORIES: Array<{
  id: WhiteboardTemplateCategory;
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'diagrams', label: 'Diagrams' },
  { id: 'planning', label: 'Planning' },
  { id: 'design', label: 'Design' },
];

export interface WhiteboardTemplateItem {
  id: string;
  title: string;
  label: string;
  category: Exclude<WhiteboardTemplateCategory, 'all'>;
  shortHint: string;
  description: string;
  icon: LucideIcon;
  templateId?: string;
}

export const FEATURED_WHITEBOARD_TEMPLATE_IDS = [
  'blank',
  'flowchart',
  'mindmap',
  'kanban',
];

export const WHITEBOARD_TEMPLATES: WhiteboardTemplateItem[] = [
  {
    id: 'blank',
    title: 'Untitled whiteboard',
    label: 'Blank canvas',
    category: 'general',
    shortHint: 'Open space with zero clutter',
    description: 'Start fresh on a clean, infinite canvas ready for freeform sketches.',
    icon: PenTool,
  },
  {
    id: 'flowchart',
    title: 'System Flowchart',
    label: 'System flowchart',
    category: 'diagrams',
    shortHint: 'Steps, decisions & arrows',
    description: 'Map out workflows, logic branches, and system architecture clearly.',
    icon: GitBranch,
    templateId: 'flowchart',
  },
  {
    id: 'mindmap',
    title: 'Mindmap Canvas',
    label: 'Mindmap',
    category: 'diagrams',
    shortHint: 'Central topic & radial ideas',
    description: 'Brainstorm outwards from a core idea into connected branches.',
    icon: Network,
    templateId: 'mindmap',
  },
  {
    id: 'kanban',
    title: 'Kanban Board',
    label: 'Kanban board',
    category: 'planning',
    shortHint: 'To Do, In Progress & Done',
    description: 'Track tasks and project cards across three clear status columns.',
    icon: Kanban,
    templateId: 'kanban',
  },
  {
    id: 'wireframe',
    title: 'UI Wireframe',
    label: 'UI wireframe',
    category: 'design',
    shortHint: 'App screens & layout blocks',
    description: 'Sketch low-fidelity screens, buttons, and flows before building.',
    icon: LayoutGrid,
    templateId: 'wireframe',
  },
  {
    id: 'retro',
    title: 'Sprint Retro',
    label: 'Sprint retro',
    category: 'planning',
    shortHint: 'Sticky-note reflection columns',
    description: 'Organize what went well, what to improve, and next actions.',
    icon: StickyNote,
    templateId: 'retro',
  },
  {
    id: 'timeline',
    title: 'Project Roadmap',
    label: 'Project roadmap',
    category: 'planning',
    shortHint: 'Phases & milestone markers',
    description: 'Lay out major project phases along a clean horizontal timeline.',
    icon: Milestone,
    templateId: 'timeline',
  },
];
