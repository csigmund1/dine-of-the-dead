/** A tile position on the restaurant floor. col grows to the screen's lower right, row to its lower left. */
export interface Tile {
  col: number;
  row: number;
}

export const STARTING_FLOOR_SIZE = 6;

export function isOnFloor(tile: Tile, floorSize: number): boolean {
  return (
    Number.isInteger(tile.col) &&
    Number.isInteger(tile.row) &&
    tile.col >= 0 &&
    tile.row >= 0 &&
    tile.col < floorSize &&
    tile.row < floorSize
  );
}
