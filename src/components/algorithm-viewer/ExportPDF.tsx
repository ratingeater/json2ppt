import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, FileText, Loader2, Check, Presentation, Plus, Trash2, Settings } from 'lucide-react';
import jsPDF from 'jspdf';
import PptxGenJS from 'pptxgenjs';
import { DeckMeta, SlideContent } from './types';

interface ExportPDFProps {
  isOpen: boolean;
  onClose: () => void;
  currentSlideIndex: number;
  slides: SlideContent[];
  meta?: DeckMeta;
}

type ExportFormat = 'pdf' | 'pptx';
type ExportRange = 'current' | 'all' | 'range';

interface ExportPreset {
  id: string;
  name: string;
  format: ExportFormat;
  range: ExportRange;
  rangeStart: number;
  rangeEnd: number;
  customFooter: string;
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const DEFAULT_SERIES_COLORS = ['4a9d9c', 'd97642', '7c5cff', 'd94a9d', '3cc97a'];

const normalizeHex = (value: string | undefined, fallback: string) => {
  const candidate = (value ?? '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(candidate)) return candidate.toLowerCase();
  return fallback.toLowerCase();
};

const hexToRgb = (hex: string) => {
  const normalized = normalizeHex(hex, '808080');
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return { r, g, b };
};

export function ExportPDF({ isOpen, onClose, currentSlideIndex, slides, meta }: ExportPDFProps) {
  const deckTitle = meta?.title ?? 'Presentation';
  const deckSubtitle = meta?.subtitle ?? '';
  const defaultFooter = meta?.footer ?? 'Generated with JSON2PPT';

  const [presets, setPresets] = useState<ExportPreset[]>(() => {
    const saved = localStorage.getItem('exportPresets');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved presets', e);
      }
    }
    return [
      {
        id: 'default',
        name: 'Default Presentation',
        format: 'pptx',
        range: 'all',
        rangeStart: 1,
        rangeEnd: slides.length,
        customFooter: defaultFooter
      }
    ];
  });

  useEffect(() => {
    localStorage.setItem('exportPresets', JSON.stringify(presets));
  }, [presets]);

  const [selectedPresetId, setSelectedPresetId] = useState<string>('default');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportComplete, setExportComplete] = useState(false);

  const selectedPreset = presets.find(p => p.id === selectedPresetId) || presets[0];

  const updatePreset = (updates: Partial<ExportPreset>) => {
    setPresets(prev => prev.map(p => 
      p.id === selectedPresetId ? { ...p, ...updates } : p
    ));
  };

  const addPreset = () => {
    const newId = Math.random().toString(36).substr(2, 9);
    setPresets(prev => [...prev, {
      id: newId,
      name: 'New Export Task',
      format: 'pptx',
      range: 'all',
      rangeStart: 1,
      rangeEnd: slides.length,
      customFooter: defaultFooter
    }]);
    setSelectedPresetId(newId);
  };

  const removePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (presets.length > 1) {
      setPresets(prev => prev.filter(p => p.id !== id));
      if (selectedPresetId === id) {
        setSelectedPresetId(presets[0].id);
      }
    }
  };

  const getSlidesToExport = (preset: ExportPreset): number[] => {
    switch (preset.range) {
      case 'current':
        return [Math.max(0, Math.min(currentSlideIndex, slides.length - 1))];
      case 'all':
        return slides.map((_, i) => i);
      case 'range':
        {
          const start = Math.max(1, Math.min(preset.rangeStart, slides.length));
          const end = Math.max(start, Math.min(preset.rangeEnd, slides.length));
          return Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
        }
    }
  };

  const assetProxyBase = (() => {
    const raw = (import.meta.env.VITE_ASSET_PROXY_BASE_URL as string | undefined)?.trim();
    if (!raw) return null;
    if (raw.toLowerCase() === 'self') return '';
    return raw.replace(/\/+$/g, '');
  })();

  const proxyRemoteAsset = (rawUrl: string) => {
    if (assetProxyBase === null) return rawUrl;
    if (/^https?:\/\//i.test(rawUrl)) {
      return `${assetProxyBase}/api/proxy?url=${encodeURIComponent(rawUrl)}`;
    }
    return rawUrl;
  };

  // Helper function to load image and get actual dimensions + base64 data
  const loadImageWithDimensions = (url: string): Promise<{ dataUrl: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');
          resolve({ dataUrl, width: img.width, height: img.height });
        } else {
          reject(new Error('Failed to get canvas context'));
        }
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = url;
    });
  };

  // Helper function to generate LaTeX image URL using CodeCogs API
  const getLatexImageUrl = (latex: string): string => {
    const encodedLatex = encodeURIComponent(latex);
    if (assetProxyBase !== null) {
      return `${assetProxyBase}/api/latex?latex=${encodedLatex}`;
    }
    return `https://latex.codecogs.com/png.image?\\dpi{150}\\color{white}${encodedLatex}`;
  };
  
  // Convert pixel dimensions to inches for PPT (at 150 DPI from CodeCogs)
  const pixelsToInches = (pixels: number): number => {
    return pixels / 150;
  };

  // Helper function to convert inline math symbols to proper Unicode
  const convertInlineMath = (text: string): string => {
    return text
      // Subscript numbers and letters
      .replace(/ε_ψ/g, 'εᵩ')
      .replace(/ε_E/g, 'εₑ')
      .replace(/ε_\{([^}]+)\}/g, 'ε$1')
      .replace(/n²_T/g, 'n²ₜ')
      .replace(/τ²_p/g, 'τ²ₚ')
      .replace(/v_g/g, 'vᵍ')
      .replace(/v\/v_g/g, 'v/vᵍ')
      .replace(/z_max/g, 'zₘₐₓ')
      .replace(/L²/g, 'L²')
      .replace(/Δz/g, 'Δz')
      .replace(/Δt/g, 'Δt')
      .replace(/N_t/g, 'Nₜ')
      .replace(/N_z/g, 'Nᵤ')
      // Common subscripts
      .replace(/_0/g, '₀')
      .replace(/_1/g, '₁')
      .replace(/_2/g, '₂')
      .replace(/_3/g, '₃')
      .replace(/_4/g, '₄')
      .replace(/_n/g, 'ₙ')
      .replace(/_k/g, 'ₖ')
      .replace(/_t/g, 'ₜ')
      .replace(/_z/g, 'ᵤ')
      .replace(/_x/g, 'ₓ')
      .replace(/_i/g, 'ᵢ')
      .replace(/_j/g, 'ⱼ')
      // Superscripts
      .replace(/\^2/g, '²')
      .replace(/\^3/g, '³')
      .replace(/\^4/g, '⁴')
      .replace(/\^n/g, 'ⁿ')
      .replace(/\^-1/g, '⁻¹')
      .replace(/\^-2/g, '⁻²')
      // Math symbols
      .replace(/≈/g, '≈')
      .replace(/≤/g, '≤')
      .replace(/≥/g, '≥')
      .replace(/×/g, '×')
      .replace(/÷/g, '÷')
      .replace(/±/g, '±')
      .replace(/∞/g, '∞')
      .replace(/→/g, '→')
      .replace(/←/g, '←')
      .replace(/⇒/g, '⇒')
      .replace(/∂/g, '∂')
      .replace(/\*/g, '×')
      .replace(/∇/g, '∇')
      .replace(/∑/g, 'Σ')
      .replace(/∏/g, 'Π')
      .replace(/∫/g, '∫')
      // Greek letters (if not already Unicode)
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\epsilon/g, 'ε')
      .replace(/\\psi/g, 'ψ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\nu/g, 'ν')
      .replace(/\\pi/g, 'π')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\kappa/g, 'κ');
  };

  // Helper function to convert LaTeX to readable math notation (fallback)
  const latexToReadable = (text: string, preserveStructure: boolean = false): string => {
    let processed = text
      // Standard LaTeX conversions
      .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
      .replace(/\\partial_\{?([a-z]+)\}?/g, '∂$1')
      .replace(/\\partial/g, '∂')
      .replace(/\\psi/g, 'ψ')
      .replace(/\\Psi/g, 'Ψ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\Phi/g, 'Φ')
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\Delta/g, 'Δ')
      .replace(/\\epsilon/g, 'ε')
      .replace(/\\theta/g, 'θ')
      .replace(/\\kappa/g, 'κ')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\nu/g, 'ν')
      .replace(/\\xi/g, 'ξ')
      .replace(/\\pi/g, 'π')
      .replace(/\\rho/g, 'ρ')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\Omega/g, 'Ω')
      .replace(/\\infty/g, '∞')
      .replace(/\\sum/g, 'Σ')
      .replace(/\\prod/g, 'Π')
      .replace(/\\int/g, '∫')
      .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
      .replace(/\\left\(/g, '(')
      .replace(/\\right\)/g, ')')
      .replace(/\\left\[/g, '[')
      .replace(/\\right\]/g, ']')
      .replace(/\\left\|/g, '|')
      .replace(/\\right\|/g, '|')
      .replace(/\\cdot/g, '·')
      .replace(/\\times/g, '×')
      .replace(/\\pm/g, '±')
      .replace(/\\mp/g, '∓')
      .replace(/\\leq/g, '≤')
      .replace(/\\geq/g, '≥')
      .replace(/\\neq/g, '≠')
      .replace(/\\approx/g, '≈')
      .replace(/\\equiv/g, '≡')
      .replace(/\\rightarrow/g, '→')
      .replace(/\\Rightarrow/g, '⇒')
      .replace(/\\leftarrow/g, '←')
      .replace(/\\Leftarrow/g, '⇐')
      .replace(/\\quad/g, '  ')
      .replace(/\\text\{([^}]+)\}/g, '$1')
      .replace(/\\\\/g, '')
      .replace(/\\,/g, ' ')
      .replace(/\\/g, '');

    if (!preserveStructure) {
      processed = processed
        .replace(/∂_\{([^}]+)\}/g, '∂$1')
        .replace(/∂_([a-z]+)/g, '∂$1')
        .replace(/\^2/g, '²')
        .replace(/\^3/g, '³')
        .replace(/\^4/g, '⁴')
        .replace(/\^\{([^}]+)\}/g, '^($1)')
        .replace(/_\{([^}]+)\}/g, '$1');
    } else {
      // For PPT, we want to keep structure but clean up mixed formats
      // Ensure ∂_{tttt} keeps the underscore and braces for the parser
      // But we might have ∂_t (no braces). Parser handles single char.
    }

    return processed;
  };

  // Helper to parse text into PPT text objects with formatting
  const formatPPTText = (text: string, baseOptions: any = {}): any[] => {
    // First apply basic symbol replacements (Greek, etc) but NOT sub/superscripts
    let processed = text
      .replace(/\\alpha/g, 'α')
      .replace(/\\beta/g, 'β')
      .replace(/\\gamma/g, 'γ')
      .replace(/\\delta/g, 'δ')
      .replace(/\\epsilon/g, 'ε')
      .replace(/\\psi/g, 'ψ')
      .replace(/\\phi/g, 'φ')
      .replace(/\\tau/g, 'τ')
      .replace(/\\omega/g, 'ω')
      .replace(/\\lambda/g, 'λ')
      .replace(/\\mu/g, 'μ')
      .replace(/\\nu/g, 'ν')
      .replace(/\\pi/g, 'π')
      .replace(/\\sigma/g, 'σ')
      .replace(/\\theta/g, 'θ')
      .replace(/\\kappa/g, 'κ')
      .replace(/∂/g, '∂')
      .replace(/∇/g, '∇')
      .replace(/≤/g, '≤')
      .replace(/≥/g, '≥')
      .replace(/≈/g, '≈')
      .replace(/×/g, '×')
      .replace(/\*/g, '×');

    // Handle n²_T -> n^2_T for consistent parsing
    processed = processed.replace(/²/g, '^2').replace(/³/g, '^3');

    const parts: any[] = [];
    let currentText = '';
    let i = 0;

    while (i < processed.length) {
      const char = processed[i];
      
      if (char === '_' || char === '^') {
        // Push accumulated text
        if (currentText) {
          parts.push({ text: currentText, options: { ...baseOptions } });
          currentText = '';
        }

        const isSub = char === '_';
        i++;
        
        // Check for block {xyz} or single char
        let content = '';
        if (processed[i] === '{') {
          i++;
          while (i < processed.length && processed[i] !== '}') {
            content += processed[i];
            i++;
          }
          i++; // skip }
        } else if (i < processed.length) {
          content = processed[i];
          i++;
        }

        parts.push({
          text: content,
          options: { ...baseOptions, [isSub ? 'subscript' : 'superscript']: true }
        });
      } else {
        currentText += char;
        i++;
      }
    }

    if (currentText) {
      parts.push({ text: currentText, options: { ...baseOptions } });
    }

    return parts;
  };

  const handleExportPPTX = async () => {
    setIsExporting(true);
    setProgress(0);
    setExportComplete(false);

    try {
      const pptx = new PptxGenJS();
      pptx.author = meta?.author ?? 'Terahertz Project';
      pptx.title = deckTitle;
      pptx.subject = meta?.subject ?? (deckSubtitle || 'JSON Deck Export');
      pptx.company = meta?.company ?? 'Terahertz Project';
      
      // Define colors
      const bgColor = '1a1d23';
      const primaryColor = '4a9d9c';
      const accentColor = 'd97642';
      const textColor = 'f4f1ea';
      const mutedColor = '808080';
      const cardBgColor = '252930';
      const borderColor = '3a3f4a';
      
      // Page dimensions (16:9 default is 10" x 5.625")
      const maxY = 4.8;
      const maxImgWidth = 9.0; // Maximum width for equation images

      const slidesToExport = getSlidesToExport(selectedPreset);

      // Add title slide if exporting all slides
      if (selectedPreset.range === 'all') {
        const titleSlide = pptx.addSlide();
        titleSlide.background = { color: bgColor };
        
        // Decorative elements
        titleSlide.addShape('rect', {
          x: 0,
          y: 2.5,
          w: 10,
          h: 0.02,
          fill: { color: primaryColor },
        });
        
        titleSlide.addText(deckTitle, {
          x: 0.5,
          y: 1.8,
          w: 9,
          h: 0.8,
          fontSize: 36,
          bold: true,
          color: textColor,
          align: 'center',
        });

        titleSlide.addText(deckSubtitle || 'JSON → PPTX / PDF Export', {
          x: 0.5,
          y: 2.7,
          w: 9,
          h: 0.5,
          fontSize: 18,
          color: primaryColor,
          align: 'center',
        });
        
        titleSlide.addText(`${slides.length} Slides • Exported from JSON`, {
          x: 0.5,
          y: 3.5,
          w: 9,
          h: 0.4,
          fontSize: 12,
          color: mutedColor,
          align: 'center',
        });
        
        titleSlide.addText(selectedPreset.customFooter, {
          x: 0,
          y: 5.2,
          w: 10,
          h: 0.3,
          fontSize: 8,
          color: mutedColor,
          align: 'center',
        });
      }

      for (let i = 0; i < slidesToExport.length; i++) {
        const slideIndex = slidesToExport[i];
        const slideData = slides[slideIndex];

        let pptSlide = pptx.addSlide();
        pptSlide.background = { color: bgColor };
        let pageNum = 1;

        const addHeader = (slide: typeof pptSlide, isFirstPage: boolean) => {
          // Add subtle top border line
          slide.addShape('rect', {
            x: 0.3,
            y: 0.15,
            w: 9.4,
            h: 0.02,
            fill: { color: borderColor },
          });

          slide.addText(`${slideIndex + 1} / ${slides.length}${pageNum > 1 ? ` (${pageNum})` : ''}`, {
            x: 0.3,
            y: 0.22,
            w: 1.5,
            h: 0.3,
            fontSize: 10,
            color: mutedColor,
          });

          // Category badge with background
          slide.addShape('rect', {
            x: 8.0,
            y: 0.2,
            w: 1.7,
            h: 0.28,
            fill: { color: '2a3540' },
            line: { color: primaryColor, width: 0.5 },
          });
          slide.addText(slideData.category.replace('-', ' ').toUpperCase(), {
            x: 8.0,
            y: 0.22,
            w: 1.7,
            h: 0.25,
            fontSize: 9,
            color: primaryColor,
            align: 'center',
          });

          if (isFirstPage) {
            slide.addText(slideData.title, {
              x: 0.3,
              y: 0.6,
              w: 9.4,
              h: 0.5,
              fontSize: 24,
              bold: true,
              color: textColor,
            });
          } else {
            slide.addText(`${slideData.title} (continued)`, {
              x: 0.3,
              y: 0.6,
              w: 9.4,
              h: 0.4,
              fontSize: 18,
              bold: true,
              color: textColor,
            });
          }
        };

        const addFooter = (slide: typeof pptSlide) => {
          // Add subtle bottom border line
          slide.addShape('rect', {
            x: 0.3,
            y: 5.1,
            w: 9.4,
            h: 0.02,
            fill: { color: borderColor },
          });
          
          slide.addText(selectedPreset.customFooter, {
            x: 0,
            y: 5.15,
            w: 10,
            h: 0.3,
            fontSize: 8,
            color: mutedColor,
            align: 'center',
          });
        };

        const checkAndAddPage = (currentY: number, neededHeight: number): number => {
          if (currentY + neededHeight > maxY) {
            addFooter(pptSlide);
            pptSlide = pptx.addSlide();
            pptSlide.background = { color: bgColor };
            pageNum++;
            addHeader(pptSlide, false);
            return 1.3;
          }
          return currentY;
        };

        addHeader(pptSlide, true);

        // Calculate estimated content height for vertical centering
        let estimatedHeight = 0;
        if (slideData.description) estimatedHeight += 0.6;
        if (slideData.bullets?.length) estimatedHeight += slideData.bullets.length * 0.35 + 0.45;
        if (slideData.images?.length) estimatedHeight += slideData.images.length * 2.1 + 0.6;
        if (slideData.equations?.length) estimatedHeight += slideData.equations.length * 1.5 + 0.5;
        if (slideData.annotations?.length) estimatedHeight += slideData.annotations.length * 0.5 + 0.5;
        if (slideData.codeBlocks?.length) estimatedHeight += slideData.codeBlocks.length * 2.0 + 0.5;

        // Center vertically if content is sparse (less than ~3 inches)
        let yPos = estimatedHeight < 3.0 ? Math.max(1.2, (5.625 - estimatedHeight) / 2) : 1.2;

        // Description
        if (slideData.description) {
          yPos = checkAndAddPage(yPos, 0.45);
          // Use larger font for description if it's the main content
          const descFontSize = estimatedHeight < 2.0 ? 14 : 11;
          
          pptSlide.addText(slideData.description, {
            x: 0.3,
            y: yPos,
            w: 9.4,
            h: 0.45,
            fontSize: descFontSize,
            color: mutedColor,
          });
          yPos += 0.6;
        }

        // Images
        if (slideData.images && slideData.images.length > 0) {
          yPos = checkAndAddPage(yPos, 0.4);

          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: primaryColor },
          });
          pptSlide.addText('Images', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.25,
            fontSize: 11,
            bold: true,
            color: primaryColor,
          });
          yPos += 0.32;

          for (const img of slideData.images) {
            try {
              const imgData = await loadImageWithDimensions(proxyRemoteAsset(img.src));
              const aspect = imgData.width && imgData.height ? imgData.width / imgData.height : 1;

              let availableHeight = maxY - yPos - 0.3;
              if (availableHeight < 1.2) {
                yPos = checkAndAddPage(yPos, availableHeight + 1.25);
                availableHeight = maxY - yPos - 0.3;
              }

              const maxWidth = 9.0;
              let w = maxWidth;
              let h = w / Math.max(0.0001, aspect);
              if (h > availableHeight) {
                h = availableHeight;
                w = h * aspect;
              }

              const captionHeight = img.caption ? 0.35 : 0;
              yPos = checkAndAddPage(yPos, h + captionHeight + 0.2);

              pptSlide.addShape('rect', {
                x: 0.3,
                y: yPos - 0.03,
                w: 9.4,
                h: h + 0.06,
                fill: { color: cardBgColor },
                line: { color: borderColor, width: 0.5 },
              });

              const imgX = 0.3 + (9.4 - w) / 2;
              pptSlide.addImage({
                data: imgData.dataUrl,
                x: imgX,
                y: yPos,
                w,
                h,
              });
              yPos += h + 0.1;

              if (img.caption) {
                pptSlide.addText(img.caption, {
                  x: 0.3,
                  y: yPos,
                  w: 9.4,
                  h: 0.3,
                  fontSize: 9,
                  color: mutedColor,
                  align: 'center',
                });
                yPos += 0.35;
              }

              yPos += 0.1;
            } catch {
              yPos = checkAndAddPage(yPos, 0.35);
              const message = img.caption ? `[Image unavailable] ${img.caption}` : '[Image unavailable]';
              pptSlide.addText(message, {
                x: 0.3,
                y: yPos,
                w: 9.4,
                h: 0.3,
                fontSize: 10,
                color: mutedColor,
              });
              yPos += 0.4;
            }
          }
        }

        // Charts
        if (slideData.charts && slideData.charts.length > 0) {
          yPos = checkAndAddPage(yPos, 0.4);

          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: primaryColor },
          });
          pptSlide.addText('Charts', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.25,
            fontSize: 11,
            bold: true,
            color: primaryColor,
          });
          yPos += 0.32;

          for (const chart of slideData.charts) {
            if (chart.title) {
              yPos = checkAndAddPage(yPos, 0.35);
              pptSlide.addText(chart.title, {
                x: 0.4,
                y: yPos,
                w: 9.2,
                h: 0.3,
                fontSize: 11,
                bold: true,
                color: textColor,
              });
              yPos += 0.35;
            }

            const chartHeight = 2.2;
            yPos = checkAndAddPage(yPos, chartHeight + 0.1);

            const chartColors = chart.series.map((s, idx) =>
              normalizeHex(s.color, DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length])
            );
            const chartData = chart.series.map((s) => ({
              name: s.name ?? '',
              labels: chart.labels,
              values: s.values,
            }));

            const showLegend = chart.options?.showLegend ?? chart.series.length > 1;
            const opts: Record<string, unknown> = {
              x: 0.6,
              y: yPos,
              w: 8.8,
              h: chartHeight,
              chartColors,
              showLegend,
              chartArea: {
                fill: { color: cardBgColor },
                border: { color: borderColor, pt: 0.5 },
              },
            };

            if (chart.type === 'bar' && chart.options?.stacked) {
              opts.barGrouping = 'stacked';
            }

            pptSlide.addChart(chart.type === 'bar' ? pptx.ChartType.bar : pptx.ChartType.line, chartData, opts);
            yPos += chartHeight + 0.2;
          }
        }

        // Diagrams / infographics
        if (slideData.diagrams && slideData.diagrams.length > 0) {
          yPos = checkAndAddPage(yPos, 0.4);

          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: primaryColor },
          });
          pptSlide.addText('Diagrams', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.25,
            fontSize: 11,
            bold: true,
            color: primaryColor,
          });
          yPos += 0.32;

          for (const diagram of slideData.diagrams) {
            if (diagram.type !== 'flowchart' || !diagram.nodes?.length) {
              yPos = checkAndAddPage(yPos, 0.35);
              pptSlide.addText(`Diagram type "${diagram.type}" is not supported yet.`, {
                x: 0.4,
                y: yPos,
                w: 9.2,
                h: 0.3,
                fontSize: 10,
                color: mutedColor,
              });
              yPos += 0.4;
              continue;
            }

            const regionX = 0.3;
            const regionW = 9.4;
            const regionH = 2.7;
            yPos = checkAndAddPage(yPos, regionH + 0.2);

            const regionY = yPos;
            const padX = 0.25;
            const padY = 0.15;
            const nodeW = 1.6;
            const nodeH = 0.55;

            const nodes = diagram.nodes;
            const edges = diagram.edges ?? [];
            const xs = nodes.map((n) => n.x);
            const ys = nodes.map((n) => n.y);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxYd = Math.max(...ys);
            const spanX = Math.max(1, maxX - minX);
            const spanY = Math.max(1, maxYd - minY);

            const toX = (x: number) => regionX + padX + ((x - minX) / spanX) * (regionW - padX * 2 - nodeW);
            const toY = (y: number) => regionY + padY + ((y - minY) / spanY) * (regionH - padY * 2 - nodeH);

            const byId = new Map(nodes.map((n) => [n.id, n]));
            const center = (id: string) => {
              const n = byId.get(id);
              if (!n) return null;
              const x = toX(n.x);
              const y = toY(n.y);
              return { x, y, cx: x + nodeW / 2, cy: y + nodeH / 2 };
            };

            // edges
            for (const edge of edges) {
              const from = center(edge.from);
              const to = center(edge.to);
              if (!from || !to) continue;

              const dx = to.cx - from.cx;
              const dy = to.cy - from.cy;
              const len = Math.sqrt(dx * dx + dy * dy) || 1;
              const ux = dx / len;
              const uy = dy / len;

              const x1 = from.cx + ux * (nodeW / 2 - 0.05);
              const y1 = from.cy + uy * (nodeH / 2 - 0.05);
              const x2 = to.cx - ux * (nodeW / 2 - 0.05);
              const y2 = to.cy - uy * (nodeH / 2 - 0.05);

              pptSlide.addShape('line', {
                x: x1,
                y: y1,
                w: x2 - x1,
                h: y2 - y1,
                line: { color: mutedColor, width: 1, endArrowType: 'triangle' },
              });

              if (edge.label) {
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                pptSlide.addShape('roundRect', {
                  x: mx - 0.55,
                  y: my - 0.12,
                  w: 1.1,
                  h: 0.24,
                  fill: { color: bgColor },
                  line: { color: borderColor, width: 0.5 },
                });
                pptSlide.addText(edge.label, {
                  x: mx - 0.55,
                  y: my - 0.11,
                  w: 1.1,
                  h: 0.22,
                  fontSize: 8,
                  color: textColor,
                  align: 'center',
                });
              }
            }

            // nodes
            for (const node of nodes) {
              const x = toX(node.x);
              const y = toY(node.y);

              const fill =
                node.type === 'decision'
                  ? '2f2a40'
                  : node.type === 'data'
                    ? '25303a'
                    : node.type === 'start' || node.type === 'end'
                      ? '2a3540'
                      : cardBgColor;
              const stroke = node.type === 'decision' ? accentColor : node.type === 'data' ? primaryColor : borderColor;
              const shape =
                node.type === 'decision'
                  ? 'diamond'
                  : node.type === 'start' || node.type === 'end'
                    ? 'roundRect'
                    : 'rect';

              pptSlide.addShape(shape, {
                x,
                y,
                w: nodeW,
                h: nodeH,
                fill: { color: fill },
                line: { color: stroke, width: 0.8 },
              });
              pptSlide.addText(node.label, {
                x,
                y: y + 0.1,
                w: nodeW,
                h: 0.22,
                fontSize: 10,
                bold: true,
                color: textColor,
                align: 'center',
              });
              if (node.description) {
                pptSlide.addText(node.description, {
                  x,
                  y: y + 0.32,
                  w: nodeW,
                  h: 0.2,
                  fontSize: 7,
                  color: mutedColor,
                  align: 'center',
                });
              }
            }

            yPos += regionH + 0.25;
          }
        }

        // Equations
        if (slideData.equations && slideData.equations.length > 0) {
          yPos = checkAndAddPage(yPos, 0.35);
          // Section header with icon-like indicator
          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: primaryColor },
          });
          pptSlide.addText('Equations', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.22,
            fontSize: 11,
            bold: true,
            color: primaryColor,
          });
          yPos += 0.32;

          for (const eq of slideData.equations) {
            if (eq.label) {
              yPos = checkAndAddPage(yPos, 0.35);
              pptSlide.addText(`• ${eq.label}`, {
                x: 0.4,
                y: yPos,
                w: 9,
                h: 0.28,
                fontSize: 11,
                bold: true,
                color: textColor,
              });
              yPos += 0.32;
            }
            
            // Add LaTeX equation as image with ACTUAL dimensions
            if (eq.latex) {
              try {
                const imageUrl = getLatexImageUrl(eq.latex);
                const imgData = await loadImageWithDimensions(imageUrl);
                
                // Calculate actual size in inches from pixel dimensions
                let imgWidth = pixelsToInches(imgData.width);
                let imgHeight = pixelsToInches(imgData.height);
                
                // Scale down if too wide
                if (imgWidth > maxImgWidth) {
                  const scale = maxImgWidth / imgWidth;
                  imgWidth = maxImgWidth;
                  imgHeight = imgHeight * scale;
                }
                
                // Check if we need a new page
                yPos = checkAndAddPage(yPos, imgHeight + 0.15);
                
                // Add background for equation
                pptSlide.addShape('rect', {
                  x: 0.3,
                  y: yPos - 0.03,
                  w: 9.4,
                  h: imgHeight + 0.06,
                  fill: { color: '252930' },
                  line: { color: '3a3f4a', width: 0.5 },
                });
                
                // Center the equation image
                const imgX = 0.4 + (9.2 - imgWidth) / 2;
                pptSlide.addImage({
                  data: imgData.dataUrl,
                  x: imgX,
                  y: yPos,
                  w: imgWidth,
                  h: imgHeight,
                });
                yPos += imgHeight + 0.15;
              } catch {
                // Fallback to text if image fails
                const readableMath = latexToReadable(eq.latex, true);
                // Don't truncate, let it wrap if needed or just show full text
                const displayText = readableMath;
                yPos = checkAndAddPage(yPos, 0.4);
                
                // Use formatPPTText for rich text rendering
                pptSlide.addText(formatPPTText(displayText, {
                  fontSize: 11,
                  fontFace: 'Arial',
                  color: 'e0e0e0',
                }), {
                  x: 0.6,
                  y: yPos,
                  w: 8.8,
                  h: 0.35,
                  fill: { color: '252930' },
                });
                yPos += 0.4;
              }
            }
          }
        }

        // Key points (bullets + annotations)
        const keyPoints = [
          ...(slideData.bullets?.map((text, index) => ({
            id: `bullet-${index + 1}`,
            text,
            highlight: false,
          })) ?? []),
          ...(slideData.annotations ?? []),
        ];

        if (keyPoints.length > 0) {
          yPos += 0.15;
          yPos = checkAndAddPage(yPos, 0.4);
          // Section header with icon-like indicator
          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: accentColor },
          });
          pptSlide.addText('Key Points', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.25,
            fontSize: 11,
            bold: true,
            color: accentColor,
          });
          yPos += 0.32;

          for (const annotation of keyPoints) {
            yPos = checkAndAddPage(yPos, 0.35);
            const prefix = annotation.highlight ? '★ ' : '• ';
            
            // Use formatPPTText instead of convertInlineMath
            // First convert LaTeX to readable, then format for PPT
            const readable = latexToReadable(annotation.text, true);
            const formattedText = formatPPTText(readable, {
              fontSize: 10,
              color: annotation.highlight ? accentColor : textColor,
            });

            // Add prefix manually
            const textItems = [
              { text: prefix, options: { fontSize: 10, color: annotation.highlight ? accentColor : textColor } },
              ...formattedText
            ];

            pptSlide.addText(textItems, {
              x: 0.4,
              y: yPos,
              w: 9,
              h: 0.3,
              valign: 'top',
            });
            yPos += 0.35;
          }
        }

        // Code blocks
        if (slideData.codeBlocks && slideData.codeBlocks.length > 0) {
          yPos += 0.15;
          yPos = checkAndAddPage(yPos, 0.4);
          // Section header with icon-like indicator
          pptSlide.addShape('rect', {
            x: 0.3,
            y: yPos + 0.02,
            w: 0.08,
            h: 0.18,
            fill: { color: primaryColor },
          });
          pptSlide.addText('Implementation', {
            x: 0.45,
            y: yPos,
            w: 2,
            h: 0.25,
            fontSize: 11,
            bold: true,
            color: primaryColor,
          });
          yPos += 0.32;

          for (const block of slideData.codeBlocks) {
            // Add language label if available
            if (block.language) {
              pptSlide.addText(block.language.toUpperCase(), {
                x: 8.8,
                y: yPos - 0.02,
                w: 0.8,
                h: 0.2,
                fontSize: 7,
                color: mutedColor,
                align: 'right',
              });
            }
            
            const codeLines = block.code.split('\n');
            // Dynamic height based on line count, maxing out at ~3.5 inches (about 20 lines) to prevent overflow
            // If it's huge, we might need to split it, but for now let's just show more.
            const codeHeight = Math.min(codeLines.length * 0.17 + 0.15, 3.5);
            yPos = checkAndAddPage(yPos, codeHeight);
            
            // Code block with rounded corners effect
            pptSlide.addShape('rect', {
              x: 0.4,
              y: yPos - 0.05,
              w: 9.2,
              h: codeHeight + 0.1,
              fill: { color: cardBgColor },
              line: { color: borderColor, width: 0.5 },
            });
            
            pptSlide.addText(codeLines.join('\n'), {
              x: 0.5,
              y: yPos,
              w: 9.0,
              h: codeHeight,
              fontSize: 8,
              fontFace: 'Courier New',
              color: textColor,
              valign: 'top',
            });
            yPos += codeHeight + 0.15;
          }
        }

        addFooter(pptSlide);
        setProgress(((i + 1) / slidesToExport.length) * 100);
      }

      // Generate filename
      const deckSlug = slugify(deckTitle) || 'deck';
      const filename = selectedPreset.range === 'current'
        ? `slide-${currentSlideIndex + 1}-${slides[currentSlideIndex].shortTitle.toLowerCase().replace(/\s+/g, '-')}`
        : selectedPreset.range === 'range'
        ? `slides-${selectedPreset.rangeStart}-to-${selectedPreset.rangeEnd}`
        : `${deckSlug}-complete`;

      await pptx.writeFile({ fileName: `${filename}.pptx` });
      setExportComplete(true);

      setTimeout(() => {
        setExportComplete(false);
        onClose();
      }, 2000);

    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    setProgress(0);
    setExportComplete(false);

    try {
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const maxY = pageHeight - 15;

      const slidesToExport = getSlidesToExport(selectedPreset);

      // Add title page if exporting all slides
      if (selectedPreset.range === 'all') {
        pdf.setFillColor(26, 29, 35);
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');
        
        // Decorative line
        pdf.setDrawColor(74, 157, 156);
        pdf.setLineWidth(1);
        pdf.line(margin, pageHeight / 2 + 5, pageWidth - margin, pageHeight / 2 + 5);
        
        // Title
        pdf.setFontSize(32);
        pdf.setTextColor(244, 241, 234);
        pdf.text(deckTitle, pageWidth / 2, pageHeight / 2 - 15, { align: 'center' });
        
        // Subtitle
        pdf.setFontSize(16);
        pdf.setTextColor(74, 157, 156);
        pdf.text(deckSubtitle || 'JSON → PPTX / PDF Export', pageWidth / 2, pageHeight / 2 + 15, { align: 'center' });
        
        // Info
        pdf.setFontSize(11);
        pdf.setTextColor(128, 128, 128);
        pdf.text(`${slides.length} Slides • Exported from JSON`, pageWidth / 2, pageHeight / 2 + 30, { align: 'center' });
        
        // Footer
        pdf.setFontSize(8);
        pdf.text(selectedPreset.customFooter, pageWidth / 2, pageHeight - 10, { align: 'center' });
      }

      for (let i = 0; i < slidesToExport.length; i++) {
        const slideIndex = slidesToExport[i];
        const slide = slides[slideIndex];

        if (i > 0 || selectedPreset.range === 'all') {
          pdf.addPage();
        }

        let pageNum = 1;

        const addBackground = () => {
          pdf.setFillColor(26, 29, 35);
          pdf.rect(0, 0, pageWidth, pageHeight, 'F');
        };

        const addHeader = (isFirstPage: boolean) => {
          // Top border line
          pdf.setDrawColor(58, 63, 74);
          pdf.setLineWidth(0.5);
          pdf.line(margin, 5, pageWidth - margin, 5);
          
          pdf.setFontSize(10);
          pdf.setTextColor(128, 128, 128);
          pdf.text(`Slide ${slideIndex + 1} / ${slides.length}${pageNum > 1 ? ` (${pageNum})` : ''}`, margin, margin);
          
          // Category badge
          const categoryText = slide.category.replace('-', ' ').toUpperCase();
          const categoryWidth = pdf.getTextWidth(categoryText) + 6;
          pdf.setFillColor(42, 53, 64);
          pdf.setDrawColor(74, 157, 156);
          pdf.roundedRect(pageWidth - margin - categoryWidth, margin - 4, categoryWidth, 6, 1, 1, 'FD');
          pdf.setTextColor(74, 157, 156);
          pdf.setFontSize(8);
          pdf.text(categoryText, pageWidth - margin - categoryWidth / 2, margin, { align: 'center' });

          if (isFirstPage) {
            pdf.setFontSize(22);
            pdf.setTextColor(244, 241, 234);
            pdf.text(slide.title, margin, margin + 12);
          } else {
            pdf.setFontSize(16);
            pdf.setTextColor(244, 241, 234);
            pdf.text(`${slide.title} (continued)`, margin, margin + 12);
          }
        };

        const addFooter = () => {
          // Bottom border line
          pdf.setDrawColor(58, 63, 74);
          pdf.setLineWidth(0.3);
          pdf.line(margin, pageHeight - 8, pageWidth - margin, pageHeight - 8);
          
          pdf.setFontSize(8);
          pdf.setTextColor(100, 100, 100);
          pdf.text(selectedPreset.customFooter, pageWidth / 2, pageHeight - 5, { align: 'center' });
        };

        const checkAndAddPage = (currentY: number, neededHeight: number): number => {
          if (currentY + neededHeight > maxY) {
            addFooter();
            pdf.addPage();
            pageNum++;
            addBackground();
            addHeader(false);
            return margin + 20;
          }
          return currentY;
        };

        addBackground();
        addHeader(true);

        // Description
        let yPos = margin + 22;
        if (slide.description) {
          pdf.setFontSize(11);
          pdf.setTextColor(160, 160, 160);
          const descLines = pdf.splitTextToSize(slide.description, pageWidth - 2 * margin);
          yPos = checkAndAddPage(yPos, descLines.length * 5);
          pdf.text(descLines, margin, yPos);
          yPos += descLines.length * 5 + 5;
        }

        // Images
        if (slide.images && slide.images.length > 0) {
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(74, 157, 156);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(74, 157, 156);
          pdf.text('Images', margin + 4, yPos);
          yPos += 7;

          for (const img of slide.images) {
            try {
              const imgData = await loadImageWithDimensions(proxyRemoteAsset(img.src));

              const maxWidth = pageWidth - 2 * margin - 10;
              const aspect = imgData.width && imgData.height ? imgData.width / imgData.height : 1;
              const availableHeight = Math.max(20, maxY - yPos - 10);

              let w = maxWidth;
              let h = w / Math.max(0.0001, aspect);
              if (h > availableHeight) {
                h = availableHeight;
                w = h * aspect;
              }

              const captionLines = img.caption ? pdf.splitTextToSize(img.caption, pageWidth - 2 * margin) : [];
              const captionHeight = captionLines.length > 0 ? captionLines.length * 4 + 3 : 0;

              yPos = checkAndAddPage(yPos, h + captionHeight + 6);
              const x = margin + (pageWidth - 2 * margin - w) / 2;

              pdf.addImage(imgData.dataUrl, 'PNG', x, yPos - 2, w, h);
              yPos += h + 3;

              if (captionLines.length > 0) {
                pdf.setFontSize(9);
                pdf.setTextColor(160, 160, 160);
                yPos = checkAndAddPage(yPos, captionHeight);
                pdf.text(captionLines, pageWidth / 2, yPos, { align: 'center' });
                yPos += captionLines.length * 4 + 4;
              } else {
                yPos += 3;
              }
            } catch {
              yPos = checkAndAddPage(yPos, 8);
              pdf.setFontSize(9);
              pdf.setTextColor(160, 160, 160);
              pdf.text('[Image unavailable]', margin + 3, yPos);
              yPos += 6;
            }
          }
        }

        // Charts
        if (slide.charts && slide.charts.length > 0) {
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(74, 157, 156);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(74, 157, 156);
          pdf.text('Charts', margin + 4, yPos);
          yPos += 7;

          const drawBarOrLineChart = (chart: NonNullable<typeof slide.charts>[number]) => {
            const labels = chart.labels ?? [];
            const series = chart.series ?? [];
            if (!labels.length || !series.length) return;

            const chartW = pageWidth - 2 * margin - 10;
            const chartH = 56;

            const x0 = margin + 5;
            const y0 = yPos;

            const padL = 14;
            const padR = 8;
            const padT = 8;
            const padB = 16;

            const plotX = x0 + padL;
            const plotY = y0 + padT;
            const plotW = chartW - padL - padR;
            const plotH = chartH - padT - padB;

            const stacked = Boolean(chart.options?.stacked) && chart.type === 'bar';
            const valuesForScale = stacked
              ? labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
              : series.flatMap((s) => s.values);
            const rawMax = Math.max(...valuesForScale.map((v) => (Number.isFinite(v) ? v : 0)), 0);
            const yMaxChart = chart.options?.yMax ?? (rawMax || 1);
            const safeMax = yMaxChart <= 0 ? 1 : yMaxChart;

            const yToPx = (v: number) => plotY + plotH - (Math.max(0, v) / safeMax) * plotH;

            // background
            pdf.setFillColor(37, 41, 48);
            pdf.setDrawColor(58, 63, 74);
            pdf.roundedRect(x0, y0, chartW, chartH, 2, 2, 'FD');

            // axes
            pdf.setDrawColor(128, 128, 128);
            pdf.setLineWidth(0.5);
            pdf.line(plotX, plotY, plotX, plotY + plotH);
            pdf.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

            // grid
            pdf.setDrawColor(58, 63, 74);
            for (let gi = 0; gi <= 4; gi++) {
              const t = gi / 4;
              const y = plotY + t * plotH;
              pdf.line(plotX, y, plotX + plotW, y);
            }

            // series colors
            const seriesColors = series.map((s, idx) =>
              normalizeHex(s.color, DEFAULT_SERIES_COLORS[idx % DEFAULT_SERIES_COLORS.length])
            );

            // plot
            if (chart.type === 'bar') {
              const groupW = labels.length ? plotW / labels.length : plotW;
              const barW = Math.max(4, groupW * 0.65);
              const perW = barW / Math.max(1, series.length);

              labels.forEach((label, i) => {
                const gx = plotX + i * groupW + (groupW - barW) / 2;
                if (stacked) {
                  let acc = 0;
                  series.forEach((s, si) => {
                    const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                    const y1 = yToPx(acc);
                    acc += v;
                    const y2 = yToPx(acc);
                    const h = Math.max(0, y1 - y2);
                    const { r, g, b } = hexToRgb(seriesColors[si]);
                    pdf.setFillColor(r, g, b);
                    pdf.rect(gx, y2, barW, h, 'F');
                  });
                } else {
                  series.forEach((s, si) => {
                    const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                    const y = yToPx(v);
                    const h = Math.max(0, plotY + plotH - y);
                    const { r, g, b } = hexToRgb(seriesColors[si]);
                    pdf.setFillColor(r, g, b);
                    pdf.rect(gx + si * perW, y, perW - 1, h, 'F');
                  });
                }

                pdf.setFontSize(8);
                pdf.setTextColor(160, 160, 160);
                const short = label.length > 10 ? `${label.slice(0, 9)}…` : label;
                pdf.text(short, gx + barW / 2, plotY + plotH + 10, { align: 'center' });
              });
            } else {
              series.forEach((s, si) => {
                const { r, g, b } = hexToRgb(seriesColors[si]);
                pdf.setDrawColor(r, g, b);
                pdf.setLineWidth(1.5);

                const points = labels.map((_, i) => {
                  const x = plotX + (labels.length > 1 ? (i / (labels.length - 1)) * plotW : plotW / 2);
                  const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                  const y = yToPx(v);
                  return { x, y };
                });

                for (let i = 0; i < points.length - 1; i++) {
                  pdf.line(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
                }

                points.forEach((p) => {
                  pdf.setFillColor(r, g, b);
                  pdf.circle(p.x, p.y, 1.6, 'F');
                });
              });

              pdf.setFontSize(8);
              pdf.setTextColor(160, 160, 160);
              labels.forEach((label, i) => {
                const x = plotX + (labels.length > 1 ? (i / (labels.length - 1)) * plotW : plotW / 2);
                const short = label.length > 10 ? `${label.slice(0, 9)}…` : label;
                pdf.text(short, x, plotY + plotH + 10, { align: 'center' });
              });
            }

            // legend
            const showLegend = chart.options?.showLegend ?? series.length > 1;
            if (showLegend) {
              let lx = x0 + 6;
              const ly = y0 + chartH - 4;
              pdf.setFontSize(8);
              for (let si = 0; si < series.length; si++) {
                const name = series[si].name ?? `Series ${si + 1}`;
                const { r, g, b } = hexToRgb(seriesColors[si]);
                pdf.setFillColor(r, g, b);
                pdf.rect(lx, ly - 3, 3, 3, 'F');
                pdf.setTextColor(160, 160, 160);
                pdf.text(name, lx + 5, ly);
                lx += 5 + pdf.getTextWidth(name) + 10;
              }
            }

            yPos += chartH + 8;
          };

          for (const chart of slide.charts) {
            if (chart.title) {
              pdf.setFontSize(10);
              pdf.setTextColor(200, 200, 200);
              yPos = checkAndAddPage(yPos, 8);
              pdf.text(chart.title, margin + 3, yPos);
              yPos += 5;
            }

            yPos = checkAndAddPage(yPos, 70);
            drawBarOrLineChart(chart);
            yPos += 2;
          }
        }

        // Diagrams / infographics
        if (slide.diagrams && slide.diagrams.length > 0) {
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(74, 157, 156);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(74, 157, 156);
          pdf.text('Diagrams', margin + 4, yPos);
          yPos += 7;

          const drawArrow = (x1: number, y1: number, x2: number, y2: number) => {
            pdf.setDrawColor(128, 128, 128);
            pdf.setLineWidth(0.6);
            pdf.line(x1, y1, x2, y2);

            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const ux = dx / len;
            const uy = dy / len;
            const size = 2.2;
            const px = -uy;
            const py = ux;
            const ax = x2 - ux * size;
            const ay = y2 - uy * size;
            pdf.setFillColor(128, 128, 128);
            pdf.triangle(x2, y2, ax + px * size * 0.6, ay + py * size * 0.6, ax - px * size * 0.6, ay - py * size * 0.6, 'F');
          };

          for (const diagram of slide.diagrams) {
            if (diagram.type !== 'flowchart' || !diagram.nodes?.length) {
              pdf.setFontSize(9);
              pdf.setTextColor(160, 160, 160);
              yPos = checkAndAddPage(yPos, 8);
              pdf.text(`Diagram type "${diagram.type}" is not supported yet.`, margin + 3, yPos);
              yPos += 6;
              continue;
            }

            const nodes = diagram.nodes;
            const edges = diagram.edges ?? [];

            const regionW = pageWidth - 2 * margin - 10;
            const regionH = 56;
            yPos = checkAndAddPage(yPos, regionH + 10);

            const x0 = margin + 5;
            const y0 = yPos;

            pdf.setFillColor(37, 41, 48);
            pdf.setDrawColor(58, 63, 74);
            pdf.roundedRect(x0, y0, regionW, regionH, 2, 2, 'FD');

            const nodeW = 28;
            const nodeH = 12;
            const pad = 8;

            const xs = nodes.map((n) => n.x);
            const ys = nodes.map((n) => n.y);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxYd = Math.max(...ys);
            const spanX = Math.max(1, maxX - minX);
            const spanY = Math.max(1, maxYd - minY);

            const toX = (x: number) => x0 + pad + ((x - minX) / spanX) * (regionW - pad * 2 - nodeW);
            const toY = (y: number) => y0 + pad + ((y - minY) / spanY) * (regionH - pad * 2 - nodeH);

            const byId = new Map(nodes.map((n) => [n.id, n]));
            const center = (id: string) => {
              const n = byId.get(id);
              if (!n) return null;
              const x = toX(n.x);
              const y = toY(n.y);
              return { x, y, cx: x + nodeW / 2, cy: y + nodeH / 2 };
            };

            // edges first
            for (const edge of edges) {
              const from = center(edge.from);
              const to = center(edge.to);
              if (!from || !to) continue;
              drawArrow(from.cx, from.cy, to.cx, to.cy);

              if (edge.label) {
                const mx = (from.cx + to.cx) / 2;
                const my = (from.cy + to.cy) / 2;
                pdf.setFillColor(26, 29, 35);
                pdf.setDrawColor(58, 63, 74);
                pdf.roundedRect(mx - 10, my - 4, 20, 7, 2, 2, 'FD');
                pdf.setFontSize(7);
                pdf.setTextColor(220, 220, 220);
                pdf.text(edge.label, mx, my + 1.8, { align: 'center' });
              }
            }

            // nodes
            for (const node of nodes) {
              const x = toX(node.x);
              const y = toY(node.y);
              const strokeHex = node.type === 'decision' ? 'd97642' : node.type === 'data' ? '4a9d9c' : '3a3f4a';
              const fillHex =
                node.type === 'decision'
                  ? '2f2a40'
                  : node.type === 'data'
                    ? '25303a'
                    : node.type === 'start' || node.type === 'end'
                      ? '2a3540'
                      : '252930';

              const stroke = hexToRgb(strokeHex);
              const fill = hexToRgb(fillHex);

              pdf.setFillColor(fill.r, fill.g, fill.b);
              pdf.setDrawColor(stroke.r, stroke.g, stroke.b);
              pdf.roundedRect(x, y, nodeW, nodeH, 2, 2, 'FD');

              pdf.setFontSize(7.5);
              pdf.setTextColor(244, 241, 234);
              pdf.text(node.label, x + nodeW / 2, y + 7.2, { align: 'center' });
            }

            yPos += regionH + 8;
          }
        }

        // Equations
        if (slide.equations && slide.equations.length > 0) {
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(74, 157, 156);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(74, 157, 156);
          pdf.text('Equations', margin + 4, yPos);
          yPos += 7;

          for (const eq of slide.equations) {
            yPos = checkAndAddPage(yPos, 12);
            
            if (eq.label) {
              pdf.setFontSize(10);
              pdf.setTextColor(200, 200, 200);
              pdf.text(`• ${eq.label}`, margin + 3, yPos);
              yPos += 5;
            }
            
            // Display LaTeX formula as image with actual dimensions
            if (eq.latex) {
              try {
                const imageUrl = getLatexImageUrl(eq.latex);
                const imgData = await loadImageWithDimensions(imageUrl);
                
                // Convert to mm (150 DPI, 1 inch = 25.4mm)
                let imgWidth = (imgData.width / 150) * 25.4;
                let imgHeight = (imgData.height / 150) * 25.4;
                
                // Scale down if too wide
                const maxWidth = pageWidth - 2 * margin - 20;
                if (imgWidth > maxWidth) {
                  const scale = maxWidth / imgWidth;
                  imgWidth = maxWidth;
                  imgHeight = imgHeight * scale;
                }
                
                yPos = checkAndAddPage(yPos, imgHeight + 5);
                
                // Center the image
                const imgX = margin + (pageWidth - 2 * margin - imgWidth) / 2;
                pdf.addImage(imgData.dataUrl, 'PNG', imgX, yPos - 2, imgWidth, imgHeight);
                yPos += imgHeight + 5;
              } catch {
                // Fallback to text
                pdf.setFontSize(9);
                pdf.setTextColor(220, 220, 220);
                
                const readableMath = latexToReadable(eq.latex);
                const mathLines = pdf.splitTextToSize(readableMath, pageWidth - 2 * margin - 10);
                yPos = checkAndAddPage(yPos, mathLines.length * 4 + 2);
                
                pdf.setFillColor(37, 41, 48);
                pdf.rect(margin + 3, yPos - 3, pageWidth - 2 * margin - 6, mathLines.length * 4 + 4, 'F');
                
                pdf.text(mathLines, margin + 5, yPos);
                yPos += mathLines.length * 4 + 5;
              }
            }
          }
        }

        // Key points (bullets + annotations)
        const keyPoints = [
          ...(slide.bullets?.map((text) => ({ text, highlight: false })) ?? []),
          ...(slide.annotations ?? []),
        ];

        if (keyPoints.length > 0) {
          yPos += 3;
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(217, 118, 66);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(217, 118, 66);
          pdf.text('Key Points', margin + 4, yPos);
          yPos += 7;

          for (const annotation of keyPoints) {
            pdf.setFontSize(10);
            pdf.setTextColor(annotation.highlight ? 217 : 160, annotation.highlight ? 118 : 160, annotation.highlight ? 66 : 160);
            // Apply both inline math conversion and LaTeX readable conversion
            const cleanText = convertInlineMath(latexToReadable(annotation.text));
            const annotLines = pdf.splitTextToSize(`${annotation.highlight ? '★ ' : '• '}${cleanText}`, pageWidth - 2 * margin - 10);
            yPos = checkAndAddPage(yPos, annotLines.length * 5);
            pdf.text(annotLines, margin + 3, yPos);
            yPos += annotLines.length * 5 + 2;
          }
        }

        // Code blocks
        if (slide.codeBlocks && slide.codeBlocks.length > 0) {
          yPos += 3;
          yPos = checkAndAddPage(yPos, 10);
          // Section indicator
          pdf.setFillColor(74, 157, 156);
          pdf.rect(margin, yPos - 3, 2, 4, 'F');
          pdf.setFontSize(11);
          pdf.setTextColor(74, 157, 156);
          pdf.text('Implementation', margin + 4, yPos);
          yPos += 7;

          for (const block of slide.codeBlocks) {
            // Code block background
            const codeLines = block.code.split('\n');
            // Calculate height based on all lines, with a max limit per page if needed, 
            // but for PDF we can let it flow or just take what's needed.
            // Let's use a reasonable font size and line height.
            const lineHeight = 4;
            const codeHeight = codeLines.length * lineHeight + 6;
            
            yPos = checkAndAddPage(yPos, codeHeight);
            
            pdf.setFillColor(37, 41, 48);
            pdf.setDrawColor(58, 63, 74);
            pdf.roundedRect(margin + 2, yPos - 3, pageWidth - 2 * margin - 4, codeHeight, 2, 2, 'FD');
            
            // Language label
            if (block.language) {
              pdf.setFontSize(7);
              pdf.setTextColor(128, 128, 128);
              pdf.text(block.language.toUpperCase(), pageWidth - margin - 5, yPos, { align: 'right' });
            }
            
            pdf.setFontSize(8);
            pdf.setTextColor(180, 180, 180);
            for (const line of codeLines) {
              // Remove truncation, let it wrap if really long, or just print it.
              // jsPDF text() doesn't auto-wrap unless we use splitTextToSize, 
              // but for code we usually want it to stay on one line or scroll. 
              // In PDF we can't scroll. Let's just print it. 
              // If it's too long, it will clip, which is better than arbitrary ...
              // Or we can try to wrap.
              pdf.text(line, margin + 5, yPos);
              yPos += lineHeight;
            }
            
            yPos += 3;
          }
        }

        addFooter();
        setProgress(((i + 1) / slidesToExport.length) * 100);
      }

      // Save the PDF
      const deckSlug = slugify(deckTitle) || 'deck';
      const filename = selectedPreset.range === 'current'
        ? `slide-${currentSlideIndex + 1}-${slides[currentSlideIndex].shortTitle.toLowerCase().replace(/\s+/g, '-')}.pdf`
        : selectedPreset.range === 'range'
        ? `slides-${selectedPreset.rangeStart}-to-${selectedPreset.rangeEnd}.pdf`
        : `${deckSlug}-complete.pdf`;

      pdf.save(filename);
      setExportComplete(true);

      setTimeout(() => {
        setExportComplete(false);
        onClose();
      }, 2000);

    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExport = () => {
    if (selectedPreset.format === 'pptx') {
      handleExportPPTX();
    } else {
      handleExportPDF();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="w-full max-w-4xl h-[600px] bg-card border border-border rounded-xl shadow-2xl flex overflow-hidden pointer-events-auto">
              
              {/* Sidebar - Presets List */}
              <div className="w-64 bg-secondary/20 border-r border-border flex flex-col">
                <div className="p-4 border-b border-border/50 flex items-center justify-between">
                  <h3 className="font-semibold text-foreground">Export Tasks</h3>
                  <button 
                    onClick={addPreset}
                    className="p-1.5 rounded-md hover:bg-secondary text-primary transition-colors"
                    title="Add new export task"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {presets.map(preset => (
                    <button
                      key={preset.id}
                      onClick={() => setSelectedPresetId(preset.id)}
                      className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-all ${
                        selectedPresetId === preset.id 
                          ? 'bg-primary/10 border border-primary/20' 
                          : 'hover:bg-secondary/50 border border-transparent'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium break-words ${selectedPresetId === preset.id ? 'text-primary' : 'text-foreground'}`}>
                          {preset.name}
                        </p>
                        <p className="text-xs text-muted-foreground break-words">
                          {preset.format.toUpperCase()} • {preset.range === 'all' ? 'All Slides' : preset.range === 'current' ? 'Current Slide' : 'Custom Range'}
                        </p>
                      </div>
                      {presets.length > 1 && (
                        <div 
                          onClick={(e) => removePreset(preset.id, e)}
                          className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Main Content - Settings */}
              <div className="flex-1 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                      <Settings className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-foreground">
                        Configure Export
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Customize your presentation output
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={onClose}
                    disabled={isExporting}
                    className="p-2 rounded-lg hover:bg-secondary transition-colors disabled:opacity-50"
                  >
                    <X className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>

                {/* Settings Form */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  
                  {/* Task Name */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Task Name</label>
                    <input
                      type="text"
                      value={selectedPreset.name}
                      onChange={(e) => updatePreset({ name: e.target.value })}
                      className="w-full px-3 py-2 bg-secondary/30 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  {/* Format Selection */}
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-foreground">
                      Export Format
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => updatePreset({ format: 'pptx' })}
                        className={`flex items-center gap-3 p-4 rounded-lg border transition-all ${
                          selectedPreset.format === 'pptx'
                            ? 'border-primary bg-primary/10'
                            : 'border-border/50 hover:bg-secondary/30'
                        }`}
                      >
                        <Presentation className={`w-6 h-6 ${selectedPreset.format === 'pptx' ? 'text-primary' : 'text-muted-foreground'}`} />
                        <div className="text-left">
                          <p className={`text-sm font-medium ${selectedPreset.format === 'pptx' ? 'text-primary' : 'text-foreground'}`}>
                            PowerPoint
                          </p>
                          <p className="text-xs text-muted-foreground">.pptx</p>
                        </div>
                      </button>
                      <button
                        onClick={() => updatePreset({ format: 'pdf' })}
                        className={`flex items-center gap-3 p-4 rounded-lg border transition-all ${
                          selectedPreset.format === 'pdf'
                            ? 'border-primary bg-primary/10'
                            : 'border-border/50 hover:bg-secondary/30'
                        }`}
                      >
                        <FileText className={`w-6 h-6 ${selectedPreset.format === 'pdf' ? 'text-primary' : 'text-muted-foreground'}`} />
                        <div className="text-left">
                          <p className={`text-sm font-medium ${selectedPreset.format === 'pdf' ? 'text-primary' : 'text-foreground'}`}>
                            PDF
                          </p>
                          <p className="text-xs text-muted-foreground">.pdf</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Slides Selection */}
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-foreground">
                      Slides to Export
                    </label>
                    
                    <div className="space-y-2">
                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:bg-secondary/30 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="exportOption"
                          checked={selectedPreset.range === 'current'}
                          onChange={() => updatePreset({ range: 'current' })}
                          className="w-4 h-4 text-primary"
                        />
                        <div>
                          <p className="text-sm font-medium text-foreground">Current Slide</p>
                          <p className="text-xs text-muted-foreground">
                            Export slide {currentSlideIndex + 1}: {slides[currentSlideIndex].shortTitle}
                          </p>
                        </div>
                      </label>

                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:bg-secondary/30 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="exportOption"
                          checked={selectedPreset.range === 'all'}
                          onChange={() => updatePreset({ range: 'all' })}
                          className="w-4 h-4 text-primary"
                        />
                        <div>
                          <p className="text-sm font-medium text-foreground">All Slides</p>
                          <p className="text-xs text-muted-foreground">
                            Export all {slides.length} slides
                          </p>
                        </div>
                      </label>

                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:bg-secondary/30 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="exportOption"
                          checked={selectedPreset.range === 'range'}
                          onChange={() => updatePreset({ range: 'range' })}
                          className="w-4 h-4 text-primary"
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-foreground">Custom Range</p>
                          <div className="flex items-center gap-2 mt-2">
                            <input
                              type="number"
                              min={1}
                              max={slides.length}
                              value={selectedPreset.rangeStart}
                              onChange={(e) => updatePreset({ rangeStart: Math.max(1, Math.min(slides.length, parseInt(e.target.value) || 1)) })}
                              disabled={selectedPreset.range !== 'range'}
                              className="w-16 px-2 py-1 text-sm bg-secondary border border-border rounded text-foreground disabled:opacity-50"
                            />
                            <span className="text-xs text-muted-foreground">to</span>
                            <input
                              type="number"
                              min={1}
                              max={slides.length}
                              value={selectedPreset.rangeEnd}
                              onChange={(e) => updatePreset({ rangeEnd: Math.max(1, Math.min(slides.length, parseInt(e.target.value) || slides.length)) })}
                              disabled={selectedPreset.range !== 'range'}
                              className="w-16 px-2 py-1 text-sm bg-secondary border border-border rounded text-foreground disabled:opacity-50"
                            />
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Custom Footer */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Footer Text</label>
                    <input
                      type="text"
                      value={selectedPreset.customFooter}
                      onChange={(e) => updatePreset({ customFooter: e.target.value })}
                      placeholder="Text to appear at the bottom of each slide"
                      className="w-full px-3 py-2 bg-secondary/30 border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <p className="text-xs text-muted-foreground">
                      This text will appear at the bottom of every exported slide.
                    </p>
                  </div>

                  {/* Progress bar */}
                  {isExporting && (
                    <div className="space-y-2 pt-4">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Generating {selectedPreset.format.toUpperCase()}...</span>
                        <span>{Math.round(progress)}%</span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-primary"
                          initial={{ width: 0 }}
                          animate={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Export complete message */}
                  {exportComplete && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2 p-3 bg-green-500/20 border border-green-500/30 rounded-lg"
                    >
                      <Check className="w-5 h-5 text-green-400" />
                      <span className="text-sm text-green-400">
                        {selectedPreset.format.toUpperCase()} exported successfully!
                      </span>
                    </motion.div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="px-6 py-4 bg-secondary/30 border-t border-border/30 flex items-center justify-end gap-3 flex-shrink-0">
                  <button
                    onClick={onClose}
                    disabled={isExporting}
                    className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleExport}
                    disabled={isExporting || exportComplete}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {isExporting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Exporting...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download {selectedPreset.format.toUpperCase()}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
