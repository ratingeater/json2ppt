import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { CodeBlock } from './types';
import { Play, Pause, RotateCcw, Copy, Check } from 'lucide-react';

interface CodeBlockViewerProps {
  codeBlock: CodeBlock;
}

export function CodeBlockViewer({ codeBlock }: CodeBlockViewerProps) {
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const lines = codeBlock.code.split('\n');

  useEffect(() => {
    if (!isPlaying || !codeBlock.highlightLines) return;

    const highlightLines = codeBlock.highlightLines;
    let currentIndex = 0;

    const interval = setInterval(() => {
      if (currentIndex < highlightLines.length) {
        setActiveLine(highlightLines[currentIndex]);
        currentIndex++;
      } else {
        setIsPlaying(false);
        setActiveLine(null);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [isPlaying, codeBlock.highlightLines]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(codeBlock.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setActiveLine(null);
  };

  const getAnnotation = (lineNum: number) => {
    return codeBlock.annotations?.find((a) => a.line === lineNum);
  };

  const tokenize = (line: string) => {
    const tokens: { type: string; value: string }[] = [];
    
    // Simple tokenizer for Python
    // We use a more robust splitting approach to avoid infinite loops or regex issues
    
    // 1. Handle comments first (rest of line)
    const commentMatch = line.match(/#.*$/);
    let codePart = line;
    let commentPart = '';
    
    if (commentMatch) {
      commentPart = commentMatch[0];
      codePart = line.slice(0, commentMatch.index);
    }
    
    // 2. Split code part by delimiters
    // Capture delimiters: whitespace, punctuation, operators
    const parts = codePart.split(/([()[\]{},:.\s+\-*/%=<>!&|^~]+)/);
    
    parts.forEach(part => {
      if (!part) return;
      
      if (/^\s+$/.test(part)) {
        tokens.push({ type: 'whitespace', value: part });
      } else if (/^""".*"""$|^'''.*'''$|^".*"$|^'.*'$/.test(part)) {
        tokens.push({ type: 'string', value: part });
      } else if (/^(def|return|if|else|elif|for|while|import|from|as|class|with|try|except|finally|raise|yield|lambda|and|or|not|in|is|None|True|False|np)$/.test(part)) {
        tokens.push({ type: 'keyword', value: part });
      } else if (/^\d+\.?\d*$/.test(part)) {
        tokens.push({ type: 'number', value: part });
      } else if (/^[()[\]{},:]$/.test(part)) {
        tokens.push({ type: 'punctuation', value: part });
      } else if (/^[+\-*/%=<>!&|^~.]+$/.test(part)) {
        tokens.push({ type: 'operator', value: part });
      } else if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part)) {
        // Check if it looks like a function call (followed by open paren in original string? Hard to tell here)
        // For now just call it variable or function if it's a known pattern
        tokens.push({ type: 'variable', value: part });
      } else {
        tokens.push({ type: 'text', value: part });
      }
    });
    
    // 3. Add comment if exists
    if (commentPart) {
      tokens.push({ type: 'comment', value: commentPart });
    }

    return tokens;
  };

  const getTokenColor = (type: string) => {
    switch (type) {
      case 'keyword':
        return 'text-purple-400';
      case 'function':
        return 'text-blue-400';
      case 'string':
        return 'text-green-400';
      case 'comment':
        return 'text-gray-500 italic';
      case 'number':
        return 'text-orange-400';
      case 'operator':
        return 'text-pink-400';
      case 'punctuation':
        return 'text-gray-400';
      case 'variable':
        return 'text-cyan-300';
      default:
        return 'text-foreground';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative bg-[#1a1d23] rounded-lg border border-border/50 shadow-xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#252930] border-b border-border/30">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
            <div className="w-3 h-3 rounded-full bg-green-500/80" />
          </div>
          <span className="ml-3 text-xs text-muted-foreground font-mono">
            {codeBlock.language}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {codeBlock.highlightLines && (
            <>
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-1.5 rounded hover:bg-white/10 transition-colors text-muted-foreground hover:text-foreground"
                title={isPlaying ? 'Pause' : 'Step through code'}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={handleReset}
                className="p-1.5 rounded hover:bg-white/10 transition-colors text-muted-foreground hover:text-foreground"
                title="Reset"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={handleCopy}
            className="p-1.5 rounded hover:bg-white/10 transition-colors text-muted-foreground hover:text-foreground"
            title="Copy code"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Code content */}
      <div className="overflow-x-auto">
        <pre className="p-4 text-sm leading-relaxed font-mono whitespace-pre">
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const isActive = activeLine === lineNum;
            const isHighlighted = codeBlock.highlightLines?.includes(lineNum);
            const annotation = getAnnotation(lineNum);
            const tokens = tokenize(line);

            return (
              <div
                key={i}
                className={`flex group relative ${
                  isActive
                    ? 'bg-primary/20 -mx-4 px-4'
                    : isHighlighted
                    ? 'bg-accent/10 -mx-4 px-4'
                    : ''
                } transition-colors duration-200`}
              >
                {/* Line number */}
                <span className="select-none w-10 pr-4 text-right text-muted-foreground/50 flex-shrink-0">
                  {lineNum}
                </span>

                {/* Code */}
                <code className="flex-1">
                  {tokens.map((token, j) => (
                    <span key={j} className={getTokenColor(token.type)}>
                      {token.value}
                    </span>
                  ))}
                </code>

                {/* Annotation tooltip */}
                {annotation && (
                  <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: isActive ? 1 : 0 }}
                    className="absolute right-4 top-0 bottom-0 flex items-center"
                  >
                    <span className="px-3 py-1 bg-primary text-primary-foreground text-xs rounded-full whitespace-nowrap shadow-lg">
                      {annotation.text}
                    </span>
                  </motion.div>
                )}
              </div>
            );
          })}
        </pre>
      </div>
    </motion.div>
  );
}
