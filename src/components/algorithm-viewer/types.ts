export interface SlideContent {
  id: string;
  title: string;
  shortTitle: string;
  category: string;
  bullets?: string[];
  images?: ImageBlock[];
  charts?: ChartBlock[];
  equations?: EquationBlock[];
  codeBlocks?: CodeBlock[];
  diagrams?: DiagramBlock[];
  annotations?: Annotation[];
  description?: string;
  notes?: string;
}

export interface DeckMeta {
  title?: string;
  subtitle?: string;
  footer?: string;
  author?: string;
  subject?: string;
  company?: string;
}

export interface EquationBlock {
  id: string;
  latex: string;
  label?: string;
  derivationSteps?: string[];
}

export interface CodeBlock {
  id: string;
  language: string;
  code: string;
  highlightLines?: number[];
  annotations?: { line: number; text: string }[];
}

export interface ImageBlock {
  id: string;
  src: string;
  alt?: string;
  caption?: string;
}

export interface ChartBlock {
  id: string;
  type: 'bar' | 'line';
  title?: string;
  labels: string[];
  series: ChartSeries[];
  options?: ChartOptions;
}

export interface ChartSeries {
  name?: string;
  values: number[];
  color?: string; // hex without '#'
}

export interface ChartOptions {
  stacked?: boolean;
  showLegend?: boolean;
  yMin?: number;
  yMax?: number;
}

export interface DiagramBlock {
  id: string;
  type: 'flowchart' | 'grid' | 'spectral';
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
}

export interface DiagramNode {
  id: string;
  label: string;
  description: string;
  x: number;
  y: number;
  type?: 'process' | 'decision' | 'data' | 'start' | 'end';
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface Annotation {
  id: string;
  text: string;
  highlight?: boolean;
}

export interface Category {
  id: string;
  label: string;
  icon: string;
}

export interface NavigationItem {
  id: string;
  title: string;
  category: string;
  isActive: boolean;
  isCompleted: boolean;
}
