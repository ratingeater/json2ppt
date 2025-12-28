import { useState } from 'react';
import { AlgorithmViewer } from './algorithm-viewer';
import { SlideContent, Category, DeckMeta } from './algorithm-viewer/types';
import { slides as defaultSlides, categories as defaultCategories } from './algorithm-viewer/slide-data';
import { parseDeckFromText } from '../lib/deck';

const defaultMeta: DeckMeta = {
  title: 'Spectral–Trigonometric Algorithm',
  subtitle: 'Zakharov–Boussinesq Numerical Scheme',
  footer: 'Spectral–Trigonometric Algorithm Viewer',
  author: 'Algorithm Viewer',
  company: 'Spectral Methods Research',
};

const exampleDeckJson = JSON.stringify(
  {
    meta: {
      title: 'JSON2PPT Demo Deck',
      subtitle: 'Charts + diagrams + LaTeX',
      footer: 'Generated with JSON2PPT',
    },
    slides: [
      {
        title: 'What this tool does',
        category: 'general',
        description: 'Paste JSON (even inside a ```json code fence) and export as PPTX or PDF.',
        bullets: ['Robust schema validation', 'Charts + flowcharts supported', 'PPTX + PDF export'],
      },
      {
        title: 'Charts',
        category: 'general',
        charts: [
          {
            type: 'bar',
            title: 'Quarterly revenue (M)',
            labels: ['Q1', 'Q2', 'Q3', 'Q4'],
            series: [
              { name: '2024', values: [12, 18, 15, 22], color: '4a9d9c' },
              { name: '2025', values: [14, 20, 19, 26], color: 'd97642' },
            ],
          },
          {
            type: 'line',
            title: 'Active users',
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
            series: [{ name: 'Users', values: [120, 180, 260, 300, 420], color: '7c5cff' }],
          },
        ],
      },
      {
        title: 'Images',
        description: 'Images work best as data URLs or from hosts with CORS enabled.',
        images: [
          {
            src: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjQwIiBoZWlnaHQ9IjM2MCIgdmlld0JveD0iMCAwIDY0MCAzNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjY0MCIgaGVpZ2h0PSIzNjAiIGZpbGw9IiMyNTI5MzAiLz48dGV4dCB4PSIzMjAiIHk9IjE4MCIgZmlsbD0iI2Y0ZjFlYSIgZm9udC1zaXplPSI0MCIgZm9udC1mYW1pbHk9IkFyaWFsIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5JTUFHRTwvdGV4dD48L3N2Zz4=',
            caption: 'Inline (data URL) placeholder image',
          },
        ],
      },
      {
        title: 'Flowchart / infographic',
        category: 'general',
        diagrams: [
          {
            type: 'flowchart',
            nodes: [
              { id: 'start', type: 'start', label: 'Start', description: 'Input JSON', x: 0, y: 0 },
              { id: 'validate', type: 'process', label: 'Validate', description: 'Schema + defaults', x: 50, y: 0 },
              { id: 'branch', type: 'decision', label: 'Export?', description: 'PPTX or PDF', x: 100, y: 0 },
              { id: 'pptx', type: 'data', label: 'PPTX', description: 'pptxgenjs', x: 75, y: 60 },
              { id: 'pdf', type: 'data', label: 'PDF', description: 'jsPDF', x: 125, y: 60 },
              { id: 'end', type: 'end', label: 'Done', description: 'Download', x: 100, y: 120 },
            ],
            edges: [
              { from: 'start', to: 'validate' },
              { from: 'validate', to: 'branch' },
              { from: 'branch', to: 'pptx', label: 'pptx' },
              { from: 'branch', to: 'pdf', label: 'pdf' },
              { from: 'pptx', to: 'end' },
              { from: 'pdf', to: 'end' },
            ],
          },
        ],
      },
      {
        title: 'Equations + code (optional)',
        category: 'code',
        equations: [{ latex: '\\\\psi_t + \\\\psi_{zz} = 0', label: 'Example equation' }],
        codeBlocks: [{ language: 'ts', code: 'const answer = 42;\\nconsole.log(answer);' }],
      },
    ],
  },
  null,
  2
);

export function AICanvas() {
  const [jsonInput, setJsonInput] = useState('');
  const [slides, setSlides] = useState<SlideContent[]>(defaultSlides);
  const [categories, setCategories] = useState<Category[]>(defaultCategories);
  const [meta, setMeta] = useState<DeckMeta>(defaultMeta);
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseDetails, setParseDetails] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleUpdate = () => {
    const result = parseDeckFromText(jsonInput);
    if (result.ok === false) {
      setParseError(result.error);
      setParseDetails(result.details ?? []);
      setWarnings([]);
      return;
    }

    setParseError(null);
    setParseDetails([]);
    setWarnings(result.warnings);
    setSlides(result.deck.slides);
    setCategories(result.deck.categories);
    setMeta(result.deck.meta);
    setMode('view');
  };

  return (
    <div className="relative w-full h-full">
      {mode === 'edit' && (
        <div className="absolute inset-0 z-50 bg-background p-8 flex flex-col gap-4">
          <h2 className="text-2xl font-bold">AI Presentation Generator</h2>
          <p className="text-muted-foreground">Paste your deck JSON below (code fences supported).</p>
          <textarea
            className="flex-1 p-4 font-mono text-sm border rounded-md bg-muted"
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{ "meta": { "title": "..." }, "slides": [...] }'
          />

          {parseError && (
            <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4">
              <p className="font-medium text-destructive">{parseError}</p>
              {parseDetails.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-sm text-destructive/90 space-y-1">
                  {parseDetails.slice(0, 8).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex gap-4">
            <button 
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md"
              onClick={handleUpdate}
            >
              Render Presentation
            </button>
            <label className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md cursor-pointer">
              Upload JSON
              <input
                type="file"
                accept="application/json,.json,text/plain"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const text = await file.text();
                  setJsonInput(text);
                  setParseError(null);
                  setParseDetails([]);
                  setWarnings([]);
                }}
              />
            </label>
            <button
              className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md"
              onClick={() => {
                setJsonInput(exampleDeckJson);
                setParseError(null);
                setParseDetails([]);
                setWarnings([]);
              }}
            >
              Load Example
            </button>
            <button 
              className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md"
              onClick={() => setMode('view')}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      
      <AlgorithmViewer slides={slides} categories={categories} meta={meta} />
      
      {mode === 'view' && (
        <button
          className="absolute bottom-4 right-4 z-50 px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-lg"
          onClick={() => {
            setJsonInput(JSON.stringify({ meta, slides, categories }, null, 2));
            setParseError(null);
            setParseDetails([]);
            setWarnings([]);
            setMode('edit');
          }}
        >
          Edit / Import JSON
        </button>
      )}

      {mode === 'view' && warnings.length > 0 && (
        <div className="absolute bottom-4 left-4 z-50 max-w-[520px] rounded-md border border-border/50 bg-card/80 backdrop-blur p-3 text-xs text-muted-foreground shadow-lg">
          <p className="font-medium text-foreground mb-1">JSON import warnings</p>
          <ul className="list-disc pl-5 space-y-1">
            {warnings.slice(0, 4).map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
