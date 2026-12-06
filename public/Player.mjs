class Player {
  constructor({ x = 0, y = 0, score = 0, id }) {
    this.x = x;
    this.y = y;
    this.score = score;
    this.id = id;
    this.size = 30; // avatar is a size x size square (top-left at x, y)
  }

  // dir: "up" | "down" | "left" | "right", speed: pixels to move
  movePlayer(dir, speed) {
    switch (dir) {
      case 'up':
        this.y -= speed;
        break;
      case 'down':
        this.y += speed;
        break;
      case 'left':
        this.x -= speed;
        break;
      case 'right':
        this.x += speed;
        break;
    }
  }

  // true when the player's avatar overlaps the collectible (AABB check)
  collision(item) {
    const itemSize = item.size || 20;
    return (
      this.x < item.x + itemSize &&
      this.x + this.size > item.x &&
      this.y < item.y + itemSize &&
      this.y + this.size > item.y
    );
  }

  // returns e.g. "Rank: 2/5" based on score (higher score = better rank)
  calculateRank(arr) {
    const better = arr.filter((p) => p.score > this.score).length;
    return `Rank: ${better + 1}/${arr.length}`;
  }
}

try {
  module.exports = Player;
} catch (e) {}

export default Player;
