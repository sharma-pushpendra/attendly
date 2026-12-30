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

// Curated warm campus palette: Coral, Lime, Lavender, Charcoal-Amber, Mint, Rose
const PALETTE: Omit<SubjectVisual, 'Icon'>[] = [
  {
    bgClass: 'bg-[#F46149]/14 dark:bg-[#F46149]/20',
    textClass: 'text-[#D94B34] dark:text-[#FF8A75]',
    barHex: '#F46149',
  },
  {
    bgClass: 'bg-[#DCD2FF]/75 dark:bg-[#DCD2FF]/18',
    textClass: 'text-[#4C358C] dark:text-[#DCD2FF]',
    barHex: '#7C65D6',
  },
  {
    bgClass: 'bg-[#C5ED72]/55 dark:bg-[#C5ED72]/18',
    textClass: 'text-[#314A0A] dark:text-[#C5ED72]',
    barHex: '#65A30D',
  },
  {
    bgClass: 'bg-amber-100 dark:bg-amber-500/18',
    textClass: 'text-amber-800 dark:text-amber-300',
    barHex: '#D97706',
  },
  {
    bgClass: 'bg-sky-100 dark:bg-sky-500/18',
    textClass: 'text-sky-800 dark:text-sky-300',
    barHex: '#0284C7',
  },
  {
    bgClass: 'bg-emerald-100 dark:bg-emerald-500/18',
    textClass: 'text-emerald-800 dark:text-emerald-300',
    barHex: '#059669',
  },
];

function hashName(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getSubjectVisual(
  subject: Pick<Subject, 'name' | 'type' | 'id'>
): SubjectVisual {
  const name = subject.name.toLowerCase();
  let Icon: LucideIcon = BookOpen;

  if (subject.type === 'Lab' || /\b(lab|practical|workshop)\b/.test(name)) {
    Icon = FlaskConical;
  } else if (/(math|calc|algebra|stat|prob|discrete)/.test(name)) {
    Icon = Calculator;
  } else if (
    /(code|prog|dsa|data struct|algo|dbms|os|web|java|python|c\+\+|ppsc|software|computer)/.test(
      name
    )
  ) {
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
