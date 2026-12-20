export const edgeKey = (a, b) => [a.row + "," + a.col, b.row + "," + b.col].sort().join("|");
export const rnd = (n) => Math.floor(Math.random() * n);
export function outwardSides(row, col, size) {
  const sides = [];
  if (row === 0) sides.push("top"); if (row === size - 1) sides.push("bottom");
  if (col === 0) sides.push("left"); if (col === size - 1) sides.push("right");
  return sides;
}
export function randomDoor(size, blockedKeys, avoid) {
  for (let i = 0; i < 500; i += 1) {
    const edge = rnd(4), pos = rnd(size);
    const row = edge === 0 ? 0 : edge === 1 ? size - 1 : pos, col = edge === 2 ? 0 : edge === 3 ? size - 1 : pos;
    if (blockedKeys.has(row + "," + col) || (avoid && avoid.row === row && avoid.col === col)) continue;
    const sides = outwardSides(row, col, size);
    return { row, col, side: sides[rnd(sides.length)] };
  }
  return { row: 0, col: Math.floor(size / 2), side: "top" };
}

export function boardConnected(board) {
  const seen = new Set(["0,0"]), queue = [{ row: 0, col: 0 }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const next = { row: cur.row + dr, col: cur.col + dc }, k = next.row + "," + next.col;
      if (!insideBoard(board, next.row, next.col) || seen.has(k) || blocked(board, cur, next)) continue;
      seen.add(k); queue.push(next);
    }
  }
  return seen.size === board.size * board.size;
}

export function nextActingPiece(board) {
  const live = sidePieces(board, board.activeSide);
  return board.phaseIds.map((id) => live.find((p) => p.id === id)).find((p) => p && !board.actedIds.has(p.id)) || null;
}

export function sidePieces(board, side) { return board[side].filter((piece) => side === "crew" ? !piece.captured && !piece.escaped : !piece.captured); }

export function pieceAt(board, row, col) { return ["crew", "police"].flatMap((side) => sidePieces(board, side).map((piece) => ({ side, piece }))).find(({ piece }) => piece.row === row && piece.col === col) || null; }

export function insideBoard(board, row, col) { return row >= 0 && row < board.size && col >= 0 && col < board.size; }

export function blocked(board, a, b) { return board.walls.has(edgeKey(a, b)); }

export function legalMoves(board, piece, side) {
  const moves = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const row = piece.row + dr, col = piece.col + dc, destination = { row, col };
    if (!insideBoard(board, row, col) || blocked(board, piece, destination)) continue;
    const occupant = pieceAt(board, row, col);
    if (occupant?.side === side) continue;
    moves.push(destination);
  }
  return moves;
}

export function pathExists(board, from, to) {
  const seen = new Set([from.row + "," + from.col]), queue = [{ row: from.row, col: from.col }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.row === to.row && cur.col === to.col) return true;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const next = { row: cur.row + dr, col: cur.col + dc }, key = next.row + "," + next.col;
      if (!insideBoard(board, next.row, next.col) || seen.has(key) || blocked(board, cur, next)) continue;
      seen.add(key); queue.push(next);
    }
  }
  return false;
}

export function pathDistance(board, from, to) {
  const seen = new Set([from.row + "," + from.col]);
  let frontier = [{ row: from.row, col: from.col }], steps = 0;
  while (frontier.length) {
    const next = [];
    for (const cur of frontier) {
      if (cur.row === to.row && cur.col === to.col) return steps;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const n = { row: cur.row + dr, col: cur.col + dc }, key = n.row + "," + n.col;
        if (!insideBoard(board, n.row, n.col) || seen.has(key) || blocked(board, cur, n)) continue;
        seen.add(key); next.push(n);
      }
    }
    frontier = next; steps += 1;
  }
  return manhattan(from, to) + 1000;
}

export function computerMoveScore(board, candidate, side) {
  const { piece, move } = candidate, target = pieceAt(board, move.row, move.col);
  if (side === "crew") return (target?.side === "police" ? 100 : 0) + pathDistance(board, move, board.door);
  const crew = sidePieces(board, "crew");
  const nearest = [...crew].sort((a, b) => manhattan(a, piece) - manhattan(b, piece))[0];
  return (target?.side === "crew" ? -100 : 0) + (nearest ? pathDistance(board, move, nearest) : 0);
}

export function manhattan(a, b) { return Math.abs(a.row - b.row) + Math.abs(a.col - b.col); }

export function isValidBoardSnapshot(snapshot, { boardSize, crewCount, policeCount }) {
  if (!snapshot || snapshot.size !== boardSize || ![7, 10, 12].includes(snapshot.size)) return false;
  if (!Array.isArray(snapshot.crew) || snapshot.crew.length !== crewCount || !Array.isArray(snapshot.police) || snapshot.police.length !== policeCount) return false;
  const ids = new Set(), occupied = new Set();
  for (const [side, pieces] of [["crew", snapshot.crew], ["police", snapshot.police]]) {
    for (let index = 0; index < pieces.length; index += 1) {
      const piece = pieces[index];
      if (!piece || piece.id !== `${side}-${index + 1}` || !Number.isInteger(piece.row) || !Number.isInteger(piece.col) || piece.row < 0 || piece.col < 0 || piece.row >= snapshot.size || piece.col >= snapshot.size || typeof piece.owner !== "string" || typeof piece.captured !== "boolean") return false;
      if (side === "crew" && typeof piece.escaped !== "boolean") return false;
      if (side === "police" && (!Number.isInteger(piece.barricadesUsed) || piece.barricadesUsed < 0 || piece.barricadesUsed > 10 || !(piece.eliminatedBy === null || typeof piece.eliminatedBy === "string"))) return false;
      if (piece.num !== index + 1 || typeof piece.name !== "string" || piece.name.length > 64 || piece.owner.length > 128) return false;
      if (!piece.captured && !(side === "crew" && piece.escaped)) {
        const position = piece.row + "," + piece.col;
        if (occupied.has(position)) return false;
        occupied.add(position);
      }
      ids.add(piece.id);
    }
  }
  if (snapshot.eliminationPending !== null && (!snapshot.eliminationPending || typeof snapshot.eliminationPending !== "object" || !snapshot.crew.some((piece) => piece.id === snapshot.eliminationPending.crewId && piece.escaped && piece.owner === snapshot.eliminationPending.owner) || !snapshot.police.some((piece) => !piece.captured))) return false;
  if (!Array.isArray(snapshot.phaseIds) || snapshot.phaseIds.some((id) => !ids.has(id)) || new Set(snapshot.phaseIds).size !== snapshot.phaseIds.length) return false;
  if (!Array.isArray(snapshot.actedIds) || snapshot.actedIds.some((id) => !snapshot.phaseIds.includes(id)) || new Set(snapshot.actedIds).size !== snapshot.actedIds.length) return false;
  if (!Array.isArray(snapshot.cash) || snapshot.cash.length > 2 || snapshot.cash.some((cell) => !cell || !Number.isInteger(cell.row) || !Number.isInteger(cell.col) || cell.row < 0 || cell.col < 0 || cell.row >= snapshot.size || cell.col >= snapshot.size)) return false;
  if (!snapshot.door || !Number.isInteger(snapshot.door.row) || !Number.isInteger(snapshot.door.col) || snapshot.door.row < 0 || snapshot.door.col < 0 || snapshot.door.row >= snapshot.size || snapshot.door.col >= snapshot.size || !["top", "right", "bottom", "left"].includes(snapshot.door.side)) return false;
  if (!Array.isArray(snapshot.walls) || snapshot.walls.length > snapshot.size * snapshot.size * 2 || snapshot.walls.some((edge) => typeof edge !== "string" || !/^\d+,\d+\|\d+,\d+$/.test(edge))) return false;
  if (!["crew", "police"].includes(snapshot.activeSide) || ![null, "crew", "police"].includes(snapshot.winner)) return false;
  if (snapshot.phaseIds.some(id => !id.startsWith(snapshot.activeSide + "-"))) return false;
  if (!outwardSides(snapshot.door.row, snapshot.door.col, snapshot.size).includes(snapshot.door.side)) return false;
  if (new Set(snapshot.cash.map(c => c.row + "," + c.col)).size !== snapshot.cash.length ||
      snapshot.cash.some(c => c.row === 0 || c.col === 0 || c.row === snapshot.size - 1 || c.col === snapshot.size - 1)) return false;
  if (new Set(snapshot.walls).size !== snapshot.walls.length) return false;
  for (const key of snapshot.walls) {
    const [a, b] = key.split("|").map(cell => {
      const [row, col] = cell.split(",").map(Number);
      return { row, col };
    });
    if ([a, b].some(p => !Number.isInteger(p.row) || !Number.isInteger(p.col) ||
        p.row < 0 || p.col < 0 || p.row >= snapshot.size || p.col >= snapshot.size) ||
        Math.abs(a.row - b.row) + Math.abs(a.col - b.col) !== 1 || edgeKey(a, b) !== key) return false;
  }
  const seen = new Set(["0,0"]), queue = [{ row: 0, col: 0 }], walls = new Set(snapshot.walls);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const next = { row: current.row + dr, col: current.col + dc }, key = next.row + "," + next.col;
      if (next.row < 0 || next.col < 0 || next.row >= snapshot.size || next.col >= snapshot.size || seen.has(key) || walls.has(edgeKey(current, next))) continue;
      seen.add(key); queue.push(next);
    }
  }
  if (seen.size !== snapshot.size * snapshot.size) return false;
  const crewAlive = snapshot.crew.some(p => !p.captured && !p.escaped);
  const policeAlive = snapshot.police.some(p => !p.captured);
  const expectedWinner = snapshot.crew.some(p => p.captured) ? "police" :
    !snapshot.eliminationPending && (!crewAlive || !policeAlive) ? "crew" : null;
  return snapshot.winner === expectedWinner;
}

// Host rejects ownership changes, illegal movement and unrelated mutations. The host
// is still a participant, so this is defensive validation, not authoritative anti-cheat.
export function isValidRemoteTransition(previous, next, senderId) {
  if (previous.winner || previous.size !== next.size) return false;
  const pending = previous.eliminationPending;
  const actor = pending ? previous.crew.find(p => p.id === pending.crewId) :
    previous.phaseIds.map(id => previous[previous.activeSide].find(p => p.id === id))
      .find(p => p && !p.captured && !p.escaped && !previous.actedIds.has(p.id));
  if (!actor || actor.owner !== senderId) return false;
  const actorSide = pending ? "crew" : previous.activeSide;
  const after = next[actorSide].find(p => p.id === actor.id);
  const samePosition = (a, b) => a.row === b.row && a.col === b.col;
  const distance = (a, b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
  const living = p => !p.captured && !p.escaped;
  const oldWalls = new Set(previous.walls), newWalls = new Set(next.walls);
  const addedWalls = [...newWalls].filter(w => !oldWalls.has(w));
  const removedWalls = [...oldWalls].filter(w => !newWalls.has(w));
  const clearedWalls = removedWalls.length === oldWalls.size && newWalls.size === 0;
  if (removedWalls.length && !clearedWalls) return false;
  if (removedWalls.length) {
    // A complete clear is only legal when neither side has an available move.
    const movable = ["crew", "police"].some(side => next[side].some(p => living(p) &&
      [[-1,0],[1,0],[0,-1],[0,1]].some(([dr,dc]) => {
        const target = { row: p.row + dr, col: p.col + dc };
        return target.row >= 0 && target.col >= 0 && target.row < next.size && target.col < next.size &&
          !oldWalls.has(edgeKey(p, target)) && !next[side].some(q => living(q) && samePosition(q, target));
      })));
    if (movable) return false;
  }

  let capturedCrew = null, eliminatedPolice = null;
  const moved = !samePosition(actor, after);
  const escaped = Boolean(!actor.escaped && after.escaped);
  if (pending) {
    if (moved || next.eliminationPending !== null || addedWalls.length) return false;
    const targets = previous.police.filter((p, i) => !p.captured && next.police[i].captured &&
      next.police[i].eliminatedBy === pending.crewId);
    if (targets.length !== 1) return false;
    eliminatedPolice = targets[0].id;
  } else if (moved) {
    if (distance(actor, after) !== 1 || oldWalls.has(edgeKey(actor, after)) || addedWalls.length) return false;
    if (previous[actorSide].some(p => p.id !== actor.id && living(p) && samePosition(p, after))) return false;
    const enemy = previous[actorSide === "crew" ? "police" : "crew"].find(p => living(p) && samePosition(p, after));
    if (actorSide === "crew" && enemy) return false;
    if (actorSide === "police" && enemy) capturedCrew = enemy.id;
  } else if (actorSide === "crew" && after.captured && !actor.captured) {
    if (!previous.police.some(p => living(p) && distance(actor, p) === 1 && !oldWalls.has(edgeKey(actor, p))) || addedWalls.length) return false;
    capturedCrew = actor.id;
  } else if (actorSide === "police" && addedWalls.length === 1 && actor.barricadesUsed < 10) {
    // Board connectivity and canonical wall coordinates are checked by isValidBoardSnapshot.
  } else return false;

  const pickedCash = !pending && actorSide === "crew" && moved &&
    previous.cash.some(c => samePosition(c, after));
  if (!pickedCash && (JSON.stringify(previous.cash) !== JSON.stringify(next.cash) ||
      !samePosition(previous.door, next.door) || previous.door.side !== next.door.side)) return false;
  if (pickedCash && next.cash.length !== previous.cash.length) return false;
  if (escaped !== Boolean(!pending && actorSide === "crew" && moved &&
    !pickedCash && samePosition(after, previous.door))) return false;
  if (!pending) {
    const needsElimination = escaped && next.crew.some(living) && next.police.some(living);
    if (needsElimination !== Boolean(next.eliminationPending)) return false;
    if (needsElimination && (next.eliminationPending.crewId !== actor.id || next.eliminationPending.owner !== actor.owner)) return false;
  }

  for (const side of ["crew", "police"]) {
    for (let i = 0; i < previous[side].length; i++) {
      const p = previous[side][i], q = next[side][i];
      if (p.id !== q.id || p.owner !== q.owner || p.name !== q.name || p.num !== q.num) return false;
      if (p.id !== actor.id && !samePosition(p, q)) return false;
      if (q.captured !== (p.captured || p.id === capturedCrew || p.id === eliminatedPolice)) return false;
      if (side === "crew" && q.escaped !== (p.escaped || (p.id === actor.id && escaped))) return false;
      if (side === "police") {
        const extraWall = p.id === actor.id && addedWalls.length === 1 ? 1 : 0;
        if (q.barricadesUsed !== p.barricadesUsed + extraWall) return false;
        if (q.eliminatedBy !== (p.id === eliminatedPolice ? pending.crewId : p.eliminatedBy)) return false;
      }
    }
  }
  if (!pending && next.activeSide === previous.activeSide &&
      previous.phaseIds.join(",") === next.phaseIds.join(",") && !next.actedIds.includes(actor.id)) return false;
  return true;
}

