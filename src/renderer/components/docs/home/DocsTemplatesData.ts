import { FileText, ListChecks, FileCode2, LucideIcon } from 'lucide-react';

export interface DocTemplate {
  id: string;
  title: string;
  label: string;
  category: string;
  description: string;
  badge: string;
  icon: LucideIcon;
  badgeColorClass: string;
  content: string;
}

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: 'blank',
    title: 'Untitled document',
    label: 'Blank document',
    category: 'General',
    description: 'Start fresh with a clean, blank page',
    badge: 'Blank',
    icon: FileText,
    badgeColorClass: 'bg-blue-50/70 text-blue-600/80 border-blue-200/60',
    content: '<p></p>',
  },
  {
    id: 'meeting-notes',
    title: 'Meeting Notes',
    label: 'Meeting notes',
    category: 'Notes',
    description: 'Agenda, attendees, and action items',
    badge: 'Notes',
    icon: ListChecks,
    badgeColorClass: 'bg-blue-50/70 text-blue-600/80 border-blue-200/60',
    content:
      '<h1>Meeting Notes</h1><p><strong>Date:</strong> </p><p><strong>Attendees:</strong> </p><h2>Agenda</h2><ul><li><p>Topic 1</p></li><li><p>Topic 2</p></li></ul><h2>Action Items</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Follow up on next steps</p></li></ul>',
  },
  {
    id: 'project-brief',
    title: 'Project Brief',
    label: 'Project brief',
    category: 'Planning',
    description: 'Goals, timeline, and key milestones',
    badge: 'Brief',
    icon: FileCode2,
    badgeColorClass: 'bg-blue-50/70 text-blue-600/80 border-blue-200/60',
    content:
      '<h1>Project Brief</h1><p>Summarize the goal and scope in two short sentences.</p><h2>Goals</h2><ul><li><p>Primary objective</p></li><li><p>Success criteria</p></li></ul><h2>Timeline</h2><p>Outline upcoming milestones and owners here.</p>',
  },
];
