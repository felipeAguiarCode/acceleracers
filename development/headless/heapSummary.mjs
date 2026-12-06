// heapSummary: the page's V8 heap by kind of object and by what holds it (R294), from heap snapshots taken through
// the DevTools protocol. Used by the memory scenario (--snapshots: what grows by constructor from one lap to the next)
// and by the heap scenario (what grows by retainer path: *who* keeps the growing arrays), as the Comparison and
// Retainers views of DevTools do.
//
//   import { takeSnapshot, summarize, byRetainer, diffSummaries } from './heapSummary.mjs';
//   const before = summarize(await takeSnapshot(game));   // Map 'Kind' → { count, bytes }
//   ...
//   const growth = diffSummaries(before, summarize(await takeSnapshot(game)), 15);

/** Collects the garbage and takes a heap snapshot (parsed .heapsnapshot JSON). */
export async function takeSnapshot(game) {
  const chunks = [];
  const stop = game.listen(message => { if (message.method === 'HeapProfiler.addHeapSnapshotChunk') chunks.push(message.params.chunk); });
  try {
    await game.send('HeapProfiler.enable');
    await game.send('HeapProfiler.collectGarbage');
    await game.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
  } finally { stop(); }
  return JSON.parse(chunks.join(''));
}

/** Takes a snapshot and sums its nodes by kind. */
export async function heapSummary(game) { return summarize(await takeSnapshot(game)); }

function layout(snapshot) {
  const meta = snapshot.snapshot.meta;
  const nodeFields = meta.node_fields;
  const edgeFields = meta.edge_fields;
  return {
    nodeStride: nodeFields.length, edgeStride: edgeFields.length,
    typeAt: nodeFields.indexOf('type'), nameAt: nodeFields.indexOf('name'), sizeAt: nodeFields.indexOf('self_size'), edgeCountAt: nodeFields.indexOf('edge_count'),
    edgeTypeAt: edgeFields.indexOf('type'), edgeNameAt: edgeFields.indexOf('name_or_index'), edgeToAt: edgeFields.indexOf('to_node'),
    nodeTypes: meta.node_types[0], edgeTypes: meta.edge_types[0],
  };
}

/** The kind a node is counted under: its constructor for objects, its type in brackets for the rest. */
function kindOf(type, name) {
  if (type === 'object' || type === 'native') return name.length > 60 ? `${name.slice(0, 57)}...` : name;
  if (type === 'closure') return `ƒ ${name || '(anonymous)'}`;
  if (type === 'string' || type === 'concatenated string' || type === 'sliced string') return '(string)';
  if (type === 'array') return `(array) ${name}`;
  if (type === 'synthetic') return null;
  return `(${type})`;
}

/** A parsed .heapsnapshot → Map kind → { count, bytes }. */
export function summarize(snapshot) {
  const { nodeStride, typeAt, nameAt, sizeAt, nodeTypes } = layout(snapshot);
  const { nodes, strings } = snapshot;
  const kinds = new Map();
  for (let i = 0; i < nodes.length; i += nodeStride) {
    const kind = kindOf(nodeTypes[nodes[i + typeAt]], strings[nodes[i + nameAt]]);
    if (!kind) continue;
    const entry = kinds.get(kind);
    if (entry) { entry.count++; entry.bytes += nodes[i + sizeAt]; } else kinds.set(kind, { count: 1, bytes: nodes[i + sizeAt] });
  }
  return kinds;
}

/**
 * The bytes of the nodes of the given kinds (default: arrays' element stores, code excluded), summed by the path that
 * reaches them from the roots: a breadth-first walk over the strong edges, as DevTools' "distance". A path is the
 * last `depth` steps, each the holder's constructor and the property (element indices collapsed to []), so that
 * every array kept by, say, `RaceRenderer.history` sums under one key. Map key → { count, bytes }.
 */
export function byRetainer(snapshot, { kinds = ['(array) (object elements)', 'system / JSArrayBufferData'], depth = 5 } = {}) {
  const L = layout(snapshot);
  const { nodes, edges, strings } = snapshot;
  const count = nodes.length / L.nodeStride;
  const firstEdge = new Uint32Array(count + 1);
  for (let n = 0, e = 0; n < count; n++) { firstEdge[n] = e; e += nodes[n * L.nodeStride + L.edgeCountAt] * L.edgeStride; }
  firstEdge[count] = edges.length;
  const parent = new Int32Array(count).fill(-1);
  const via = new Int32Array(count).fill(-1);
  const seen = new Uint8Array(count);
  const queue = new Uint32Array(count);
  let head = 0; let tail = 0;
  queue[tail++] = 0; seen[0] = 1;
  while (head < tail) {
    const n = queue[head++];
    for (let e = firstEdge[n]; e < firstEdge[n + 1]; e += L.edgeStride) {
      const type = L.edgeTypes[edges[e + L.edgeTypeAt]];
      if (type === 'weak' || type === 'shortcut') continue;
      const to = edges[e + L.edgeToAt] / L.nodeStride;
      if (seen[to]) continue;
      seen[to] = 1; parent[to] = n; via[to] = e; queue[tail++] = to;
    }
  }
  const nameOf = n => {
    const type = L.nodeTypes[nodes[n * L.nodeStride + L.typeAt]];
    const name = strings[nodes[n * L.nodeStride + L.nameAt]];
    if (type === 'closure') return `ƒ${name || ''}`;
    if (type === 'object' || type === 'native' || type === 'synthetic') return name.length > 40 ? `${name.slice(0, 37)}...` : name;
    return `(${type})`;
  };
  const step = e => {
    const type = L.edgeTypes[edges[e + L.edgeTypeAt]];
    const name = edges[e + L.edgeNameAt];
    if (type === 'element' || type === 'hidden') return '[]';
    if (type === 'context') return `<${strings[name]}>`;
    return `.${typeof name === 'number' ? strings[name] : name}`;
  };
  const wanted = new Set(kinds);
  const paths = new Map();
  for (let n = 0; n < count; n++) {
    const kind = kindOf(L.nodeTypes[nodes[n * L.nodeStride + L.typeAt]], strings[nodes[n * L.nodeStride + L.nameAt]]);
    if (!wanted.has(kind) || parent[n] < 0) continue;
    const parts = [];
    for (let m = n, k = 0; parent[m] >= 0 && k < depth; m = parent[m], k++) parts.unshift(`${nameOf(parent[m])}${step(via[m])}`);
    const key = `${kind}: ${parts.join(' › ')}`;
    const entry = paths.get(key);
    const bytes = nodes[n * L.nodeStride + L.sizeAt];
    if (entry) { entry.count++; entry.bytes += bytes; } else paths.set(key, { count: 1, bytes });
  }
  return paths;
}

/** What grew from `before` to `after` (two Maps of key → { count, bytes }): the `top` keys by bytes gained. */
export function diffSummaries(before, after, top = 15) {
  const rows = [];
  for (const [kind, now] of after) {
    const then = before.get(kind) ?? { count: 0, bytes: 0 };
    if (now.bytes - then.bytes > 0 || now.count - then.count > 0) rows.push({ kind, count: now.count - then.count, bytes: now.bytes - then.bytes, total: now.bytes });
  }
  const total = [...after.values()].reduce((sum, entry) => sum + entry.bytes, 0) - [...before.values()].reduce((sum, entry) => sum + entry.bytes, 0);
  return { total, rows: rows.sort((a, b) => b.bytes - a.bytes).slice(0, top) };
}
