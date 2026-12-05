import { GRID_WIDTH, TILE_SIZE } from '../Constants';
import Level from '../model/Level';
import { Prop, Tile, TileKind } from '../model/Tile';

const FLOOR_BY_HEIGHT: Record<number, string> = {
	[-1]: 'rgb(70,70,70)',
	0: 'rgb(138,138,138)',
	1: 'rgb(190,190,190)',
};

const KIND_COLORS: Partial<Record<TileKind, string>> = {
	[TileKind.Rock]: 'rgb(25,25,25)',
	[TileKind.Wall]: 'rgb(53,53,53)',
	[TileKind.Door]: 'rgb(170,108,57)',
	[TileKind.Bridge]: 'rgb(130,100,70)',
	[TileKind.Pillar]: 'rgb(15,15,15)',
};

const PROP_COLORS: Record<Prop, string> = {
	[Prop.Torch]: 'rgb(230,90,40)',
	[Prop.Barrel]: 'rgb(120,80,40)',
	[Prop.Crate]: 'rgb(180,140,90)',
	[Prop.Chest]: 'rgb(220,180,40)',
	[Prop.Brazier]: 'rgb(200,40,40)',
	[Prop.Spikes]: 'rgb(230,230,230)',
	[Prop.Rubble]: 'rgb(90,90,90)',
};

/** 2D canvas top-down debug view of a level. */
class Renderer {
	public level: Level;
	public canvas: HTMLCanvasElement;
	public context: CanvasRenderingContext2D;
	public gridEnabled = false;

	constructor(options: { level: Level; canvas: HTMLCanvasElement }) {
		this.level = options.level;
		this.canvas = options.canvas;
		const context = this.canvas.getContext('2d');
		if (!context) {
			throw new Error('2D canvas context not available');
		}
		this.context = context;
		this.resizeHandler();
	}

	resizeHandler() {
		this.canvas.width = this.level.width * this.getTileSize();
		this.canvas.height = this.level.height * this.getTileSize();
	}
	getTileSize() {
		return TILE_SIZE + (this.gridEnabled ? GRID_WIDTH : 0);
	}
	clearCanvas() {
		this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
	}
	draw() {
		this.clearCanvas();
		for (let y = 0; y < this.level.height; y++) {
			for (let x = 0; x < this.level.width; x++) {
				this.drawTile(x, y, this.level.get(x, y)!);
			}
		}
		if (this.gridEnabled) {
			this.drawGrid();
		}
	}

	drawTile(x: number, y: number, tile: Tile) {
		const size = this.getTileSize();
		const context = this.context;
		const color =
			KIND_COLORS[tile.kind] ??
			FLOOR_BY_HEIGHT[tile.height] ??
			FLOOR_BY_HEIGHT[0];
		context.fillStyle = color;
		context.fillRect(x * size, y * size, TILE_SIZE, TILE_SIZE);

		if (tile.kind === TileKind.Stairs) {
			// steps across the uphill direction
			context.strokeStyle = 'rgb(40,40,40)';
			context.beginPath();
			for (let i = 1; i < 4; i++) {
				const offset = (i * TILE_SIZE) / 4;
				if (tile.facing === 'N' || tile.facing === 'S') {
					context.moveTo(x * size, y * size + offset);
					context.lineTo(x * size + TILE_SIZE, y * size + offset);
				} else {
					context.moveTo(x * size + offset, y * size);
					context.lineTo(x * size + offset, y * size + TILE_SIZE);
				}
			}
			context.stroke();
		}

		for (const prop of tile.props) {
			context.fillStyle = PROP_COLORS[prop];
			const inset = prop === Prop.Rubble ? 6 : 4;
			context.fillRect(
				x * size + inset,
				y * size + inset,
				TILE_SIZE - inset * 2,
				TILE_SIZE - inset * 2,
			);
		}
	}

	drawGrid() {
		const context = this.context;
		context.strokeStyle = 'rgb(0,0,0)';
		context.lineWidth = GRID_WIDTH;
		context.beginPath();
		for (let i = 1; i <= this.level.width; i++) {
			const realX = i * this.getTileSize();
			context.moveTo(realX, 0);
			context.lineTo(realX, this.level.height * this.getTileSize());
		}
		for (let j = 1; j <= this.level.height; j++) {
			const realY = j * this.getTileSize();
			context.moveTo(0, realY);
			context.lineTo(this.level.width * this.getTileSize(), realY);
		}
		context.stroke();
	}
}

export default Renderer;
