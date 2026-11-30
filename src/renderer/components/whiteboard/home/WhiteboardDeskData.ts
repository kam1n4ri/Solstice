export interface DeskSheet {
  id: string;
  title: string;
  relativeTime: string;
  illustration: 'architecture' | 'wireframe' | 'retro' | 'napkin-math' | 'freeform';
  tapeStyle: 'amber-left' | 'mint-top' | 'pink-right' | 'blue-top';
  tiltClass: string;
  filePath?: string | null;
  templateId?: string;
}

export interface WhiteboardTemplateMeta {
  id: string;
  title: string;
  description: string;
  illustration: DeskSheet['illustration'];
  tag: string;
}

export const WHITEBOARD_TEMPLATE_CATALOG: WhiteboardTemplateMeta[] = [
  {
    id: 'flowchart',
    title: 'System Flowchart',
    description: 'Clean nodes and connectors for architecture and process maps.',
    illustration: 'architecture',
    tag: 'Diagram',
  },
  {
    id: 'mindmap',
    title: 'Mindmap Canvas',
    description: 'Branch out ideas radially from a central topic or goal.',
    illustration: 'napkin-math',
    tag: 'Brainstorm',
  },
  {
    id: 'wireframe',
    title: 'UI Wireframe',
    description: 'Low-fidelity frames and screens for quick layout sketches.',
    illustration: 'wireframe',
    tag: 'Layout',
  },
  {
    id: 'retro',
    title: 'Sprint Retro',
    description: 'Structured sticky-note columns for team reflection.',
    illustration: 'retro',
    tag: 'Team',
  },
];

export const DEFAULT_DESK_SHEETS: DeskSheet[] = [];

const TAPE_CYCLE: DeskSheet['tapeStyle'][] = ['amber-left', 'mint-top', 'pink-right', 'blue-top'];
const TILT_CYCLE = ['-rotate-[1deg]', 'rotate-[0.75deg]', '-rotate-[0.5deg]', 'rotate-[1deg]'];

export function inferIllustration(title: string): DeskSheet['illustration'] {
  const lower = title.toLowerCase();
  if (lower.includes('arch') || lower.includes('flow') || lower.includes('sync') || lower.includes('sys')) {
    return 'architecture';
  }
  if (lower.includes('wire') || lower.includes('ui') || lower.includes('ux') || lower.includes('app') || lower.includes('screen')) {
    return 'wireframe';
  }
  if (lower.includes('retro') || lower.includes('sprint') || lower.includes('team') || lower.includes('note')) {
    return 'retro';
  }
  if (lower.includes('math') || lower.includes('calc') || lower.includes('curve') || lower.includes('mind') || lower.includes('napkin')) {
    return 'napkin-math';
  }
  return 'freeform';
}

export function buildDeskSheets(
  recents: Array<{ id: string; title: string; filePath?: string | null; relativeTime: string }>
): DeskSheet[] {
  return recents.map((item, idx) => ({
    id: item.id,
    title: item.title,
    relativeTime: item.relativeTime,
    illustration: inferIllustration(item.title),
    tapeStyle: TAPE_CYCLE[idx % TAPE_CYCLE.length],
    tiltClass: TILT_CYCLE[idx % TILT_CYCLE.length],
    filePath: item.filePath,
  }));
}
