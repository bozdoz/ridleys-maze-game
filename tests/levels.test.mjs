import assert from "node:assert/strict";
import test from "node:test";

import { levels } from "../src/levels.ts";

const OPEN = ".";
const WALL = "#";
const EMPTY = " ";
const PLAYER = "1";
const DIRECTIONS = [
	{ name: "up", dr: -1, dc: 0 },
	{ name: "right", dr: 0, dc: 1 },
	{ name: "down", dr: 1, dc: 0 },
	{ name: "left", dr: 0, dc: -1 },
];

for (const level of levels) {
	test(`level ${level.number} can cover every open cell`, () => {
		const solution = findLevelSolution(level.maze);

		assert.ok(solution, `${level.name} has no complete route`);
		assert.equal(solution.coveredCellCount, solution.totalOpenCellCount);
		assert.ok(solution.moves.length > 0);
	});
}

/**
 * Searches game states for one route that covers every open cell. A move slides
 * until a wall; portals teleport the player and continue that same slide.
 */
function findLevelSolution(maze) {
	const level = parseLevel(maze);
	const initialState = { position: level.start, covered: 0n, moves: [] };
	const pending = [initialState];
	const visited = new Set([stateKey(initialState)]);

	while (pending.length > 0) {
		const state = pending.pop();

		if (state.covered === level.allOpenCells) {
			return {
				moves: state.moves,
				coveredCellCount: level.openCellBits.size,
				totalOpenCellCount: level.openCellBits.size,
			};
		}

		const nextStates = [];
		for (const direction of DIRECTIONS) {
			const result = slide(level, state.position, direction);
			if (!result) continue;

			const nextState = {
				position: result.position,
				covered: state.covered | result.covered,
				moves: [...state.moves, direction.name],
			};
			const key = stateKey(nextState);

			if (!visited.has(key)) {
				visited.add(key);
				nextStates.push(nextState);
			}
		}

		nextStates.sort((a, b) => countBits(a.covered) - countBits(b.covered));
		pending.push(...nextStates);
	}

	return null;
}

function parseLevel(maze) {
	const rows = maze.trim().split("\n");
	const width = Math.max(...rows.map((row) => row.length));
	const players = [];
	const portals = new Map();
	const openCellBits = new Map();

	for (let r = 0; r < rows.length; r += 1) {
		for (let c = 0; c < width; c += 1) {
			const value = rows[r][c] ?? EMPTY;
			const position = r * width + c;

			if (value === PLAYER) {
				players.push(position);
			} else if (value === OPEN) {
				openCellBits.set(position, 1n << BigInt(openCellBits.size));
			} else if (value !== WALL && value !== EMPTY) {
				const matches = portals.get(value) ?? [];
				matches.push(position);
				portals.set(value, matches);
			}
		}
	}

	assert.equal(players.length, 1, "level must have exactly one player");

	const portalPartners = new Map();
	for (const [name, matches] of portals) {
		assert.equal(matches.length, 2, `portal ${name} must occur exactly twice`);
		portalPartners.set(matches[0], matches[1]);
		portalPartners.set(matches[1], matches[0]);
	}

	return {
		rows,
		width,
		start: players[0],
		openCellBits,
		allOpenCells: (1n << BigInt(openCellBits.size)) - 1n,
		portalPartners,
	};
}

function slide(level, start, direction) {
	let position = start;
	let covered = 0n;
	const portalStates = new Set();

	while (true) {
		const r = Math.floor(position / level.width);
		const c = position % level.width;
		const nextR = r + direction.dr;
		const nextC = c + direction.dc;
		const nextValue = level.rows[nextR]?.[nextC] ?? EMPTY;

		if (nextValue === WALL || nextValue === EMPTY) {
			return position === start && covered === 0n
				? null
				: { position, covered };
		}

		position = nextR * level.width + nextC;
		covered |= level.openCellBits.get(position) ?? 0n;

		const portalPartner = level.portalPartners.get(position);
		if (portalPartner != null) {
			assert.ok(
				!portalStates.has(position),
				"portal cycle prevents a move from stopping",
			);
			portalStates.add(position);
			position = portalPartner;
		}
	}
}

function stateKey(state) {
	return `${state.position}:${state.covered.toString(16)}`;
}

function countBits(value) {
	let count = 0;
	while (value > 0n) {
		value &= value - 1n;
		count += 1;
	}
	return count;
}
