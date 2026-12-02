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
      this.customers = [];
      this.employeeSprites = [];
      this.nextCustomerAt = 0;
      this.nextStaffSyncAt = 0;
    }

    createCharacterTextures() {
      const makeCharacter = (key, shirt, hair) => {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0x30251e).fillRect(8, 2, 16, 8);
        g.fillStyle(hair).fillRect(9, 3, 14, 5);
        g.fillStyle(0xe8b987).fillRect(9, 8, 14, 10);
        g.fillStyle(0x25221f).fillRect(12, 12, 2, 2).fillRect(19, 12, 2, 2);
        g.fillStyle(shirt).fillRect(6, 18, 20, 10);
        g.fillStyle(0xead6b2).fillRect(7, 27, 7, 4).fillRect(18, 27, 7, 4);
        g.generateTexture(key, 32, 32);
        g.destroy();
      };
      makeCharacter("marktivo-customer", 0x426b9c, 0x493326);
      makeCharacter("marktivo-employee", 0x3f8156, 0x302820);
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
      this.createCharacterTextures();
      this.createWorldMap();
      this.createLightingOverlay();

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

    createLightingOverlay() {
      this.lightingOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x101a38, 0)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(10000);
      this.scale.on("resize", size => {
        if (this.lightingOverlay) this.lightingOverlay.setSize(size.width, size.height);
      });
      this.updateLighting();
    }

    updateLighting() {
      if (!this.lightingOverlay) return;
      const state = this.getManagementState();
      const minute = state && Number.isFinite(state.minute) ? state.minute : 480;
      let darkness = 0;
      if (minute > 1020) darkness = Math.min(0.58, (minute - 1020) / 180 * 0.58);
      this.lightingOverlay.setFillStyle(0x101a38, darkness);
    }

    getManagementState() {
      try {
        return window.marktivoManagement && window.marktivoManagement.state ? window.marktivoManagement.state() : null;
      } catch (_) { return null; }
    }

    spawnCustomer() {
      if (this.customers.length >= 8) return;
      const sprite = this.add.sprite(900, 1015, "marktivo-customer").setDepth(5).setScale(0.9);
      this.customers.push({ sprite: sprite, targetX: Phaser.Math.Between(570, 1210), targetY: Phaser.Math.Between(430, 790), leaving: false, createdAt: this.time.now });
    }

    syncEmployees() {
      const state = this.getManagementState();
      const staff = state && Array.isArray(state.staff) ? state.staff : [];
      if (staff.length === this.employeeSprites.length) return;
      this.employeeSprites.forEach(employee => employee.destroy());
      this.employeeSprites = [];
      const positions = [{x:1120,y:770},{x:1160,y:770},{x:1060,y:690},{x:740,y:520},{x:900,y:520},{x:1050,y:520}];
      staff.forEach((worker, index) => {
        const pos = positions[index % positions.length];
        const body = this.add.sprite(0, 0, "marktivo-employee").setScale(0.9);
        const tag = this.add.text(0, 20, worker.role === "Kassierer" ? "Kasse" : worker.role === "Regalauffüller" ? "Regale" : "Lager", { fontFamily: "monospace", fontSize: "8px", color: "#ffffff", backgroundColor: "#28543a", padding: {x:3,y:2} }).setOrigin(0.5);
        this.employeeSprites.push(this.add.container(pos.x, pos.y, [body, tag]).setDepth(5));
      });
    }

    updateCharacters() {
      const state = this.getManagementState();
      const now = this.time.now;
      if (now >= this.nextStaffSyncAt) { this.syncEmployees(); this.nextStaffSyncAt = now + 500; }
      if (state && state.open && now >= this.nextCustomerAt) { this.spawnCustomer(); this.nextCustomerAt = now + Phaser.Math.Between(3500, 6500); }
      this.customers = this.customers.filter(customer => {
        const sprite = customer.sprite;
        if (!sprite.active) return false;
        if (!customer.leaving && now - customer.createdAt > 9000) { customer.leaving = true; customer.targetX = 900; customer.targetY = 1015; }
        const dx = customer.targetX - sprite.x, dy = customer.targetY - sprite.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < 5) {
          if (customer.leaving) { sprite.destroy(); return false; }
          customer.targetX = Phaser.Math.Between(570, 1210); customer.targetY = Phaser.Math.Between(430, 790);
        } else {
          const step = Math.min(distance, 42 * this.game.loop.delta / 1000);
          sprite.x += dx / distance * step; sprite.y += dy / distance * step;
        }
        return true;
      });
    }

    update() {
      if (!window.marktivoGameStarted || window.marktivoPaused) {
        if (this.player) this.player.setVelocity(0, 0);
        return;
      }

      this.updateLighting();
      this.updateCharacters();
      if (!this.player || !this.keys) return;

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