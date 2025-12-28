import { motion } from 'framer-motion';

interface Parameter {
  symbol: string;
  name: string;
  value: string;
  unit?: string;
}

interface ParameterTableProps {
  title: string;
  parameters: Parameter[];
}

export function ParameterTable({ title, parameters }: ParameterTableProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-[#252930] rounded-lg border border-border/50 overflow-hidden"
    >
      <div className="px-4 py-3 bg-primary/10 border-b border-border/30">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <div className="divide-y divide-border/20">
        {parameters.map((param, index) => (
          <motion.div
            key={param.symbol}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-3">
              <code className="px-2 py-1 bg-primary/20 text-primary text-sm rounded font-mono">
                {param.symbol}
              </code>
              <span className="text-sm text-muted-foreground">{param.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono text-foreground">{param.value}</span>
              {param.unit && (
                <span className="text-xs text-muted-foreground">{param.unit}</span>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}

// Example parameter sets from the papers
export const modelParameters: Parameter[] = [
  { symbol: 'c', name: 'Speed of light', value: '1' },
  { symbol: 'v_g', name: 'Optical group velocity', value: '1' },
  { symbol: 'n_T', name: 'THz refractive index', value: '2' },
  { symbol: 'n_ω', name: 'Optical refractive index', value: '2' },
  { symbol: 'ω₀', name: 'Carrier frequency', value: '1' },
];

export const dispersionParameters: Parameter[] = [
  { symbol: 'β', name: 'GVD parameter', value: '0.2' },
  { symbol: 'γ', name: 'High-order dispersion', value: '0.05' },
  { symbol: 'α', name: 'Optical-THz coupling', value: '-2' },
  { symbol: 'μ', name: 'THz self-coupling', value: '0.05' },
  { symbol: 'σ', name: 'Cross-coupling', value: '1' },
  { symbol: 'τ_p', name: 'Pulse width', value: '1' },
];

export const derivedParameters: Parameter[] = [
  { symbol: 'v', name: 'Soliton velocity', value: '≈ 0.5032' },
  { symbol: 'θ', name: 'Tilt angle', value: '≈ 1.0436', unit: 'rad' },
  { symbol: 'β_eff', name: 'Effective dispersion', value: '≈ -1.2937' },
  { symbol: 'κ', name: 'Optical wavenumber', value: '≈ -0.6468' },
  { symbol: 'ψ_m', name: 'Optical amplitude', value: '≈ -0.1569' },
  { symbol: 'E_m', name: 'THz amplitude', value: '≈ 0.4851' },
];
