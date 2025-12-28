import { motion } from 'framer-motion';

interface ErrorDataRow {
  deltaZ: number;
  steps: number;
  epsPsi: number;
  epsE: number;
}

const errorData: ErrorDataRow[] = [
  { deltaZ: 0.01, steps: 200, epsPsi: 0.5808, epsE: 1.1039 },
  { deltaZ: 0.02, steps: 100, epsPsi: 0.5839, epsE: 1.1039 },
  { deltaZ: 0.05, steps: 40, epsPsi: 0.5934, epsE: 1.1039 },
  { deltaZ: 0.10, steps: 20, epsPsi: 0.6097, epsE: 1.1039 },
  { deltaZ: 0.20, steps: 10, epsPsi: 0.6436, epsE: 1.1038 },
];

export function ErrorTable() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="bg-[#252930] rounded-lg border border-border/50 overflow-hidden"
    >
      <div className="px-4 py-3 bg-primary/10 border-b border-border/30">
        <h3 className="text-sm font-semibold text-foreground">
          Relative L² Errors at z<sub>max</sub> = 2
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/30">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Δz
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Steps
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                ε<sub>ψ</sub>
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                ε<sub>E</sub>
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Speedup
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/20">
            {errorData.map((row, index) => {
              const speedup = (200 / row.steps).toFixed(1);
              const isBaseline = row.deltaZ === 0.01;
              
              return (
                <motion.tr
                  key={row.deltaZ}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`hover:bg-white/5 transition-colors ${
                    isBaseline ? 'bg-secondary/20' : ''
                  }`}
                >
                  <td className="px-4 py-3 font-mono text-foreground">
                    {row.deltaZ.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.steps}
                  </td>
                  <td className="px-4 py-3 font-mono text-primary">
                    {row.epsPsi.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 font-mono text-accent">
                    {row.epsE.toFixed(4)}
                  </td>
                  <td className="px-4 py-3">
                    {isBaseline ? (
                      <span className="text-muted-foreground">baseline</span>
                    ) : (
                      <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full">
                        {speedup}×
                      </span>
                    )}
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 bg-secondary/20 border-t border-border/30">
        <p className="text-xs text-muted-foreground">
          <span className="text-primary">Key insight:</span> Error increases by only ~10% while step size increases 20×
        </p>
      </div>
    </motion.div>
  );
}
