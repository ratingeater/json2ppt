import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { NavigationBar } from './NavigationBar';
import { SlideContentComponent } from './SlideContent';
import { KeyboardShortcuts } from './KeyboardShortcuts';
import { ExportPDF } from './ExportPDF';
import { slides as defaultSlides, categories as defaultCategories } from './slide-data';
import { SlideContent, Category, DeckMeta } from './types';
import { Menu, X, Bookmark, Download, HelpCircle } from 'lucide-react';

interface AlgorithmViewerProps {
  slides?: SlideContent[];
  categories?: Category[];
  meta?: DeckMeta;
}

const makeAcronym = (text: string) => {
  const letters = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return letters || 'TD';
};

export function AlgorithmViewer({ slides = defaultSlides, categories = defaultCategories, meta }: AlgorithmViewerProps) {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const handleSlideChange = useCallback((newIndex: number) => {
    setDirection(newIndex > currentSlideIndex ? 1 : -1);
    setCurrentSlideIndex(newIndex);
  }, [currentSlideIndex]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          e.preventDefault();
          if (currentSlideIndex < slides.length - 1) {
            handleSlideChange(currentSlideIndex + 1);
          }
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          e.preventDefault();
          if (currentSlideIndex > 0) {
            handleSlideChange(currentSlideIndex - 1);
          }
          break;
        case 'Escape':
          if (showShortcuts) {
            setShowShortcuts(false);
          } else {
            setIsSidebarOpen(false);
          }
          break;
        case 'b':
        case 'B':
          toggleBookmark();
          break;
        case '?':
          setShowShortcuts(true);
          break;
        case 'Home':
          e.preventDefault();
          handleSlideChange(0);
          break;
        case 'End':
          e.preventDefault();
          handleSlideChange(slides.length - 1);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlideIndex, handleSlideChange, showShortcuts]);

  const toggleBookmark = () => {
    setBookmarks((prev) =>
      prev.includes(currentSlideIndex)
        ? prev.filter((i) => i !== currentSlideIndex)
        : [...prev, currentSlideIndex]
    );
  };

  const currentSlide = slides[currentSlideIndex];
  const isBookmarked = bookmarks.includes(currentSlideIndex);
  const deckTitle = meta?.title ?? 'Spectral–Trigonometric';
  const deckSubtitle = meta?.subtitle ?? 'Algorithm Viewer';
  const deckMark = makeAcronym(deckTitle);

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-background noise-bg grid-bg">
      {/* Keyboard shortcuts modal */}
      <KeyboardShortcuts isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />

      {/* Export PDF modal */}
      <ExportPDF isOpen={showExport} onClose={() => setShowExport(false)} currentSlideIndex={currentSlideIndex} slides={slides} meta={meta} />

      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{
          width: isSidebarOpen ? 280 : 0,
          opacity: isSidebarOpen ? 1 : 0,
        }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="h-full bg-card border-r border-border/50 flex-shrink-0 overflow-hidden"
      >
        <div className="h-full w-[280px] flex flex-col">
          {/* Sidebar header */}
          <div className="px-4 py-4 border-b border-border/30 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center border border-primary/20">
                <span className="text-primary font-bold text-lg">{deckMark}</span>
              </div>
              <div>
                <h2 className="font-semibold text-sm text-foreground">
                  {deckTitle}
                </h2>
                <p className="text-xs text-muted-foreground">{deckSubtitle}</p>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <NavigationBar
              currentSlideIndex={currentSlideIndex}
              onSlideChange={handleSlideChange}
              slides={slides}
              categories={categories}
            />
          </div>
        </div>
      </motion.aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-border/30 bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-lg hover:bg-secondary transition-colors"
              title={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {isSidebarOpen ? (
                <X className="w-5 h-5 text-muted-foreground" />
              ) : (
                <Menu className="w-5 h-5 text-muted-foreground" />
              )}
            </button>
            <div className="h-6 w-px bg-border/50" />
            <nav className="flex items-center gap-1 text-sm">
              <span className="text-muted-foreground capitalize">
                {currentSlide.category.replace('-', ' ')}
              </span>
              <span className="text-muted-foreground/50">/</span>
              <span className="text-foreground font-medium">
                {currentSlide.shortTitle}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Bookmarks dropdown */}
            {bookmarks.length > 0 && (
              <div className="relative group">
                <button className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  <Bookmark className="w-5 h-5 text-primary" />
                </button>
                <div className="absolute right-0 top-full mt-2 w-64 bg-card border border-border rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                  <div className="p-2">
                    <p className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase">
                      Bookmarks
                    </p>
                    {bookmarks.map((index) => (
                      <button
                        key={index}
                        onClick={() => handleSlideChange(index)}
                        className="w-full px-3 py-2 text-sm text-left hover:bg-secondary rounded-md transition-colors"
                      >
                        {slides[index].shortTitle}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={toggleBookmark}
              className={`p-2 rounded-lg transition-colors ${
                isBookmarked
                  ? 'bg-primary/20 text-primary'
                  : 'hover:bg-secondary text-muted-foreground'
              }`}
              title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}
            >
              <Bookmark
                className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`}
              />
            </button>

            <button
              onClick={() => setShowShortcuts(true)}
              className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
              title="Keyboard shortcuts"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            <button
              onClick={() => setShowExport(true)}
              className="p-2 rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
              title="Export PDF"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Slide content */}
        <div className="flex-1 overflow-hidden relative">
          <SlideContentComponent slide={currentSlide} direction={direction} />
        </div>

        {/* Bottom progress bar */}
        <div className="h-1 bg-secondary">
          <motion.div
            className="h-full bg-gradient-to-r from-primary to-accent"
            initial={{ width: 0 }}
            animate={{
              width: `${((currentSlideIndex + 1) / slides.length) * 100}%`,
            }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </main>
    </div>
  );
}
