import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { motion, AnimatePresence } from 'framer-motion';
import { EquationBlock } from './types';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface EquationRendererProps {
  equation: EquationBlock;
  index: number;
}

export function EquationRenderer({ equation, index }: EquationRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showDerivation, setShowDerivation] = useState(false);

  useEffect(() => {
    if (containerRef.current) {
      try {
        // Pre-process LaTeX to fix common issues
        const cleanLatex = equation.latex
          .replace(/∂/g, '\\partial')
          .replace(/(?<!\\)\*/g, '\\cdot');

        katex.render(cleanLatex, containerRef.current, {
          displayMode: true,
          throwOnError: false,
          trust: true,
          strict: false,
        });
      } catch (error) {
        console.error('KaTeX rendering error:', error);
        containerRef.current.textContent = equation.latex;
      }
    }
  }, [equation.latex]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4, ease: 'easeOut' }}
      className="group"
    >
      <div className="relative bg-[#252930] rounded-lg p-6 border border-border/50 shadow-lg hover:shadow-xl transition-shadow duration-300">
        {/* Label */}
        {equation.label && (
          <div className="absolute -top-3 left-4 px-3 py-1 bg-primary/20 text-primary text-xs font-medium rounded-full border border-primary/30">
            {equation.label}
          </div>
        )}

        {/* Equation */}
        <div
          ref={containerRef}
          className="text-foreground overflow-x-auto py-2 katex-display"
        />

        {/* Derivation toggle */}
        {equation.derivationSteps && equation.derivationSteps.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border/30">
            <button
              onClick={() => setShowDerivation(!showDerivation)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {showDerivation ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
              {showDerivation ? 'Hide details' : 'Show derivation details'}
            </button>

            <AnimatePresence>
              {showDerivation && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <ul className="mt-4 space-y-2">
                    {equation.derivationSteps.map((step, i) => (
                      <motion.li
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex items-start gap-3 text-sm text-muted-foreground"
                      >
                        <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center mt-0.5">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.div>
  );
}
