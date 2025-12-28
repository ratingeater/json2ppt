import { motion, AnimatePresence } from 'framer-motion';
import { SlideContent as SlideContentType } from './types';
import { EquationRenderer } from './EquationRenderer';
import { CodeBlockViewer } from './CodeBlockViewer';
import { ParameterTable, modelParameters, dispersionParameters, derivedParameters } from './ParameterTable';
import { StabilityChart } from './StabilityChart';
import { FlowDiagram } from './FlowDiagram';
import { ErrorTable } from './ErrorTable';
import { ChartRenderer } from './ChartRenderer';
import { DiagramRenderer } from './DiagramRenderer';
import { Lightbulb, Info } from 'lucide-react';

interface SlideContentProps {
  slide: SlideContentType;
  direction: number;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 50 : -50,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction < 0 ? 50 : -50,
    opacity: 0,
  }),
};

export function SlideContentComponent({ slide, direction }: SlideContentProps) {
  // Determine if this slide should show special components
  const showParameters = slide.id === 'solitary-wave';
  const showStabilityChart = slide.id === 'stability-comparison';
  const showFlowDiagram = slide.id === 'full-algorithm';
  const showErrorTable = slide.id === 'error-table';

  return (
    <AnimatePresence mode="wait" custom={direction}>
      <motion.div
        key={slide.id}
        custom={direction}
        variants={slideVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="h-full overflow-y-auto"
      >
        <div className="max-w-5xl mx-auto px-8 py-8">
          {/* Slide header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="flex items-center gap-3 mb-3">
              <span className="px-3 py-1 bg-primary/20 text-primary text-xs font-medium rounded-full capitalize">
                {slide.category.replace('-', ' ')}
              </span>
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-3">
              {slide.title}
            </h1>
          {slide.description && (
            <p className="text-lg text-muted-foreground leading-relaxed">
              {slide.description}
            </p>
          )}
          </motion.div>

          {/* Bullets */}
          {slide.bullets && slide.bullets.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="mb-8"
            >
              <div className="p-5 rounded-lg border border-border/30 bg-secondary/20">
                <h2 className="text-sm font-semibold text-primary mb-3 uppercase tracking-wide">
                  Key Points
                </h2>
                <ul className="space-y-2">
                  {slide.bullets.map((item, index) => (
                    <li key={`${slide.id}-bullet-${index}`} className="flex items-start gap-3">
                      <span className="mt-2 h-2 w-2 rounded-full bg-primary/80 flex-shrink-0" />
                      <p className="text-sm text-foreground/90 leading-relaxed">{item}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}

          {/* Images */}
          {slide.images && slide.images.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mb-8"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {slide.images.map((img) => (
                  <figure key={img.id} className="rounded-lg border border-border/30 bg-card/30 overflow-hidden">
                    <div className="p-3">
                      <img
                        src={img.src}
                        alt={img.alt ?? img.caption ?? 'Slide image'}
                        loading="lazy"
                        className="w-full max-h-[340px] object-contain rounded-md bg-background"
                      />
                    </div>
                    {img.caption && (
                      <figcaption className="px-4 pb-4 text-xs text-muted-foreground">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </motion.div>
          )}

          {/* Charts */}
          {slide.charts && slide.charts.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28 }}
              className="mb-8 space-y-4"
            >
              {slide.charts.map((chart) => (
                <ChartRenderer key={chart.id} chart={chart} />
              ))}
            </motion.div>
          )}

          {/* Diagrams / infographics */}
          {slide.diagrams && slide.diagrams.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-8 space-y-4"
            >
              {slide.diagrams.map((diagram) => (
                <DiagramRenderer key={diagram.id} diagram={diagram} />
              ))}
            </motion.div>
          )}

          {/* Parameter tables for solitary wave slide */}
          {showParameters && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
              <ParameterTable title="Model Parameters" parameters={modelParameters} />
              <ParameterTable title="Dispersion & Coupling" parameters={dispersionParameters} />
              <ParameterTable title="Derived Soliton Parameters" parameters={derivedParameters} />
            </div>
          )}

          {/* Stability chart for comparison slide */}
          {showStabilityChart && (
            <div className="mb-8">
              <StabilityChart />
            </div>
          )}

          {/* Error table for error analysis slide */}
          {showErrorTable && (
            <div className="mb-8">
              <ErrorTable />
            </div>
          )}

          {/* Flow diagram for algorithm slide */}
          {showFlowDiagram && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              <FlowDiagram />
              <div className="space-y-6">
                {slide.codeBlocks?.map((block) => (
                  <CodeBlockViewer key={block.id} codeBlock={block} />
                ))}
              </div>
            </div>
          )}

          {/* Equations */}
          {slide.equations && slide.equations.length > 0 && (
            <div className="space-y-6 mb-8">
              {slide.equations.map((eq, index) => (
                <EquationRenderer key={eq.id} equation={eq} index={index} />
              ))}
            </div>
          )}

          {/* Code blocks (if not already shown with flow diagram) */}
          {slide.codeBlocks && slide.codeBlocks.length > 0 && !showFlowDiagram && (
            <div className="space-y-6 mb-8">
              {slide.codeBlocks.map((block) => (
                <CodeBlockViewer key={block.id} codeBlock={block} />
              ))}
            </div>
          )}

          {/* Annotations */}
          {slide.annotations && slide.annotations.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="space-y-4"
            >
              {slide.annotations.map((annotation, index) => (
                <motion.div
                  key={annotation.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + index * 0.1 }}
                  className={`flex items-start gap-4 p-4 rounded-lg border ${
                    annotation.highlight
                      ? 'bg-accent/10 border-accent/30'
                      : 'bg-secondary/30 border-border/30'
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                      annotation.highlight
                        ? 'bg-accent/20 text-accent'
                        : 'bg-primary/20 text-primary'
                    }`}
                  >
                    {annotation.highlight ? (
                      <Lightbulb className="w-4 h-4" />
                    ) : (
                      <Info className="w-4 h-4" />
                    )}
                  </div>
                  <p
                    className={`text-sm leading-relaxed ${
                      annotation.highlight
                        ? 'text-foreground font-medium'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {annotation.text.replace(/∂_\{tttt\}/g, '∂ₜₜₜₜ').replace(/∂_\{tt\}/g, '∂ₜₜ')}
                  </p>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
