import {
  Atom,
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  FlaskConical,
  Globe,
  Layers,
  PenTool,
  type LucideIcon,
} from 'lucide-react';
import type { Subject } from '../types/attendly';

export interface SubjectVisual {
  Icon: LucideIcon;
  bgClass: string;
  textClass: string;
  barHex: string;
}

const PALETTE: Omit<SubjectVisual, 'Icon'>[] = [
  {
    bgClass: 'bg-violet-500/15 dark:bg-violet-400/18',
    textClass: 'text-violet-600 dark:text-violet-300',
    barHex: '#8B5CF6',
  },
  {
    bgClass: 'bg-cyan-500/15 dark:bg-cyan-400/18',
    textClass: 'text-cyan-600 dark:text-cyan-300',
    barHex: '#06B6D4',
  },
  {
    bgClass: 'bg-indigo-500/15 dark:bg-indigo-400/18',
    textClass: 'text-indigo-600 dark:text-indigo-300',
    barHex: '#6366F1',
  },
  {
    bgClass: 'bg-sky-500/15 dark:bg-sky-400/18',
    textClass: 'text-sky-600 dark:text-sky-300',
    barHex: '#0EA5E9',
  },
  {
    bgClass: 'bg-fuchsia-500/15 dark:bg-fuchsia-400/18',
    textClass: 'text-fuchsia-600 dark:text-fuchsia-300',
    barHex: '#C026D3',
  },
  {
    bgClass: 'bg-teal-500/15 dark:bg-teal-400/18',
    textClass: 'text-teal-600 dark:text-teal-300',
    barHex: '#14B8A6',
  },
];

function hashName(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getSubjectVisual(subject: Pick<Subject, 'name' | 'type' | 'id'>): SubjectVisual {
  const name = subject.name.toLowerCase();
  let Icon: LucideIcon = BookOpen;

  if (subject.type === 'Lab' || /\b(lab|practical|workshop)\b/.test(name)) {
    Icon = FlaskConical;
  } else if (/(math|calc|algebra|stat|prob|discrete)/.test(name)) {
    Icon = Calculator;
  } else if (/(code|prog|dsa|data struct|algo|dbms|os|web|java|python|c\+\+|ppsc|software|computer)/.test(name)) {
    Icon = Code2;
  } else if (/(phys|chem|elec|bio|science|quantum)/.test(name)) {
    Icon = Atom;
  } else if (/(micro|arch|digital|hardware|network|iot|ai|ml|system)/.test(name)) {
    Icon = Cpu;
  } else if (/(eng|comm|evs|env|hist|econ|law|human|mgmt)/.test(name)) {
    Icon = Globe;
  } else if (subject.type === 'Tutorial') {
    Icon = PenTool;
  } else if (subject.type === 'Other') {
    Icon = Layers;
  }

  const slot = PALETTE[hashName(subject.id || subject.name) % PALETTE.length];
  return { Icon, ...slot };
}
