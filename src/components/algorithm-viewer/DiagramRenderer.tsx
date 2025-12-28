import type { DiagramBlock, DiagramNode } from './types';

const getBounds = (nodes: DiagramNode[]) => {
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { minX, maxX, minY, maxY };
};

const nodeFill = (type?: DiagramNode['type']) => {
  switch (type) {
    case 'start':
    case 'end':
      return '#2a3540';
    case 'decision':
      return '#2f2a40';
    case 'data':
      return '#25303a';
    default:
      return '#252930';
  }
};

const nodeStroke = (type?: DiagramNode['type']) => {
  switch (type) {
    case 'decision':
      return '#d97642';
    case 'data':
      return '#4a9d9c';
    default:
      return '#3a3f4a';
  }
};

const NodeShape = ({ node, x, y }: { node: DiagramNode; x: number; y: number }) => {
  const w = 190;
  const h = 72;
  const fill = nodeFill(node.type);
  const stroke = nodeStroke(node.type);

  if (node.type === 'decision') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const points = `${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`;
    return <polygon points={points} fill={fill} stroke={stroke} strokeWidth={2} />;
  }

  const rx = node.type === 'start' || node.type === 'end' ? 28 : 12;
  return <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={stroke} strokeWidth={2} />;
};

export function DiagramRenderer({ diagram }: { diagram: DiagramBlock }) {
  if (diagram.type !== 'flowchart') {
    return (
      <div className="rounded-lg border border-border/30 bg-card/30 p-4 text-sm text-muted-foreground">
        Diagram type "{diagram.type}" is not supported yet.
      </div>
    );
  }

  const nodes = diagram.nodes ?? [];
  const edges = diagram.edges ?? [];
  if (!nodes.length) {
    return (
      <div className="rounded-lg border border-border/30 bg-card/30 p-4 text-sm text-muted-foreground">
        Flowchart has no nodes.
      </div>
    );
  }

  const { minX, maxX, minY, maxY } = getBounds(nodes);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  const viewW = 1000;
  const viewH = 420;
  const pad = 48;
  const nodeW = 190;
  const nodeH = 72;

  const toX = (x: number) => {
    const t = (x - minX) / spanX;
    return pad + t * (viewW - pad * 2 - nodeW);
  };
  const toY = (y: number) => {
    const t = (y - minY) / spanY;
    return pad + t * (viewH - pad * 2 - nodeH);
  };

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const center = (n: DiagramNode) => {
    const x = toX(n.x);
    const y = toY(n.y);
    return { x: x + nodeW / 2, y: y + nodeH / 2, x0: x, y0: y };
  };

  return (
    <div className="rounded-lg border border-border/30 bg-card/30 p-4">
      <svg viewBox={`0 0 ${viewW} ${viewH}`} className="w-full h-[280px]">
        <defs>
          <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L0,6 L9,3 z" fill="#808080" />
          </marker>
        </defs>

        {/* edges */}
        {edges.map((edge) => {
          const from = byId.get(edge.from);
          const to = byId.get(edge.to);
          if (!from || !to) return null;

          const c1 = center(from);
          const c2 = center(to);

          const dx = c2.x - c1.x;
          const dy = c2.y - c1.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / len;
          const uy = dy / len;

          const x1 = c1.x + ux * (nodeW / 2 - 8);
          const y1 = c1.y + uy * (nodeH / 2 - 8);
          const x2 = c2.x - ux * (nodeW / 2 - 8);
          const y2 = c2.y - uy * (nodeH / 2 - 8);

          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;

          return (
            <g key={`${edge.from}-${edge.to}-${edge.label ?? ''}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#808080" strokeWidth={2} markerEnd="url(#arrow)" />
              {edge.label && (
                <g>
                  <rect x={mx - 56} y={my - 14} width={112} height={22} rx={10} fill="#1a1d23" stroke="#3a3f4a" />
                  <text x={mx} y={my + 2} fontSize={16} fill="#e0e0e0" textAnchor="middle">
                    {edge.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* nodes */}
        {nodes.map((node) => {
          const x = toX(node.x);
          const y = toY(node.y);
          return (
            <g key={node.id}>
              <NodeShape node={node} x={x} y={y} />
              <text x={x + nodeW / 2} y={y + 30} textAnchor="middle" fontSize={18} fill="#f4f1ea">
                {node.label}
              </text>
              {node.description && (
                <text x={x + nodeW / 2} y={y + 54} textAnchor="middle" fontSize={14} fill="#a0a0a0">
                  {node.description.length > 36 ? `${node.description.slice(0, 35)}…` : node.description}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* simple legend */}
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(['process', 'decision', 'data', 'start', 'end'] as const).map((type) => (
          <div key={type} className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: nodeStroke(type) }} />
            <span className="capitalize">{type}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
