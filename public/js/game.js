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
      this.touchDirection = { up:false, down:false, left:false, right:false };
      this.touchControls = null;
      this.keyboardUsed = false;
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
      this.playerWalkTween = this.tweens.add({ targets:this.player, scaleY:{from:1,to:0.91}, yoyo:true, repeat:-1, duration:150, paused:true, ease:"Sine.easeInOut" });
      this.physics.add.collider(this.player, this.mapLayer);

      this.keys = this.input.keyboard.addKeys({
        up: "W", down: "S", left: "A", right: "D",
        upArrow: "UP", downArrow: "DOWN", leftArrow: "LEFT", rightArrow: "RIGHT"
      });
      this.createTouchControls();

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

    createTouchControls() {
      const shell = document.getElementById("game-shell");
      if (!shell || this.touchControls) return;
      const controls = document.createElement("div");
      controls.id = "marktivo-touch-controls";
      controls.setAttribute("aria-label", "Touch-Steuerung");
      controls.innerHTML = '<button type="button" data-touch="up" aria-label="Nach oben">▲</button><button type="button" data-touch="left" aria-label="Nach links">◀</button><button type="button" data-touch="down" aria-label="Nach unten">▼</button><button type="button" data-touch="right" aria-label="Nach rechts">▶</button>';
      shell.appendChild(controls);
      this.touchControls = controls;
      const touchCapable = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || (navigator.maxTouchPoints || 0) > 0;
      controls.classList.toggle("visible", !!touchCapable);
      const releaseAll = () => Object.keys(this.touchDirection).forEach(key => { this.touchDirection[key] = false; });
      controls.querySelectorAll("[data-touch]").forEach(button => {
        const direction = button.dataset.touch;
        button.addEventListener("pointerdown", event => {
          event.preventDefault();
          if (!window.marktivoGameStarted || window.marktivoPaused) return;
          button.setPointerCapture?.(event.pointerId);
          this.touchDirection[direction] = true;
          button.classList.add("pressed");
        });
        const release = event => {
          if (event) event.preventDefault();
          this.touchDirection[direction] = false;
          button.classList.remove("pressed");
        };
        button.addEventListener("pointerup", release);
        button.addEventListener("pointercancel", release);
        button.addEventListener("lostpointercapture", release);
      });
      window.addEventListener("blur", releaseAll);
      document.addEventListener("keydown", event => {
        if (event.key && event.key.length === 1 || ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Escape"].includes(event.key)) {
          this.keyboardUsed = true;
          controls.classList.remove("visible");
          releaseAll();
        }
      }, true);
    }

    createLightingOverlay() {
      this.lightingOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x101a38, 0)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(10000);
      const glow = this.make.graphics({x:0,y:0,add:false});
      for (let radius=94; radius>=8; radius-=6) {
        const strength = 0.006 + (1 - radius / 100) * 0.018;
        glow.fillStyle(0xffd98a, strength);
        glow.fillCircle(100, 100, radius);
      }
      glow.generateTexture("marktivo-lamp-glow", 200, 200);
      glow.destroy();
      this.lampLights = [];
      this.lampSignature = "";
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

      const lamps = (state && state.placed || []).filter(item => item.type === "lamp");
      const signature = lamps.map(item => Math.round(item.x)+":"+Math.round(item.y)).join("|");
      if (signature !== this.lampSignature) {
        this.lampLights.forEach(light => light.destroy());
        this.lampLights = lamps.map(item => this.add.image(item.x, item.y, "marktivo-lamp-glow")
          .setDepth(10001).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
        this.lampSignature = signature;
      }
      this.lampLights.forEach((light, index) => {
        const lamp = lamps[index];
        if (!lamp) return;
        light.setPosition(lamp.x, lamp.y);
        light.setVisible(darkness > 0);
        light.setAlpha(Math.min(1, darkness / 0.58));
      });
    }

    getManagementState() {
      try {
        return window.marktivoManagement && window.marktivoManagement.state ? window.marktivoManagement.state() : null;
      } catch (_) { return null; }
    }

    findWalkPath(start, end, state) {
      const size = 32, cols = 56, rows = 40;
      const furniture = (state && state.placed || []).filter(o => !["lamp","plant"].includes(o.type)).map(o => {
        const rotated = (o.rotation || 0) % 180 === 90;
        const w = (rotated ? 1 : (["shelf","fridge","freezer","checkout"].includes(o.type) ? 2 : 1)) * size;
        const h = (rotated ? (["shelf","fridge","freezer","checkout"].includes(o.type) ? 2 : 1) : 1) * size;
        return {left:o.x-w/2-9,right:o.x+w/2+9,top:o.y-h/2-9,bottom:o.y+h/2+9};
      });
      const walkable = (x,y) => {
        if (x<0 || y<0 || x>=cols || y>=rows) return false;
        const wx=x*size+size/2, wy=y*size+size/2;
        const tile=this.mapLayer && this.mapLayer.getTileAtWorldXY(wx,wy,true);
        if (tile && tile.collides) return false;
        return !furniture.some(r=>wx>r.left&&wx<r.right&&wy>r.top&&wy<r.bottom);
      };
      const cell=p=>({x:Phaser.Math.Clamp(Math.floor(p.x/size),0,cols-1),y:Phaser.Math.Clamp(Math.floor(p.y/size),0,rows-1)});
      const nearest=(p)=>{
        const origin=cell(p);
        if(walkable(origin.x,origin.y)) return origin;
        for(let radius=1;radius<6;radius++) for(let y=-radius;y<=radius;y++) for(let x=-radius;x<=radius;x++){
          if(Math.abs(x)!==radius&&Math.abs(y)!==radius) continue;
          const q={x:origin.x+x,y:origin.y+y}; if(walkable(q.x,q.y)) return q;
        }
        return origin;
      };
      const from=nearest(start), to=nearest(end), key=p=>p.x+","+p.y;
      const queue=[from], previous=new Map([[key(from),null]]), dirs=[[1,0],[-1,0],[0,1],[0,-1]];
      let found=null;
      for(let head=0;head<queue.length;head++){
        const p=queue[head], k=key(p);
        if(p.x===to.x&&p.y===to.y){found=p;break;}
        for(const d of dirs){const n={x:p.x+d[0],y:p.y+d[1]},nk=key(n);if(walkable(n.x,n.y)&&!previous.has(nk)){previous.set(nk,k);queue.push(n);}}
      }
      if(!found) return [{x:end.x,y:end.y}];
      const route=[]; let k=key(found);
      while(k){const [x,y]=k.split(",").map(Number);route.push({x:x*size+size/2,y:y*size+size/2});k=previous.get(k);}
      route.reverse(); route.shift(); route.push({x:end.x,y:end.y}); return route;
    }

    routeThrough(points,state) {
      const route=[]; let current=points[0];
      for(let i=1;i<points.length;i++){const part=this.findWalkPath(current,points[i],state);route.push(...part);current=points[i];}
      return route;
    }

    spawnCustomer() {
      const state = this.getManagementState();
      if (this.customers.length >= 6 || !state || !state.open) return;
      const shelves = (state.placed || []).filter(o => ["shelf", "fridge", "freezer"].includes(o.type));
      const checkouts = (state.placed || []).filter(o => ["checkout", "sb"].includes(o.type));
      if (!shelves.length || !checkouts.length) return;
      const shelf = Phaser.Utils.Array.GetRandom(shelves);
      const checkout = Phaser.Utils.Array.GetRandom(checkouts);
      const sprite = this.add.sprite(900, 970, "marktivo-customer").setDepth(5).setScale(0.9);
      const bob = this.tweens.add({ targets: sprite, scaleY: { from: 0.9, to: 1.02 }, yoyo: true, repeat: -1, duration: 190, ease: "Sine.easeInOut" });
      const goodsBadge = this.add.text(900, 0, "… SUCHT", {
        fontFamily:"monospace",fontSize:"9px",fontStyle:"bold",color:"#fff4d2",
        backgroundColor:"#344d38",padding:{x:4,y:3}
      }).setOrigin(0.5).setDepth(8);
      this.customers.push({
        sprite, bob, goodsBadge, shelf,
        hasGoods: null,
        path: this.routeThrough([{x:900,y:970},{x:900,y:830},{x:shelf.x,y:shelf.y+42},{x:checkout.x,y:checkout.y+42},{x:900,y:830},{x:900,y:970}],state),
        pathIndex: 0, waitUntil: 0, phase: "enter"
      });
    }

    syncEmployees() {
      const state = this.getManagementState();
      const staff = state && Array.isArray(state.staff) ? state.staff : [];
      const signature = staff.map(x => x.id + ":" + x.role).join("|");
      if (signature === this.employeeSignature) return;
      this.employeeSignature = signature;
      this.employeeSprites.forEach(employee => { if (employee.bob) employee.bob.remove(); employee.container.destroy(); });
      this.employeeSprites = [];
      staff.forEach((worker, index) => {
        const body = this.add.sprite(0, 0, "marktivo-employee").setScale(0.9);
        const tagText = worker.role === "Kassierer" ? "KASSE" : (worker.permanentStockRole || worker.role === "Lager- & Regalmitarbeiter") ? "LAGER/REGAL" : worker.role === "Regalauffüller" ? "REGAL" : "LAGER";
        const tag = this.add.text(0, 20, tagText, {fontFamily:"monospace",fontSize:"8px",color:"#ffffff",backgroundColor:"#28543a",padding:{x:3,y:2}}).setOrigin(0.5);
        const container = this.add.container(900 + (index % 3) * 24, 800 + Math.floor(index / 3) * 24, [body, tag]).setDepth(5);
        const bob = this.tweens.add({targets:body,y:{from:0,to:-3},angle:{from:-3,to:3},yoyo:true,repeat:-1,duration:360+(index%3)*70,ease:"Sine.easeInOut"});
        this.employeeSprites.push({worker,container,body,bob,phase:index*1.7});
      });
    }

    updateCharacters() {
      const state = this.getManagementState(), now = this.time.now;
      if (now >= this.nextStaffSyncAt) { this.syncEmployees(); this.nextStaffSyncAt = now + 500; }
      if (state && state.open && now >= this.nextCustomerAt) { this.spawnCustomer(); this.nextCustomerAt = now + Phaser.Math.Between(2500, 4200); }
      this.customers = this.customers.filter(customer => {
        const sprite = customer.sprite;
        if (!sprite.active) { if (customer.goodsBadge) customer.goodsBadge.destroy(); return false; }
        if (customer.goodsBadge) customer.goodsBadge.setPosition(sprite.x, sprite.y - 27);
        if (customer.phase === "manualCheckout" || customer.waitUntil > now) return true;
        const target = customer.path[customer.pathIndex];
        if (!target) { if (customer.bob) customer.bob.remove(); if (customer.goodsBadge) customer.goodsBadge.destroy(); sprite.destroy(); return false; }
        const dx = target.x - sprite.x, dy = target.y - sprite.y, distance = Math.hypot(dx, dy);
        if (distance < 7) {
          if (customer.phase === "shelf") {
            const productId = customer.shelf && customer.shelf.productId;
            customer.hasGoods = !!(productId && state && Number(state.stock && state.stock[productId]) > 0);
            if (customer.goodsBadge) {
              customer.goodsBadge.setText(customer.hasGoods ? "✓ WARE" : "✕ LEER");
              customer.goodsBadge.setStyle({color:customer.hasGoods?"#d9ffd0":"#ffd0c7",backgroundColor:customer.hasGoods?"#285b35":"#713e34"});
            }
            customer.phase = "checkout"; customer.pathIndex++;
          }
          else if (customer.phase === "checkout") {
            const hasCashier = state && Array.isArray(state.staff) && state.staff.some(x => x.role === "Kassierer");
            if (hasCashier) {
              if (window.marktivoManagement && window.marktivoManagement.completeSale) window.marktivoManagement.completeSale();
              customer.phase = "exit"; customer.pathIndex++;
            } else {
              customer.phase = "manualCheckout";
              if (window.marktivoManagement && window.marktivoManagement.openRegister) window.marktivoManagement.openRegister(customer);
              customer.waitUntil = Number.MAX_SAFE_INTEGER;
            }
          } else {
            customer.pathIndex++;
            if (customer.pathIndex === 2) customer.phase = "shelf";
          }
          if (customer.pathIndex >= customer.path.length) { if (customer.bob) customer.bob.remove(); sprite.destroy(); return false; }
          customer.waitUntil = now + (customer.phase === "checkout" ? 1100 : 120);
          return true;
        }
        sprite.setFlipX(dx < 0);
        const step = Math.min(distance, 58 * this.game.loop.delta / 1000);
        sprite.x += dx / distance * step; sprite.y += dy / distance * step;
        return true;
      });
      const shelves = (state && state.placed || []).filter(o => ["shelf","fridge","freezer"].includes(o.type));
      const checkout = (state && state.placed || []).find(o => o.type === "checkout" || o.type === "sb");
      this.employeeSprites.forEach(employee => {
        const role = employee.worker.role;
        let target = null;
        if (role === "Kassierer" && checkout) target = {x:checkout.x,y:checkout.y+42};
        else if ((role === "Regalauffüller" || role === "Lager- & Regalmitarbeiter") && shelves.length) {
          const shelf = shelves[Math.floor((now / 3200 + employee.phase) % shelves.length)];
          target = {x:shelf.x,y:shelf.y+38};
        } else if (role === "Lagerarbeiter") target = {x:900,y:900};
        if ((employee.worker.permanentStockRole || role === "Lager- & Regalmitarbeiter") && (!shelves.length || Math.floor(now / 5000) % 2 === 1)) target = {x:900,y:900};
        if (!target) return;
        const c = employee.container;
        const goalKey = Math.round(target.x/16)+":"+Math.round(target.y/16);
        if (employee.routeGoal !== goalKey || !employee.route || !employee.route.length) {
          employee.routeGoal = goalKey;
          employee.route = this.findWalkPath({x:c.x,y:c.y},target,state);
        }
        let waypoint = employee.route[0];
        if (waypoint) {
          const dx=waypoint.x-c.x, dy=waypoint.y-c.y, dist=Math.hypot(dx,dy);
          if(dist<7) employee.route.shift();
          else {const step=Math.min(dist,34*this.game.loop.delta/1000);c.x+=dx/dist*step;c.y+=dy/dist*step;employee.body.setFlipX(dx<0);}
        } else employee.body.setFlipX(false);
      });
    }

    finishManualCheckout() {
      const customer = this.customers.find(c => c.phase === "manualCheckout");
      if (!customer) return;
      customer.phase = "exit";
      customer.pathIndex++;
      customer.waitUntil = this.time.now + 100;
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
      if (this.keys.left.isDown || this.keys.leftArrow.isDown || this.touchDirection.left) x -= 1;
      if (this.keys.right.isDown || this.keys.rightArrow.isDown || this.touchDirection.right) x += 1;
      if (this.keys.up.isDown || this.keys.upArrow.isDown || this.touchDirection.up) y -= 1;
      if (this.keys.down.isDown || this.keys.downArrow.isDown || this.touchDirection.down) y += 1;

      var direction = new Phaser.Math.Vector2(x, y);
      if (direction.length() > 0) direction.normalize();
      if (direction.length() > 0) { this.playerWalkTween.resume(); this.player.setFlipX(direction.x < 0); }
      else { this.playerWalkTween.pause(); this.player.setScale(1); }
      var vx=direction.x*150, vy=direction.y*150;
      var management=window.marktivoManagement;
      var state=management&&management.state?management.state():null;
      var obstacles=(state&&state.placed||[]).filter(o=>!["lamp","plant"].includes(o.type)).map(o=>{
        var long=["shelf","fridge","freezer","checkout"].includes(o.type);
        var rotated=(o.rotation||0)%180===90;
        var w=(rotated?1:(long?2:1))*32, h=(rotated?(long?2:1):1)*32;
        return {left:o.x-w/2-2,right:o.x+w/2+2,top:o.y-h/2-2,bottom:o.y+h/2+2};
      });
      var body=this.player.body;
      var blocked=(dx,dy)=>{
        var left=body.x+dx, right=left+body.width, top=body.y+dy, bottom=top+body.height;
        return obstacles.some(r=>right>r.left&&left<r.right&&bottom>r.top&&top<r.bottom);
      };
      var dt=this.game.loop.delta/1000;
      if(vx&&blocked(vx*dt,0))vx=0;
      if(vy&&blocked(0,vy*dt))vy=0;
      this.player.setVelocity(vx,vy);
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