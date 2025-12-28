import { motion } from 'framer-motion';

interface DataPoint {
  deltaZ: number;
  baseline: 'stable' | 'unstable';
  newScheme: 'stable' | 'unstable';
  baselineError?: number;
  newSchemeError?: number;
}

const stabilityData: DataPoint[] = [
  { deltaZ: 0.01, baseline: 'stable', newScheme: 'stable', baselineError: 0.58, newSchemeError: 0.58 },
  { deltaZ: 0.02, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.58 },
  { deltaZ: 0.03, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.59 },
  { deltaZ: 0.05, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.59 },
  { deltaZ: 0.08, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.60 },
  { deltaZ: 0.10, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.61 },
  { deltaZ: 0.15, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.62 },
  { deltaZ: 0.20, baseline: 'unstable', newScheme: 'stable', newSchemeError: 0.64 },
];

export function StabilityChart() {
  const maxDeltaZ = 0.22;
  const cflBound = 0.01288;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-[#252930] rounded-lg border border-border/50 p-6"
    >
      <h3 className="text-sm font-semibold text-foreground mb-4">
        Stability Region Comparison
      </h3>

      {/* Chart */}
      <div className="relative h-48 mb-6">
        {/* Y-axis labels */}
        <div className="absolute left-0 top-0 bottom-8 w-20 flex flex-col justify-between text-xs text-muted-foreground">
          <span>New Scheme</span>
          <span>Baseline</span>
        </div>

        {/* Chart area */}
        <div className="ml-24 h-full relative">
          {/* Grid lines */}
          <div className="absolute inset-0 flex flex-col justify-between">
            {[0, 1].map((i) => (
              <div key={i} className="border-b border-border/20" />
            ))}
          </div>

          {/* CFL bound line */}
          <motion.div
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="absolute top-0 bottom-8 w-0.5 bg-red-500/50"
            style={{ left: `${(cflBound / maxDeltaZ) * 100}%` }}
          >
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-red-400">
              CFL bound
            </div>
          </motion.div>

          {/* Baseline stability bar */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(cflBound / maxDeltaZ) * 100}%` }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="absolute top-[60%] h-6 bg-gradient-to-r from-green-500/30 to-green-500/10 border border-green-500/50 rounded"
          />
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="absolute top-[60%] h-6 bg-gradient-to-r from-red-500/10 to-red-500/30 border border-red-500/30 rounded"
            style={{ left: `${(cflBound / maxDeltaZ) * 100}%`, right: 0 }}
          />

          {/* New scheme stability bar */}
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{ delay: 0.7, duration: 1 }}
            className="absolute top-[20%] h-6 bg-gradient-to-r from-primary/30 to-primary/50 border border-primary/50 rounded"
          />

          {/* X-axis */}
          <div className="absolute bottom-0 left-0 right-0 flex justify-between text-xs text-muted-foreground pt-2">
            <span>0</span>
            <span>0.05</span>
            <span>0.10</span>
            <span>0.15</span>
            <span>0.20</span>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500/30 border border-green-500/50" />
          <span className="text-muted-foreground">Stable</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-red-500/30 border border-red-500/30" />
          <span className="text-muted-foreground">Unstable (blow-up)</span>
        </div>
      </div>

      {/* Summary stats */}
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="p-4 bg-secondary/30 rounded-lg text-center">
          <div className="text-2xl font-bold text-primary">15–20×</div>
          <div className="text-xs text-muted-foreground mt-1">Larger step size</div>
        </div>
        <div className="p-4 bg-secondary/30 rounded-lg text-center">
          <div className="text-2xl font-bold text-accent">10–15×</div>
          <div className="text-xs text-muted-foreground mt-1">Speedup</div>
        </div>
      </div>
    </motion.div>
  );
}
