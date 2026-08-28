// TODO: fix swiping: no two fingers, better swipe
// TODO: better grid highlighting on slide

import jsConfetti from "js-confetti";
import { Howl, Howler } from "howler";
import SwipeHandler from "swipehandler";

const sw = new SwipeHandler();
const confetti = new jsConfetti();
Howler.volume(0);

let hasWon = false;
let animationFrame: number | null = null;

const canvas = document.createElement("canvas");
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
canvas.setAttribute("aria-label", "Maze game board");
canvas.setAttribute("role", "img");

const levelSelect = document.createElement("main");
levelSelect.id = "level-select";

const levelSelectContent = document.createElement("div");
levelSelectContent.className = "level-select-content";
levelSelectContent.innerHTML = `
	<p class="eyebrow">Ridley's second game</p>
	<h1>Choose your maze</h1>
	<p class="intro">Slide the bomb, find the portals, and cover every tile.</p>
`;

const levelGrid = document.createElement("div");
levelGrid.className = "level-grid";
levelSelectContent.appendChild(levelGrid);
levelSelect.appendChild(levelSelectContent);

const gameControls = document.createElement("div");
gameControls.id = "game-controls";
gameControls.hidden = true;

const backButton = document.createElement("button");
backButton.id = "back-to-levels";
backButton.type = "button";
backButton.textContent = "← Levels";

const soundToggle = document.createElement("button");
soundToggle.id = "sound";
soundToggle.className = "mute";
soundToggle.type = "button";
soundToggle.setAttribute("aria-label", "Turn sound on");

gameControls.append(backButton, soundToggle);
document.body.append(levelSelect, gameControls);

let soundOn = !soundToggle.classList.contains("mute");

soundToggle.addEventListener("click", () => {
	soundToggle.classList.toggle("mute");

	soundOn = !soundToggle.classList.contains("mute");
	soundToggle.setAttribute(
		"aria-label",
		soundOn ? "Mute sound" : "Turn sound on",
	);

	if (soundOn) {
		// ios needs to fire audio on user event such as click (initially)
		gun.play();
		Howler.volume(1);
	} else {
		Howler.volume(0);
	}
});

canvas.style.background = "#191929";

const openColor = "#ACE";
const coveredColor = "#3A6";
const portalColor = (x: string | number) => `hsl(${Number(x) * 110}, 60%, 60%)`;

console.clear();

const OPEN = ".";
const COVERED = "=";
const WALL = "#";
const EMPTY = " ";
const PLAYER = "1";

enum Dir {
	UP,
	RIGHT,
	DOWN,
	LEFT,
}

let cellSize = innerWidth < 600 ? 15 : 20;
let fontSize = cellSize === 20 ? 18 : 14;
const bump = new Howl({
	src: ["/assets/ridley-bump.webm", "/assets/ridley-bump.mp3"],
	volume: 0.3,
});
const swoosh = new Howl({
	src: ["/assets/portal-swoosh.webm", "/assets/portal-swoosh.mp3"],
	volume: 0.1,
});
const gun = new Howl({
	src: ["/assets/ridley-gun.webm", "/assets/ridley-gun.mp3"],
	volume: 0.1,
});
const wewon = new Howl({
	src: ["/assets/wewon.webm", "/assets/wewon.m4a"],
	volume: 0.4,
});

const LEVEL_ONE_MAZE = `
.......    ...#...
...1....   ........
..    ..   ..    ..
..    ..   ..    ..
3.......   ....3..
......2    2......
..   ...   ..   ...
..    ..   ..    ..
..    ..   ........
..    ..   #......
`;

const LEVEL_TWO_MAZE = LEVEL_ONE_MAZE.trim()
	.split("\n")
	.map((row) => [...row].reverse().join(""))
	.join("\n");

interface Level {
	number: number;
	name: string;
	description: string;
	maze: string;
}

const levels: Level[] = [
	{
		number: 1,
		name: "Portal Practice",
		description: "The original maze. Learn the slide and connect the portals.",
		maze: LEVEL_ONE_MAZE,
	},
	{
		number: 2,
		name: "Mirror Circuit",
		description: "A flipped route that makes familiar portals feel brand new.",
		maze: LEVEL_TWO_MAZE,
	},
];

class Vec {
	x: number;
	y: number;

	constructor(x: number, y: number) {
		this.x = x;
		this.y = y;
	}
	add(vec: Vec) {
		return new Vec(this.x + vec.x, this.y + vec.y);
	}
	sub(vec: Vec) {
		return new Vec(this.x - vec.x, this.y - vec.y);
	}
	floor() {
		return new Vec(Math.floor(this.x), Math.floor(this.y));
	}
	round() {
		return new Vec(Math.round(this.x), Math.round(this.y));
	}
	ceil() {
		return new Vec(Math.ceil(this.x), Math.ceil(this.y));
	}
	isEmpty() {
		return this.x === 0 && this.y === 0;
	}
	toString() {
		return `${this.x},${this.y}`;
	}
	ease(timeSince: number, diffVec: Vec, endTime: number) {
		return new Vec(
			diffVec.x === 0
				? this.x
				: easeInQuad(timeSince, this.x, diffVec.x, endTime),
			diffVec.y === 0
				? this.y
				: easeInQuad(timeSince, this.y, diffVec.y, endTime),
		);
	}
	getSign() {
		const x = this.x === 0 ? 0 : this.x > 0 ? 1 : -1;
		const y = this.y === 0 ? 0 : this.y > 0 ? 1 : -1;

		return new Vec(x, y);
	}
	// try to reconcile animating the ball between cells
	isCloseTo(vec: Vec) {
		const diff = new Vec(Math.abs(this.x - vec.x), Math.abs(this.y - vec.y));

		return diff.x < 0.2 && diff.y < 0.2;
	}
}

class Cell {
	r: number;
	c: number;
	v: string | number;

	constructor(r: number, c: number, v: string | number) {
		this.r = r;
		this.c = c;
		this.v = v;
	}

	update() {}

	draw() {
		switch (this.v) {
			case WALL:
				return;
			case OPEN:
				ctx.fillStyle = openColor;
				break;
			case PLAYER:
			case COVERED:
				ctx.fillStyle = coveredColor;
				break;
			default:
				ctx.fillStyle = portalColor(this.v);
		}

		ctx.strokeStyle = "rgba(0,0,0,0.1)";

		ctx.fillRect(this.c * cellSize, this.r * cellSize, cellSize, cellSize);
		ctx.strokeRect(this.c * cellSize, this.r * cellSize, cellSize, cellSize);
	}
	isPortal() {
		return [WALL, OPEN, PLAYER, COVERED].indexOf(this.v as string) === -1;
	}
	cover() {
		if (!this.isPortal()) {
			this.v = COVERED;
		}
	}
	toVec() {
		return new Vec(this.r, this.c);
	}
}

class Player {
	maze: Maze;
	r: number;
	c: number;
	/** cells / sec */
	speed: number = 50;
	pos: Vec;
	next: Vec;
	dirty: boolean = false;
	moveStartTime: number;
	moveStartPos: Vec;
	state: "idle" | "moving" = "idle";
	diff: Vec;
	dir: number;
	timeToNext: number = 0;

	constructor(m: Maze, r = 0, c = 0) {
		this.maze = m;
		this.r = r;
		this.c = c;
		this.pos = new Vec(r, c);
		this.next = this.pos;
		this.moveStartTime = 0;
		this.moveStartPos = this.pos;
		this.diff = new Vec(0, 0);
		this.dir = Dir.UP;
	}
	slide(dir: number) {
		if (this.state === "idle") {
			this.dir = dir;
			this.next = this.maze.getNext(dir);
		}
	}
	update(d: number) {
		if (this.state === "idle") {
			const diff = this.next.sub(this.pos);

			if (diff.isEmpty()) {
				this.dirty = false;
				return;
			}

			// moving
			swoosh.play();
			this.moveStartTime = d;
			this.moveStartPos = this.pos;
			this.dirty = true;
			this.state = "moving";
			this.diff = diff;

			// cells / cells / second * 1000ms
			this.timeToNext = (Math.abs(diff.x || diff.y) / this.speed) * 1000;
		}

		const timeDiff = d - this.moveStartTime;

		if (timeDiff >= this.timeToNext) {
			// stopped
			this.pos = this.next;
			this.state = "idle";

			// TODO: what if we went through a portal?
			const portal = this.maze.isPortal(this.pos);
			if (portal) {
				// move to neighbor portal
				this.pos = portal.partner?.toVec() || new Vec(0, 0);
				gun.play();
				this.slide(this.dir);
			} else {
				this.dirty = false;
				bump.play();
			}
		} else {
			this.pos = this.moveStartPos.ease(timeDiff, this.diff, this.timeToNext);
		}

		// TODO: figure out how to color cells
		this.maze.playerMoved(this.pos);
	}

	draw() {
		ctx.save();
		ctx.translate(
			this.pos.y * cellSize + fontSize / 1.5,
			this.pos.x * cellSize + fontSize / 1.5,
		);
		// The size of the emoji is set with the font
		ctx.font = `${fontSize}px serif`;
		// use these alignment properties for "better" positioning
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		// a bomb!!
		ctx.fillText("💣", 0, 0);
		ctx.restore();
	}
}

class Maze {
	details: string;
	portals: Record<string, Cell[]> = {};
	height = 0;
	width = 0;
	player = new Player(this);
	grid = new Map<string, Cell>();

	constructor(details: string) {
		this.details = details;
		this.reset();
	}

	reset() {
		const details = this.details;
		const trimmed = details.trim();

		const rows = trimmed.split(/\n/g);

		this.portals = {};
		this.height = rows.length;
		// maybe variable width?
		this.width = 0;
		// maybe no player?
		this.player = new Player(this);

		// build grid
		this.grid = new Map();
		for (let r = 0; r < this.height; r++) {
			const row = rows[r];
			this.width = Math.max(this.width, row.length);
			for (let c = 0; c < row.length; c++) {
				let v = row[c];

				if (v == null || v === EMPTY) {
					// lazy?
					v = WALL;
				}

				const cell = new Cell(r, c, v);
				this.grid.set(`${r},${c}`, cell);
				if (v === PLAYER) {
					this.player = new Player(this, r, c);
				} else if (cell.isPortal()) {
					if (!this.portals[v]) {
						this.portals[v] = [];
					}
					this.portals[v].push(cell);
				}
			}
		}
	}

	getCell(vec: Vec) {
		return this.grid.get(`${vec}`);
	}

	canMove(cell?: Cell) {
		const v = cell?.v;
		return v != null && v !== WALL;
	}

	playerMoved(vec: Vec) {
		// vec may be between cells
		const ceil = this.grid.get(vec.ceil().toString());
		const floor = this.grid.get(vec.floor().toString());
		if (ceil) {
			ceil.cover();
		}
		if (floor) {
			floor.cover();
		}

		for (const [, cell] of this.grid) {
			if (cell.v === OPEN) {
				// we haven't won
				return;
			}
		}
		if (!hasWon) {
			// if not: we win
			wewon.play();
			wewon.once("end", function () {
				hasWon = false;
			});
			hasWon = true;
		}
		confetti.addConfetti();
	}

	getNext(dir: Dir) {
		let vec = new Vec(0, 0);
		switch (dir) {
			case Dir.UP:
				vec = new Vec(-1, 0);
				break;
			case Dir.RIGHT:
				vec = new Vec(0, 1);
				break;
			case Dir.DOWN:
				vec = new Vec(1, 0);
				break;
			case Dir.LEFT:
				vec = new Vec(0, -1);
				break;
		}

		let cur = this.player.pos;
		let next = cur.add(vec);
		let nextCell = this.getCell(next);

		while (this.canMove(nextCell)) {
			cur = next;

			if (nextCell?.isPortal()) {
				// stay at portal for now
				return cur;
			}

			next = cur.add(vec);
			nextCell = this.getCell(next);
		}

		return cur;
	}

	isPortal(vec: Vec) {
		const cell = this.getCell(vec);

		return cell?.isPortal()
			? {
					partner: this.portals[cell.v].find((c) => c !== cell),
			  }
			: null;
	}

	isDirty() {
		return this.player.dirty;
	}

	update(d: number) {
		this.grid.forEach((rc) => {
			rc.update();
		});

		this.player.update(d);
	}

	draw() {
		this.grid.forEach((rc) => {
			rc.draw();
		});
		this.player.draw();
	}
}

let maze: Maze | null = null;

const update = () => {
	if (!maze) {
		return;
	}

	const now = Date.now();

	maze.update(now);
};

const draw = () => {
	maze?.draw();
};

const loop = () => {
	animationFrame = null;

	if (!maze) {
		return;
	}

	ctx.clearRect(0, 0, innerWidth, innerHeight);
	update();
	draw();

	if (maze.isDirty()) {
		scheduleLoop();
	}
};

const scheduleLoop = () => {
	if (animationFrame == null) {
		animationFrame = requestAnimationFrame(loop);
	}
};

const showLevelSelect = () => {
	if (animationFrame != null) {
		cancelAnimationFrame(animationFrame);
		animationFrame = null;
	}

	maze = null;
	hasWon = false;
	Howler.stop();
	confetti.clearCanvas();
	canvas.hidden = true;
	gameControls.hidden = true;
	levelSelect.hidden = false;
};

const startLevel = (level: Level) => {
	maze = new Maze(level.maze);
	hasWon = false;
	canvas.setAttribute("aria-label", `Level ${level.number}: ${level.name}`);
	levelSelect.hidden = true;
	canvas.hidden = false;
	gameControls.hidden = false;
	resize();
};

levels.forEach((level) => {
	const button = document.createElement("button");
	button.className = "level-card";
	button.type = "button";
	button.innerHTML = `
		<span class="level-number">Level ${level.number}</span>
		<strong>${level.name}</strong>
		<span class="level-description">${level.description}</span>
		<span class="play-label">Play maze <span aria-hidden="true">→</span></span>
	`;
	button.addEventListener("click", () => startLevel(level));
	levelGrid.appendChild(button);
});

backButton.addEventListener("click", showLevelSelect);

/**
 START EVENTS
*/

document.addEventListener("keydown", (e) => {
	if (!maze) {
		return;
	}

	switch (e.key) {
		case "ArrowUp":
			maze.player.slide(Dir.UP);
			break;
		case "ArrowDown":
			maze.player.slide(Dir.DOWN);
			break;
		case "ArrowLeft":
			maze.player.slide(Dir.LEFT);
			break;
		case "ArrowRight":
			maze.player.slide(Dir.RIGHT);
			break;
		default:
			return;
	}
	scheduleLoop();
});

// swipe
sw.onSwipe((e) => {
	if (!maze) {
		return;
	}

	switch (e.dir) {
		case "up":
			maze.player.slide(Dir.UP);
			break;
		case "down":
			maze.player.slide(Dir.DOWN);
			break;
		case "left":
			maze.player.slide(Dir.LEFT);
			break;
		case "right":
			maze.player.slide(Dir.RIGHT);
			break;
		default:
			return;
	}
	scheduleLoop();
});

document.addEventListener("contextmenu", (event) => {
	if (!maze) {
		return;
	}

	event.preventDefault();
	hasWon = false;
	maze.reset();
	scheduleLoop();
});

const resize = () => {
	canvas.width = innerWidth * devicePixelRatio;
	canvas.height = innerHeight * devicePixelRatio;
	canvas.style.width = `${innerWidth}px`;
	canvas.style.height = `${innerHeight}px`;

	ctx.scale(devicePixelRatio, devicePixelRatio);

	// very silly responsive designs here
	cellSize = innerWidth < 600 ? 15 : 20;
	fontSize = cellSize === 20 ? 18 : 14;

	if (!maze) {
		return;
	}

	const mazeHeight = (maze.height * cellSize) / 2;
	const mazeWidth = (maze.width * cellSize) / 2;

	ctx.translate(innerWidth / 2 - mazeWidth, innerHeight / 2 - mazeHeight);

	scheduleLoop();
};

window.addEventListener("resize", resize);

/**
 END EVENTS
*/

document.body.appendChild(canvas);

resize();
showLevelSelect();

// t = Time - Amount of time that has passed since the beginning of the animation. Usually starts at 0 and is slowly increased using a game loop or other update function.
// b = Beginning value - The starting point of the animation. Usually it's a static value, you can start at 0 for example.
// c = Change in value - The amount of change needed to go from starting point to end point. It's also usually a static value.
// d = Amount of time the animation will take. Usually a static value aswell.

function easeInQuad(t: number, b: number, c: number, d: number) {
	return c * (t /= d) * t + b;
}
