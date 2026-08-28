export interface Level {
	number: number;
	name: string;
	description: string;
	maze: string;
}

const WALL = "#";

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

const levelOneRows = LEVEL_ONE_MAZE.trim().split("\n");
const levelWidth = Math.max(...levelOneRows.map((row) => row.length));
const LEVEL_TWO_MAZE = levelOneRows
	.map((row) => [...row.padEnd(levelWidth, WALL)].reverse().join(""))
	.join("\n");

const LEVEL_THREE_MAZE = `
1.........
         .
    ......
    .
    .......
          .
  .........
  .
.......
`;

const LEVEL_FOUR_MAZE = `
1..........
          .
  ....... .
  .     . .
  . ... . .
  . .   . .
  . ..... .
  .       .
  .........
`;

export const levels: Level[] = [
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
	{
		number: 3,
		name: "Lightning Run",
		description: "Ride a sharp zigzag from the clouds to the ground.",
		maze: LEVEL_THREE_MAZE,
	},
	{
		number: 4,
		name: "Spiral Dive",
		description: "Follow the coil inward without losing your way back out.",
		maze: LEVEL_FOUR_MAZE,
	},
];
