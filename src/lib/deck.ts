import { z } from 'zod';
import type {
  Category,
  CodeBlock,
  ChartBlock,
  DeckMeta,
  DiagramBlock,
  EquationBlock,
  ImageBlock,
  SlideContent,
} from '../components/algorithm-viewer/types';

export type DeckParseResult =
  | { ok: true; deck: NormalizedDeck; warnings: string[] }
  | { ok: false; error: string; details?: string[] };

export interface NormalizedDeck {
  meta: DeckMeta;
  slides: SlideContent[];
  categories: Category[];
}

const metaSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    subtitle: z.string().trim().min(1).optional(),
    footer: z.string().trim().min(1).optional(),
    author: z.string().trim().min(1).optional(),
    subject: z.string().trim().min(1).optional(),
    company: z.string().trim().min(1).optional(),
  })
  .strip();

const equationInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  latex: z.string().trim().min(1),
  label: z.string().trim().min(1).optional(),
  derivationSteps: z.array(z.string()).optional(),
});

const codeBlockInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  language: z.string().trim().min(1).optional(),
  code: z.string(),
  highlightLines: z.array(z.number().int().positive()).optional(),
  annotations: z
    .array(z.object({ line: z.number().int().positive(), text: z.string() }))
    .optional(),
});

const diagramInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  type: z.enum(['flowchart', 'grid', 'spectral']),
  nodes: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        label: z.string(),
        description: z.string(),
        x: z.number(),
        y: z.number(),
        type: z.enum(['process', 'decision', 'data', 'start', 'end']).optional(),
      })
    )
    .optional(),
  edges: z
    .array(
      z.object({
        from: z.string().trim().min(1),
        to: z.string().trim().min(1),
        label: z.string().optional(),
      })
    )
    .optional(),
});

const annotationInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  text: z.string(),
  highlight: z.boolean().optional(),
});

const imageInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  src: z.string().trim().min(1),
  alt: z.string().optional(),
  caption: z.string().optional(),
});

const chartSeriesInputSchema = z.object({
  name: z.string().optional(),
  values: z.array(z.number()),
  color: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{6}$/)
    .optional(),
});

const chartOptionsInputSchema = z
  .object({
    stacked: z.boolean().optional(),
    showLegend: z.boolean().optional(),
    yMin: z.number().optional(),
    yMax: z.number().optional(),
  })
  .strip()
  .optional();

const chartInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  type: z.enum(['bar', 'line']),
  title: z.string().optional(),
  labels: z.array(z.string()),
  series: z.array(chartSeriesInputSchema),
  options: chartOptionsInputSchema,
});

const slideInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1),
  shortTitle: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  bullets: z.array(z.string()).optional(),
  images: z.array(imageInputSchema).optional(),
  charts: z.array(chartInputSchema).optional(),
  notes: z.string().optional(),
  equations: z.array(equationInputSchema).optional(),
  codeBlocks: z.array(codeBlockInputSchema).optional(),
  diagrams: z.array(diagramInputSchema).optional(),
  annotations: z.array(annotationInputSchema).optional(),
});

const categoryInputSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().optional(),
  icon: z.string().optional(),
});

const deckV2Schema = z.object({
  meta: metaSchema.optional(),
  slides: z.array(slideInputSchema),
  categories: z.array(categoryInputSchema).optional(),
});

const DEFAULT_CATEGORY_ID = 'general';
const DEFAULT_CATEGORY_ICON = 'book-open';
const DEFAULT_CATEGORY_LABEL = 'General';

const DEFAULT_ICONS = ['book-open', 'code', 'terminal', 'cpu'] as const;

const makeId = (seed: string, fallback: string) => {
  const slug = seed
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
};

const makeShortTitle = (title: string) => {
  const trimmed = title.trim();
  if (trimmed.length <= 28) return trimmed;
  return `${trimmed.slice(0, 27)}…`;
};

const normalizeEquations = (eqs?: z.infer<typeof equationInputSchema>[]): EquationBlock[] | undefined => {
  if (!eqs?.length) return undefined;
  return eqs.map((eq, index) => ({
    id: eq.id ?? `eq-${index + 1}`,
    latex: eq.latex,
    label: eq.label,
    derivationSteps: eq.derivationSteps,
  }));
};

const normalizeCodeBlocks = (blocks?: z.infer<typeof codeBlockInputSchema>[]): CodeBlock[] | undefined => {
  if (!blocks?.length) return undefined;
  return blocks.map((block, index) => {
    const normalized: CodeBlock = {
      id: block.id ?? `code-${index + 1}`,
      language: block.language ?? 'text',
      code: block.code,
    };

    if (block.highlightLines?.length) {
      normalized.highlightLines = block.highlightLines;
    }

    if (block.annotations?.length) {
      normalized.annotations = block.annotations
        .map((a) => ({
          line: typeof a.line === 'number' ? a.line : 1,
          text: typeof a.text === 'string' ? a.text : '',
        }))
        .filter((a) => a.text.length > 0);
    }

    return normalized;
  });
};

const normalizeDiagrams = (diagrams?: z.infer<typeof diagramInputSchema>[]): DiagramBlock[] | undefined => {
  if (!diagrams?.length) return undefined;
  return diagrams.map((diagram, index) => {
    const normalized: DiagramBlock = {
      id: diagram.id ?? `diagram-${index + 1}`,
      type: diagram.type,
    };

    if (diagram.nodes?.length) {
      normalized.nodes = diagram.nodes.map((node, nodeIndex) => ({
        id: node.id ?? `node-${nodeIndex + 1}`,
        label: node.label ?? '',
        description: node.description ?? '',
        x: typeof node.x === 'number' ? node.x : 0,
        y: typeof node.y === 'number' ? node.y : 0,
        type: node.type,
      }));
    }

    if (diagram.edges?.length) {
      normalized.edges = diagram.edges
        .map((edge) => ({
          from: typeof edge.from === 'string' ? edge.from : '',
          to: typeof edge.to === 'string' ? edge.to : '',
          label: edge.label,
        }))
        .filter((edge) => edge.from.length > 0 && edge.to.length > 0);
    }

    return normalized;
  });
};

const normalizeAnnotations = (
  ann?: z.infer<typeof annotationInputSchema>[]
): SlideContent['annotations'] | undefined => {
  if (!ann?.length) return undefined;
  return ann.map((a, index) => ({
    id: a.id ?? `note-${index + 1}`,
    text: a.text,
    highlight: a.highlight,
  }));
};

const normalizeImages = (imgs?: z.infer<typeof imageInputSchema>[]): ImageBlock[] | undefined => {
  if (!imgs?.length) return undefined;
  return imgs.map((img, index) => ({
    id: img.id ?? `img-${index + 1}`,
    src: img.src,
    alt: img.alt,
    caption: img.caption,
  }));
};

const normalizeCharts = (charts?: z.infer<typeof chartInputSchema>[]): ChartBlock[] | undefined => {
  if (!charts?.length) return undefined;
  return charts.map((chart, index) => ({
    id: chart.id ?? `chart-${index + 1}`,
    type: chart.type,
    title: chart.title,
    labels: chart.labels,
    series: chart.series.map((s) => ({
      name: s.name,
      values: s.values,
      color: s.color?.toLowerCase(),
    })),
    options: chart.options,
  }));
};

const zodErrorToLines = (error: z.ZodError) =>
  error.errors.map((e) => `${e.path.length ? e.path.join('.') : 'root'}: ${e.message}`);

const extractJsonFromText = (text: string) => {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
};

const ensureCategoriesCoverSlides = (slides: SlideContent[], categories: Category[]) => {
  const warnings: string[] = [];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const usedIds = Array.from(new Set(slides.map((s) => s.category)));

  for (const id of usedIds) {
    if (byId.has(id)) continue;
    warnings.push(`Added missing category "${id}".`);
    categories.push({
      id,
      label: id === DEFAULT_CATEGORY_ID ? DEFAULT_CATEGORY_LABEL : id.replace(/-/g, ' '),
      icon: DEFAULT_CATEGORY_ICON,
    });
  }

  if (!byId.has(DEFAULT_CATEGORY_ID) && usedIds.length === 0) {
    categories.push({
      id: DEFAULT_CATEGORY_ID,
      label: DEFAULT_CATEGORY_LABEL,
      icon: DEFAULT_CATEGORY_ICON,
    });
  }

  return warnings;
};

export const parseDeckFromText = (text: string): DeckParseResult => {
  const candidate = extractJsonFromText(text);
  let raw: unknown;
  try {
    raw = JSON.parse(candidate);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, error: 'Invalid JSON', details: [message] };
  }

  return normalizeDeck(raw);
};

export const normalizeDeck = (raw: unknown): DeckParseResult => {
  const warnings: string[] = [];

  const rawObject = raw;
  const inferred = (() => {
    if (Array.isArray(rawObject)) {
      return { slides: rawObject } as unknown;
    }
    return rawObject;
  })();

  const parsed = deckV2Schema.safeParse(inferred);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid deck schema', details: zodErrorToLines(parsed.error) };
  }

  const rawMeta =
    parsed.data.meta ??
    (typeof inferred === 'object' && inferred
      ? {
          title: (inferred as any).title,
          subtitle: (inferred as any).subtitle,
          footer: (inferred as any).footer,
          author: (inferred as any).author,
          subject: (inferred as any).subject,
          company: (inferred as any).company,
        }
      : undefined);

  const meta = rawMeta ? metaSchema.safeParse(rawMeta).data ?? {} : {};

  const slides: SlideContent[] = parsed.data.slides.map((s, index) => {
    const id = s.id ?? makeId(s.shortTitle ?? s.title, `slide-${index + 1}`);
    const category = s.category ?? DEFAULT_CATEGORY_ID;
    const shortTitle = s.shortTitle ?? makeShortTitle(s.title);

    return {
      id,
      title: s.title,
      shortTitle,
      category,
      description: s.description,
      bullets: s.bullets,
      images: normalizeImages(s.images),
      charts: normalizeCharts(s.charts),
      notes: s.notes,
      equations: normalizeEquations(s.equations),
      codeBlocks: normalizeCodeBlocks(s.codeBlocks),
      diagrams: normalizeDiagrams(s.diagrams),
      annotations: normalizeAnnotations(s.annotations),
    };
  });

  // Normalize chart data lengths
  for (const slide of slides) {
    if (!slide.charts?.length) continue;
    for (const chart of slide.charts) {
      const labelCount = chart.labels.length;
      if (labelCount === 0) {
        warnings.push(`Chart "${chart.id}" has no labels.`);
        continue;
      }
      if (!chart.series.length) {
        warnings.push(`Chart "${chart.id}" has no series.`);
        continue;
      }

      for (const series of chart.series) {
        const valueCount = series.values.length;
        if (valueCount === labelCount) continue;
        warnings.push(
          `Chart "${chart.id}" series "${series.name ?? 'unnamed'}" values length (${valueCount}) does not match labels (${labelCount}); auto-adjusted.`
        );
        if (valueCount > labelCount) {
          series.values = series.values.slice(0, labelCount);
        } else {
          series.values = [...series.values, ...Array.from({ length: labelCount - valueCount }, () => 0)];
        }
      }
    }
  }

  const categories: Category[] = (() => {
    if (parsed.data.categories?.length) {
      const normalized = parsed.data.categories.map((c, index) => ({
        id: c.id,
        label: c.label ?? (c.id === DEFAULT_CATEGORY_ID ? DEFAULT_CATEGORY_LABEL : c.id.replace(/-/g, ' ')),
        icon: c.icon ?? DEFAULT_ICONS[index % DEFAULT_ICONS.length],
      }));
      for (const category of normalized) {
        if (!DEFAULT_ICONS.includes(category.icon as any)) {
          warnings.push(`Unknown icon "${category.icon}" for category "${category.id}", using "${DEFAULT_CATEGORY_ICON}".`);
          category.icon = DEFAULT_CATEGORY_ICON;
        }
      }
      return normalized;
    }

    const categoryIds = Array.from(new Set(slides.map((s) => s.category)));
    if (categoryIds.length === 0) {
      return [
        {
          id: DEFAULT_CATEGORY_ID,
          label: DEFAULT_CATEGORY_LABEL,
          icon: DEFAULT_CATEGORY_ICON,
        },
      ];
    }

    return categoryIds.map((id, index) => ({
      id,
      label: id === DEFAULT_CATEGORY_ID ? DEFAULT_CATEGORY_LABEL : id.replace(/-/g, ' '),
      icon: DEFAULT_ICONS[index % DEFAULT_ICONS.length],
    }));
  })();

  warnings.push(...ensureCategoriesCoverSlides(slides, categories));

  return { ok: true, deck: { meta, slides, categories }, warnings };
};
