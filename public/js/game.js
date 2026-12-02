(function () {
  "use strict";

  if (!window.Phaser) {
    window.addEventListener("load", function () {
      var target = document.getElementById("game-canvas");
      if (target) target.textContent = "Die Spiel-Engine konnte nicht geladen werden. Bitte lade die Seite neu.";
    });
    return;
  }

  class MarketScene extends Phaser.Scene {
    constructor() {
      super("MarketScene");
      this.player = null;
      this.keys = null;
      this.mapLayer = null;
    }

    createTileAtlas() {
      var graphics = this.make.graphics({ x: 0, y: 0, add: false });
      // Tile 0: grass
      graphics.fillStyle(0x47764a).fillRect(0, 0, 32, 32);
      graphics.fillStyle(0x52824f).fillRect(4, 5, 3, 3).fillRect(22, 18, 4, 2);
      graphics.fillStyle(0x3e6943).fillRect(14, 9, 2, 4).fillRect(7, 25, 3, 2);
      // Tile 1: shop floor
      graphics.fillStyle(0xc3b88d).fillRect(32, 0, 32, 32);
      graphics.fillStyle(0xb0a57e, 0.7).fillRect(32, 0, 32, 1).fillRect(32, 31, 32, 1).fillRect(32, 0, 1, 32).fillRect(63, 0, 1, 32);
      graphics.fillStyle(0xd0c49a).fillRect(35, 3, 2, 2);
      // Tile 2: wall
      graphics.fillStyle(0x77543b).fillRect(64, 0, 32, 32);
      graphics.fillStyle(0x966d49).fillRect(64, 0, 32, 5);
      graphics.fillStyle(0x4e392b).fillRect(64, 27, 32, 5);
      graphics.lineStyle(1, 0x5c422f).strokeRect(64, 0, 32, 32);
      graphics.generateTexture("marktivo-tiles", 96, 32);
      graphics.destroy();
    }

    createPlayerTexture() {
      var graphics = this.make.graphics({ x: 0, y: 0, add: false });
      graphics.fillStyle(0x263323).fillRect(8, 3, 16, 8);
      graphics.fillStyle(0xe4b77b).fillRect(10, 7, 12, 10);
      graphics.fillStyle(0x344f85).fillRect(7, 17, 18, 10);
      graphics.fillStyle(0xf0d4a0).fillRect(5, 18, 3, 7).fillRect(24, 18, 3, 7);
      graphics.fillStyle(0x4b3329).fillRect(8, 26, 6, 4).fillRect(18, 26, 6, 4);
      graphics.fillStyle(0x202820).fillRect(13, 11, 2, 2).fillRect(19, 11, 2, 2);
      graphics.generateTexture("player-sprite", 32, 32);
      graphics.destroy();
    }

    createWorldMap() {
      var columns = 56;
      var rows = 40;
      var data = Array.from({ length: rows }, function () {
        return Array(columns).fill(0);
      });

      // Rasterbasierte Ladenfläche: 26 x 18 Felder, mit Eingang an der Südseite.
      var left = 15, right = 40, top = 10, bottom = 27;
      for (var y = top + 1; y < bottom; y++) {
        for (var x = left + 1; x < right; x++) data[y][x] = 1;
      }
      for (var x = left; x <= right; x++) {
        data[top][x] = 2;
        if (x < 27 || x > 29) data[bottom][x] = 2;
      }
      for (var y = top; y <= bottom; y++) {
        data[y][left] = 2;
        data[y][right] = 2;
      }

      var map = this.make.tilemap({ data: data, tileWidth: 32, tileHeight: 32 });
      var tileset = map.addTilesetImage("marktivo-tiles", "marktivo-tiles", 32, 32, 0, 0);
      this.mapLayer = map.createLayer(0, tileset, 0, 0);
      this.mapLayer.setDepth(1);
      this.mapLayer.setCollision([2]);

      // Einfahrt und Vorplatz außerhalb des Gebäudes.
      this.add.rectangle(900, 1080, 560, 150, 0x9a9a82).setStrokeStyle(4, 0x777765).setDepth(0);
      this.add.rectangle(900, 970, 180, 34, 0xb6b29a).setDepth(0);
      this.add.text(900, 410, "MARKTIVO · DEIN MARKT", {
        fontFamily: "monospace", fontSize: "16px", color: "#786b4f",
        fontStyle: "bold", resolution: 2
      }).setOrigin(0.5).setAlpha(0.75).setDepth(2);
    }

    create() {
      this.createTileAtlas();
      this.createPlayerTexture();
      this.createWorldMap();

      this.physics.world.setBounds(0, 0, 1792, 1280);
      this.player = this.physics.add.sprite(900, 810, "player-sprite");
      this.player.setDepth(3);
      this.player.setCollideWorldBounds(true);
      this.player.body.setSize(16, 14).setOffset(8, 15);
      this.physics.add.collider(this.player, this.mapLayer);

      this.keys = this.input.keyboard.addKeys({
        up: "W", down: "S", left: "A", right: "D",
        upArrow: "UP", downArrow: "DOWN", leftArrow: "LEFT", rightArrow: "RIGHT"
      });

      this.cameras.main.setBounds(0, 0, 1792, 1280);
      this.cameras.main.roundPixels = true;
      this.cameras.main.startFollow(this.player, true, 1, 1);
      this.cameras.main.setZoom(1.25);
      this.input.on("wheel", function (_pointer, _objects, _dx, dy) {
        this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom - dy * 0.001, 0.7, 1.8));
      }, this);

      window.marktivoGameScene = this;
      window.marktivoSetZoom = (value) => this.cameras.main.setZoom(Phaser.Math.Clamp(value, 0.7, 1.8));
    }

    update() {
      if (!this.player || !this.keys || !window.marktivoGameStarted || window.marktivoPaused) {
        if (this.player) this.player.setVelocity(0, 0);
        return;
      }

      var x = 0;
      var y = 0;
      if (this.keys.left.isDown || this.keys.leftArrow.isDown) x -= 1;
      if (this.keys.right.isDown || this.keys.rightArrow.isDown) x += 1;
      if (this.keys.up.isDown || this.keys.upArrow.isDown) y -= 1;
      if (this.keys.down.isDown || this.keys.downArrow.isDown) y += 1;

      var direction = new Phaser.Math.Vector2(x, y);
      if (direction.length() > 0) direction.normalize();
      this.player.setVelocity(direction.x * 150, direction.y * 150);
    }
  }

  var config = {
    type: Phaser.CANVAS,
    parent: "game-canvas",
    width: 1280,
    height: 720,
    backgroundColor: "#47764a",
    transparent: false,
    pixelArt: true,
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: "arcade", arcade: { debug: false } },
    scene: [MarketScene]
  };

  window.marktivoGameStarted = false;
  window.marktivoPaused = false;
  window.marktivoGame = new Phaser.Game(config);
}());