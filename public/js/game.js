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
      this.walls = null;
    }

    createTexture(key, draw, width, height) {
      var graphics = this.make.graphics({ x: 0, y: 0, add: false });
      draw(graphics);
      graphics.generateTexture(key, width, height);
      graphics.destroy();
    }

    create() {
      this.createTexture("grass-tile", function (g) {
        g.fillStyle(0x47764a).fillRect(0, 0, 32, 32);
        g.fillStyle(0x52824f).fillRect(4, 5, 3, 3).fillRect(22, 18, 4, 2);
        g.fillStyle(0x3e6943).fillRect(14, 9, 2, 4).fillRect(7, 25, 3, 2);
      }, 32, 32);
      this.createTexture("floor-tile", function (g) {
        g.fillStyle(0xc3b88d).fillRect(0, 0, 32, 32);
        g.lineStyle(1, 0xb0a57e, 0.7).strokeRect(0, 0, 32, 32);
        g.fillStyle(0xd0c49a).fillRect(3, 3, 2, 2);
      }, 32, 32);
      this.createTexture("wall-tile", function (g) {
        g.fillStyle(0x77543b).fillRect(0, 0, 32, 32);
        g.fillStyle(0x966d49).fillRect(0, 0, 32, 5);
        g.fillStyle(0x4e392b).fillRect(0, 27, 32, 5);
        g.lineStyle(1, 0x5c422f).strokeRect(0, 0, 32, 32);
      }, 32, 32);
      this.createTexture("player-sprite", function (g) {
        g.fillStyle(0x263323).fillRect(8, 3, 16, 8);
        g.fillStyle(0xe4b77b).fillRect(10, 7, 12, 10);
        g.fillStyle(0x344f85).fillRect(7, 17, 18, 10);
        g.fillStyle(0xf0d4a0).fillRect(5, 18, 3, 7).fillRect(24, 18, 3, 7);
        g.fillStyle(0x4b3329).fillRect(8, 26, 6, 4).fillRect(18, 26, 6, 4);
        g.fillStyle(0x202820).fillRect(13, 11, 2, 2).fillRect(19, 11, 2, 2);
      }, 32, 32);

      this.physics.world.setBounds(0, 0, 1800, 1300);
      this.add.tileSprite(0, 0, 1800, 1300, "grass-tile").setOrigin(0);

      // Zufahrt und Eingangsbereich
      this.add.rectangle(900, 1010, 520, 170, 0x9a9a82).setStrokeStyle(4, 0x777765);
      this.add.rectangle(900, 910, 180, 34, 0xb6b29a);

      // Das erste, noch leere Ladenlokal
      this.add.tileSprite(900, 620, 800, 520, "floor-tile");
      this.add.rectangle(900, 620, 800, 520, 0x000000, 0).setStrokeStyle(5, 0x403629);

      this.walls = this.physics.add.staticGroup();
      this.addWall(900, 360, 800, 32);
      this.addWall(500, 620, 32, 520);
      this.addWall(1300, 620, 32, 520);
      this.addWall(670, 880, 340, 32);
      this.addWall(1130, 880, 340, 32);

      this.add.text(900, 410, "MARKTIVO · DEIN MARKT", {
        fontFamily: "monospace", fontSize: "16px", color: "#786b4f",
        fontStyle: "bold", resolution: 2
      }).setOrigin(0.5).setAlpha(0.75);

      this.player = this.physics.add.sprite(900, 810, "player-sprite");
      this.player.setDepth(3);
      this.player.setCollideWorldBounds(true);
      this.player.body.setSize(16, 14).setOffset(8, 15);
      this.physics.add.collider(this.player, this.walls);

      this.keys = this.input.keyboard.addKeys({
        up: "W", down: "S", left: "A", right: "D",
        upArrow: "UP", downArrow: "DOWN", leftArrow: "LEFT", rightArrow: "RIGHT"
      });

      this.cameras.main.setBounds(0, 0, 1800, 1300);
      this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
      this.cameras.main.setZoom(1.25);
      this.input.on("wheel", function (_pointer, _objects, _dx, dy) {
        this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom - dy * 0.001, 0.7, 1.8));
      }, this);

      window.marktivoGameScene = this;
      window.marktivoSetZoom = (value) => this.cameras.main.setZoom(Phaser.Math.Clamp(value, 0.7, 1.8));
    }

    addWall(x, y, width, height) {
      var wall = this.walls.create(x, y, "wall-tile");
      wall.setDisplaySize(width, height);
      wall.refreshBody();
      wall.setDepth(2);
      return wall;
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
    type: Phaser.AUTO,
    parent: "game-canvas",
    width: 1280,
    height: 720,
    backgroundColor: "#47764a",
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