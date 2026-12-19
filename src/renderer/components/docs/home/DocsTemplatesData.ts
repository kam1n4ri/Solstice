import {
  BookOpen,
  CalendarDays,
  FileText,
  ListChecks,
  Mail,
  Target,
  LucideIcon,
} from 'lucide-react';

export type DocTemplateCategory = 'all' | 'general' | 'notes' | 'planning' | 'writing';

export const DOC_TEMPLATE_CATEGORIES: Array<{ id: DocTemplateCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'notes', label: 'Notes' },
  { id: 'planning', label: 'Planning' },
  { id: 'writing', label: 'Writing' },
];

export interface DocTemplate {
  id: string;
  title: string;
  label: string;
  category: Exclude<DocTemplateCategory, 'all'>;
  shortHint: string;
  description: string;
  icon: LucideIcon;
  content: string;
}

export const FEATURED_HOME_TEMPLATE_IDS = [
  'blank',
  'meeting-notes',
  'project-brief',
  'weekly-plan',
];

export const DOC_TEMPLATES: DocTemplate[] = [
  {
    id: 'blank',
    title: 'Untitled document',
    label: 'Blank document',
    category: 'general',
    shortHint: 'Clean page with zero distractions',
    description: 'Start fresh with an open, uncluttered page ready for writing.',
    icon: FileText,
    content: '<p></p>',
  },
  {
    id: 'meeting-notes',
    title: 'Meeting Notes',
    label: 'Meeting notes',
    category: 'notes',
    shortHint: 'Agenda, attendees & action items',
    description: 'Capture key decisions, attendees, and checkable next steps.',
    icon: ListChecks,
    content:
      '<h1>Meeting Notes</h1><p><strong>Date:</strong> </p><p><strong>Attendees:</strong> </p><h2>Agenda</h2><ul><li><p>Topic 1</p></li><li><p>Topic 2</p></li></ul><h2>Action Items</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Follow up on next steps</p></li></ul>',
  },
  {
    id: 'project-brief',
    title: 'Project Brief',
    label: 'Project brief',
    category: 'planning',
    shortHint: 'Goals, scope & key milestones',
    description: 'Align on objectives, deliverables, and timeline in one clear page.',
    icon: Target,
    content:
      '<h1>Project Brief</h1><p>Summarize the goal and scope in two short sentences.</p><h2>Goals</h2><ul><li><p>Primary objective</p></li><li><p>Success criteria</p></li></ul><h2>Timeline</h2><p>Outline upcoming milestones and owners here.</p>',
  },
  {
    id: 'weekly-plan',
    title: 'Weekly Plan',
    label: 'Weekly plan',
    category: 'planning',
    shortHint: 'Top priorities & daily focus',
    description: 'Organize your week around three main priorities and a checklist.',
    icon: CalendarDays,
    content:
      '<h1>Weekly Plan</h1><p><strong>Week of:</strong> </p><h2>Top Priorities</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>Priority 1</p></li><li data-type="taskItem" data-checked="false"><p>Priority 2</p></li><li data-type="taskItem" data-checked="false"><p>Priority 3</p></li></ul><h2>Notes &amp; Reflections</h2><p>Capture quick thoughts or blockers as the week unfolds.</p>',
  },
  {
    id: 'study-notes',
    title: 'Study Notes',
    label: 'Study notes',
    category: 'notes',
    shortHint: 'Key concepts, summary & questions',
    description: 'Structured reading or lecture notes with space for takeaways.',
    icon: BookOpen,
    content:
      '<h1>Study Notes</h1><p><strong>Topic:</strong> </p><h2>Key Concepts</h2><ul><li><p>Concept 1 — short explanation</p></li><li><p>Concept 2 — short explanation</p></li></ul><h2>Summary</h2><p>Write the main takeaway in your own words.</p><h2>Questions to Review</h2><ul><li><p>Open question</p></li></ul>',
  },
  {
    id: 'formal-letter',
    title: 'Letter',
    label: 'Formal letter',
    category: 'writing',
    shortHint: 'Clean header, body & sign-off',
    description: 'A polished letter layout for applications, inquiries, or notices.',
    icon: Mail,
    content:
      '<p>Your Name<br>Your Address<br>Date</p><p>Recipient Name<br>Company or Organization</p><p>Dear [Recipient],</p><p>Write the opening purpose of your letter clearly and concisely here.</p><p>Add supporting details in a second short paragraph.</p><p>Sincerely,<br>Your Name</p>',
  },
];
