/** Rows for every hierarchy chart: `{ id, parent, label, value }`, or nested `children`. */
export interface TreeRow {
  id?: string | number;
  parent?: string | number | null;
  label?: string;
  value?: number;
  color?: string;
  children?: readonly TreeRow[];
}

/** A node of the tree that `buildTree` makes from rows. */
export interface TreeNode {
  /** Index of the row, or of the top-level row a nested child came from. */
  row: number;
  label: string;
  /** A leaf's own value, or the sum of its children. Never negative. */
  value: number;
  depth: number;
  color?: string;
  source: TreeRow;
  children: TreeNode[];
}

/** Build the forest. A missing parent makes a row a root. A row inside a cycle is dropped. */
export function buildTree(rows: readonly TreeRow[]): TreeNode[] {
  const made = rows.map((row, i): TreeNode => nested(row, i));
  const byId = new Map<string, TreeNode>();
  rows.forEach((row, i) => byId.set(String(row.id ?? i), made[i]));
  const roots: TreeNode[] = [];
  rows.forEach((row, i) => {
    const parent = row.parent == null || row.parent === "" ? undefined : byId.get(String(row.parent));
    if (parent && parent !== made[i]) parent.children.push(made[i]);
    else roots.push(made[i]);
  });
  const settle = (node: TreeNode, depth: number): number => {
    node.depth = depth;
    if (node.children.length === 0) return node.value;
    node.value = node.children.reduce((sum, child) => sum + settle(child, depth + 1), 0);
    return node.value;
  };
  for (const root of roots) settle(root, 0);
  return roots;
}

function nested(row: TreeRow, index: number): TreeNode {
  const raw = Number(row.value);
  return {
    row: index,
    label: String(row.label ?? row.id ?? ""),
    value: Number.isFinite(raw) && raw > 0 ? raw : 0,
    depth: 0,
    color: row.color,
    source: row,
    children: (Array.isArray(row.children) ? row.children : [])
      .filter((child) => child != null)
      .map((child) => nested(child, index)),
  };
}

/** Every node, parents before children. */
export function walkTree(roots: readonly TreeNode[]): TreeNode[] {
  const out: TreeNode[] = [];
  const visit = (node: TreeNode) => {
    out.push(node);
    node.children.forEach(visit);
  };
  roots.forEach(visit);
  return out;
}
