import { motion } from 'framer-motion';
import { SlideContent, Category } from './types';
import { 
  BookOpen,
  Cpu,
  Code,
  Terminal,
  ChevronLeft,
  ChevronRight,
  Check
} from 'lucide-react';

interface NavigationBarProps {
  currentSlideIndex: number;
  onSlideChange: (index: number) => void;
  slides: SlideContent[];
  categories: Category[];
}

const iconMap: Record<string, React.ReactNode> = {
  'book-open': <BookOpen className="w-4 h-4" />,
  cpu: <Cpu className="w-4 h-4" />,
  code: <Code className="w-4 h-4" />,
  terminal: <Terminal className="w-4 h-4" />,
};

export function NavigationBar({ currentSlideIndex, onSlideChange, slides, categories }: NavigationBarProps) {
  const currentSlide = slides[currentSlideIndex];

  const handlePrevious = () => {
    if (currentSlideIndex > 0) {
      onSlideChange(currentSlideIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentSlideIndex < slides.length - 1) {
      onSlideChange(currentSlideIndex + 1);
    }
  };
  
  // Linear slide list with interspersed category headers
  const renderNavigationItems = () => {
    const items: React.ReactNode[] = [];
    let lastCategoryId = '';

    slides.forEach((slide, index) => {
      // Check if we need to insert a category header
      if (slide.category !== lastCategoryId) {
        const category = categories.find(c => c.id === slide.category);
        if (category) {
          items.push(
            <div key={`cat-${category.id}-${index}`} className="flex items-center gap-2 px-4 py-2 mt-2 text-xs font-medium text-muted-foreground uppercase tracking-wider sticky top-0 bg-[#1a1d23] z-10">
              {iconMap[category.icon]}
              <span>{category.label}</span>
            </div>
          );
        }
        lastCategoryId = slide.category;
      }

      const isActive = index === currentSlideIndex;
      const isCompleted = index < currentSlideIndex;

      items.push(
        <div key={slide.id} className="px-2 mb-1">
          <button
            onClick={() => onSlideChange(index)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-sm transition-all duration-200 ${
              isActive
                ? 'bg-primary/20 text-primary border border-primary/30'
                : isCompleted
                ? 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                : 'text-muted-foreground/70 hover:bg-secondary/30 hover:text-muted-foreground'
            }`}
          >
            <div
              className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : isCompleted
                  ? 'bg-primary/30 text-primary'
                  : 'bg-secondary text-muted-foreground'
              }`}
            >
              {isCompleted ? (
                <Check className="w-3 h-3" />
              ) : (
                index + 1
              )}
            </div>
            <span className="break-words text-left leading-tight">{slide.shortTitle}</span>
          </button>
        </div>
      );
    });

    return items;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Progress indicator */}
      <div className="px-4 py-3 border-b border-border/30">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span>Progress</span>
          <span>{currentSlideIndex + 1} / {slides.length}</span>
        </div>
        <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${((currentSlideIndex + 1) / slides.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Navigation items */}
      <div className="flex-1 overflow-y-auto py-2 min-h-0">
        {renderNavigationItems()}
      </div>

      {/* Navigation controls */}
      <div className="px-4 py-4 border-t border-border/30">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevious}
            disabled={currentSlideIndex === 0}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-secondary text-foreground hover:bg-secondary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-sm">Previous</span>
          </button>
          <button
            onClick={handleNext}
            disabled={currentSlideIndex === slides.length - 1}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <span className="text-sm">Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-3 text-xs text-center text-muted-foreground">
          Use <kbd className="px-1.5 py-0.5 bg-secondary rounded text-xs">←</kbd>{' '}
          <kbd className="px-1.5 py-0.5 bg-secondary rounded text-xs">→</kbd> arrow keys
        </p>
      </div>
    </div>
  );
}
