import { motion } from 'framer-motion';
import { useState } from 'react';

interface FlowNode {
  id: string;
  label: string;
  description: string;
  x: number;
  y: number;
  type: 'start' | 'process' | 'decision' | 'end';
}

interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

const algorithmNodes: FlowNode[] = [
  { id: 'input', label: 'Input', description: 'ψᵏ, Eᵏ, Vᵏ = ∂ₖE', x: 50, y: 20, type: 'start' },
  { id: 'opt-half1', label: 'Optical Half-Step', description: 'ψ⁽¹⁾ = exp(Lh/2)ψᵏ via FFT', x: 50, y: 80, type: 'process' },
  { id: 'fft-e', label: 'FFT', description: 'Compute Êᵏ, V̂ᵏ, ωₗ, Ωₗ', x: 50, y: 140, type: 'process' },
  { id: 'nonlin', label: 'Nonlinear Forcing', description: 'N = ∂ₜₜ(μE² + σ|ψ|²)', x: 50, y: 200, type: 'process' },
  { id: 'predictor', label: 'THz Predictor', description: 'Trigonometric step with N̂ᵏ', x: 50, y: 260, type: 'process' },
  { id: 'recompute', label: 'Recompute N', description: 'N̂ᵖʳᵉᵈ from Eᵖʳᵉᵈ', x: 50, y: 320, type: 'process' },
  { id: 'corrector', label: 'THz Corrector', description: 'Step with ½(N̂ᵏ + N̂ᵖʳᵉᵈ)', x: 50, y: 380, type: 'process' },
  { id: 'opt-nonlin', label: 'Optical Nonlinear', description: 'ψ⁽²⁾ = exp(-iαEᵏ⁺¹h)ψ⁽¹⁾', x: 50, y: 440, type: 'process' },
  { id: 'opt-half2', label: 'Optical Half-Step', description: 'ψᵏ⁺¹ = exp(Lh/2)ψ⁽²⁾', x: 50, y: 500, type: 'process' },
  { id: 'output', label: 'Output', description: 'ψᵏ⁺¹, Eᵏ⁺¹, Vᵏ⁺¹', x: 50, y: 560, type: 'end' },
];

export function FlowDiagram() {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const getNodeColor = (type: FlowNode['type']) => {
    switch (type) {
      case 'start':
        return 'bg-green-500/20 border-green-500/50 text-green-400';
      case 'end':
        return 'bg-red-500/20 border-red-500/50 text-red-400';
      case 'decision':
        return 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400';
      default:
        return 'bg-primary/20 border-primary/50 text-primary';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-[#252930] rounded-lg border border-border/50 p-6"
    >
      <h3 className="text-sm font-semibold text-foreground mb-4">
        Algorithm Flow: One z-Step
      </h3>

      <div className="relative" style={{ height: '600px' }}>
        {/* Connection lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {algorithmNodes.slice(0, -1).map((node, i) => {
            const nextNode = algorithmNodes[i + 1];
            return (
              <motion.line
                key={`${node.id}-${nextNode.id}`}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: i * 0.1, duration: 0.3 }}
                x1="50%"
                y1={`${node.y + 30}px`}
                x2="50%"
                y2={`${nextNode.y}px`}
                stroke="hsl(var(--primary) / 0.3)"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            );
          })}
        </svg>

        {/* Nodes */}
        {algorithmNodes.map((node, index) => (
          <motion.div
            key={node.id}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="absolute left-1/2 -translate-x-1/2"
            style={{ top: `${node.y}px` }}
            onMouseEnter={() => setHoveredNode(node.id)}
            onMouseLeave={() => setHoveredNode(null)}
          >
            <div
              className={`px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer transition-all ${getNodeColor(
                node.type
              )} ${hoveredNode === node.id ? 'scale-105 shadow-lg' : ''}`}
            >
              {node.label}
            </div>

            {/* Tooltip */}
            {hoveredNode === node.id && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="absolute left-full ml-4 top-1/2 -translate-y-1/2 px-3 py-2 bg-card border border-border rounded-lg shadow-xl whitespace-nowrap z-10"
              >
                <p className="text-xs text-muted-foreground">{node.description}</p>
              </motion.div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-green-500/20 border border-green-500/50" />
          <span className="text-muted-foreground">Input</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-primary/20 border border-primary/50" />
          <span className="text-muted-foreground">Process</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded bg-red-500/20 border border-red-500/50" />
          <span className="text-muted-foreground">Output</span>
        </div>
      </div>
    </motion.div>
  );
}
