import { RecipeDefinition, RecipeEdge, RecipeNode, RecipeNodeKind } from '@shared/types/recipes';
import { canConnectNodeKinds, getNodeSpec } from './recipeNodeCatalog';

export const NODE_W = 236;
export const NODE_H = 96;
const CHAIN_GAP_X = 88;
const CHAIN_START_X = 80;
const CHAIN_START_Y = 180;

export function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(58, Math.abs(x2 - x1) * 0.48);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

/** Walks connected nodes from `input_files` in execution order. */
export function computeOrderedChainIds(recipe: RecipeDefinition): string[] {
  const byId = new Map(recipe.nodes.map((n) => [n.id, n]));
  const start = recipe.nodes.find((n) => n.kind === 'input_files');
  if (!start) return [];

  const order: string[] = [];
  const seen = new Set<string>();
  let cur: RecipeNode | undefined = start;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    order.push(cur.id);
    const edge = recipe.edges.find((e) => e.fromNode === cur!.id);
    cur = edge ? byId.get(edge.toNode) : undefined;
  }
  return order;
}

/** Neatly aligns the connected chain horizontally and places stray steps in a tidy row below. */
export function tidyRecipeLayout(recipe: RecipeDefinition): RecipeDefinition {
  const chainIds = computeOrderedChainIds(recipe);
  const chainSet = new Set(chainIds);
  const posMap = new Map<string, { x: number; y: number }>();

  chainIds.forEach((id, idx) => {
    posMap.set(id, {
      x: CHAIN_START_X + idx * (NODE_W + CHAIN_GAP_X),
      y: CHAIN_START_Y,
    });
  });

  const stray = recipe.nodes
    .filter((n) => !chainSet.has(n.id))
    .sort((a, b) => a.x - b.x || a.y - b.y);

  stray.forEach((node, idx) => {
    posMap.set(node.id, {
      x: CHAIN_START_X + idx * (NODE_W + 64),
      y: CHAIN_START_Y + NODE_H + 84,
    });
  });

  return {
    ...recipe,
    nodes: recipe.nodes.map((n) => {
      const next = posMap.get(n.id);
      return next ? { ...n, x: next.x, y: next.y } : n;
    }),
  };
}

function overlapsAny(nodes: RecipeNode[], x: number, y: number, ignoreId?: string): boolean {
  const padX = 24;
  const padY = 20;
  return nodes.some(
    (n) =>
      n.id !== ignoreId &&
      Math.abs(n.x - x) < NODE_W + padX &&
      Math.abs(n.y - y) < NODE_H + padY
  );
}

export function findFreePosition(
  nodes: RecipeNode[],
  desiredX: number,
  desiredY: number
): { x: number; y: number } {
  let x = Math.round(desiredX);
  let y = Math.round(desiredY);
  for (let i = 0; i < 16; i++) {
    if (!overlapsAny(nodes, x, y)) return { x, y };
    y += NODE_H + 34;
    if (i % 4 === 3) {
      x += NODE_W + 48;
      y = Math.round(desiredY);
    }
  }
  return { x, y };
}

export interface SmartInsertOptions {
  selectedNodeId?: string | null;
  spliceEdgeId?: string | null;
  afterNodeId?: string | null;
  dropPoint?: { x: number; y: number } | null;
}

/** Inserts a new step cleanly without overlapping existing cards, auto-splicing wires when possible. */
export function smartInsertNode(
  recipe: RecipeDefinition,
  kind: RecipeNodeKind,
  opts: SmartInsertOptions = {}
): { recipe: RecipeDefinition; newNodeId: string } {
  const spec = getNodeSpec(kind);
  const newNodeId = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const byId = new Map(recipe.nodes.map((n) => [n.id, n]));

  let spliceEdge: RecipeEdge | undefined;
  let afterNode: RecipeNode | undefined;

  if (opts.spliceEdgeId) {
    spliceEdge = recipe.edges.find((e) => e.id === opts.spliceEdgeId);
    if (spliceEdge) {
      afterNode = byId.get(spliceEdge.fromNode);
    }
  } else if (opts.afterNodeId) {
    afterNode = byId.get(opts.afterNodeId);
    if (afterNode) {
      spliceEdge = recipe.edges.find((e) => e.fromNode === afterNode!.id);
    }
  } else if (!opts.dropPoint) {
    // Smart default when clicking a step from the library
    const selected = opts.selectedNodeId ? byId.get(opts.selectedNodeId) : undefined;
    if (selected && canConnectNodeKinds(selected.kind, kind)) {
      afterNode = selected;
      spliceEdge = recipe.edges.find((e) => e.fromNode === selected.id);
    } else {
      const chainIds = computeOrderedChainIds(recipe);
      const chainNodes = chainIds.map((id) => byId.get(id)!).filter(Boolean);
      const withoutOutput = chainNodes.filter((n) => n.kind !== 'output_save');
      for (let i = withoutOutput.length - 1; i >= 0; i--) {
        if (canConnectNodeKinds(withoutOutput[i].kind, kind)) {
          afterNode = withoutOutput[i];
          spliceEdge = recipe.edges.find((e) => e.fromNode === afterNode!.id);
          break;
        }
      }
    }
  }

  let nextNodes = [...recipe.nodes];
  let nextEdges = [...recipe.edges];

  if (afterNode && canConnectNodeKinds(afterNode.kind, kind)) {
    const downstreamNode = spliceEdge ? byId.get(spliceEdge.toNode) : undefined;
    const canBridgeDownstream =
      Boolean(downstreamNode) && canConnectNodeKinds(kind, downstreamNode!.kind);

    // Shift downstream chain right to make room so nothing overlaps
    const insertX = afterNode.x + NODE_W + CHAIN_GAP_X;
    const insertY = afterNode.y;
    const shiftNeeded =
      downstreamNode && downstreamNode.x < insertX + NODE_W + 40
        ? insertX + NODE_W + CHAIN_GAP_X - downstreamNode.x
        : 0;

    if (shiftNeeded > 0 && downstreamNode) {
      const toShift = new Set<string>();
      let curId: string | undefined = downstreamNode.id;
      while (curId && !toShift.has(curId)) {
        toShift.add(curId);
        curId = recipe.edges.find((e) => e.fromNode === curId)?.toNode;
      }
      nextNodes = nextNodes.map((n) =>
        toShift.has(n.id) ? { ...n, x: n.x + shiftNeeded } : n
      );
    }

    const pos = overlapsAny(nextNodes, insertX, insertY)
      ? findFreePosition(nextNodes, insertX, insertY)
      : { x: insertX, y: insertY };

    const newNode: RecipeNode = {
      id: newNodeId,
      kind,
      x: pos.x,
      y: pos.y,
      config: { ...spec.defaultConfig },
    };
    nextNodes.push(newNode);

    nextEdges = nextEdges.filter((e) => e.fromNode !== afterNode!.id);
    nextEdges.push({
      id: `e_${afterNode.id}_${newNodeId}`,
      fromNode: afterNode.id,
      toNode: newNodeId,
    });
    if (canBridgeDownstream && downstreamNode) {
      nextEdges = nextEdges.filter((e) => e.toNode !== downstreamNode.id);
      nextEdges.push({
        id: `e_${newNodeId}_${downstreamNode.id}`,
        fromNode: newNodeId,
        toNode: downstreamNode.id,
      });
    }

    return {
      recipe: { ...recipe, nodes: nextNodes, edges: nextEdges },
      newNodeId,
    };
  }

  // Free placement (dropped on open canvas or incompatible with current chain)
  const fallbackX = opts.dropPoint ? opts.dropPoint.x - NODE_W / 2 : CHAIN_START_X + 120;
  const fallbackY = opts.dropPoint ? opts.dropPoint.y - NODE_H / 2 : CHAIN_START_Y + NODE_H + 70;
  const pos = findFreePosition(nextNodes, fallbackX, fallbackY);
  const newNode: RecipeNode = {
    id: newNodeId,
    kind,
    x: pos.x,
    y: pos.y,
    config: { ...spec.defaultConfig },
  };
  return {
    recipe: { ...recipe, nodes: [...nextNodes, newNode], edges: nextEdges },
    newNodeId,
  };
}

/** Finds the closest bezier edge to canvas coordinate `(px, py)` for drag-to-splice highlighting. */
export function findClosestEdgeToPoint(
  nodes: RecipeNode[],
  edges: RecipeEdge[],
  px: number,
  py: number,
  maxDist = 46
): RecipeEdge | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let best: RecipeEdge | null = null;
  let bestDist = maxDist;

  for (const edge of edges) {
    const from = byId.get(edge.fromNode);
    const to = byId.get(edge.toNode);
    if (!from || !to) continue;

    const x1 = from.x + NODE_W;
    const y1 = from.y + NODE_H / 2;
    const x2 = to.x;
    const y2 = to.y + NODE_H / 2;
    const dx = Math.max(58, Math.abs(x2 - x1) * 0.48);
    const cx1 = x1 + dx;
    const cy1 = y1;
    const cx2 = x2 - dx;
    const cy2 = y2;

    for (let i = 1; i <= 11; i++) {
      const t = i / 12;
      const mt = 1 - t;
      const bx = mt * mt * mt * x1 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x2;
      const by = mt * mt * mt * y1 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y2;
      const d = Math.hypot(px - bx, py - by);
      if (d < bestDist) {
        bestDist = d;
        best = edge;
      }
    }
  }
  return best;
}
