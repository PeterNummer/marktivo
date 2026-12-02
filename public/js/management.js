(function(){
"use strict";
const KEY="marktivo-management-v1",GRID=32;
const products=[
{id:"ap",name:"Äpfel",cat:"Obst & Gemüse",cost:.65,price:1.29},{id:"ba",name:"Bananen",cat:"Obst & Gemüse",cost:.75,price:1.49},{id:"mi",name:"Milch",cat:"Milchprodukte",cost:.79,price:1.39},{id:"ka",name:"Käse",cat:"Milchprodukte",cost:1.45,price:2.49},{id:"wa",name:"Mineralwasser",cat:"Getränke",cost:.35,price:.79},{id:"sa",name:"Orangensaft",cat:"Getränke",cost:.85,price:1.59},{id:"br",name:"Brot",cat:"Backwaren",cost:.95,price:1.79},{id:"sc",name:"Schokolade",cat:"Süßigkeiten",cost:.72,price:1.49},{id:"ch",name:"Chips",cat:"Snacks",cost:.88,price:1.79},{id:"nu",name:"Nudeln",cat:"Lebensmittel",cost:.62,price:1.19},{id:"pi",name:"Tiefkühlpizza",cat:"Tiefkühl",cost:1.75,price:2.99}];
const furniture=[
{id:"shelf",name:"Warenregal",price:180,w:2,h:1,color:0x98683f},
{id:"fridge",name:"Kühlregal",price:420,w:2,h:1,color:0x79b9cc},
{id:"freezer",name:"Tiefkühltruhe",price:390,w:2,h:1,color:0x91c4df},
{id:"checkout",name:"Kasse",price:550,w:2,h:1,color:0x9b7049},
{id:"sb",name:"SB-Kasse",price:700,w:1,h:1,color:0x6f9b72},
{id:"lamp",name:"Lampe",price:90,w:1,h:1,color:0xe9d27d},
{id:"plant",name:"Pflanze",price:65,w:1,h:1,color:0x52884a}
];
const defaults={cash:10000,day:1,minute:480,open:false,stock:{},backstock:{},staff:[],placed:[],pendingOrders:[],sales:0,customers:0,served:0,debt:0,selected:null,speed:1};
let s;try{s=Object.assign({},defaults,JSON.parse(localStorage.getItem(KEY)||"{}"));}catch(e){s=Object.assign({},defaults);}
s.stock=s.stock||{};s.backstock=s.backstock||{};s.staff=s.staff||[];s.placed=s.placed||[];s.pendingOrders=s.pendingOrders||[];s.pendingOrders.forEach(o=>{if(!o.deliveryAt)o.deliveryAt=Date.now()+5000;});
products.forEach(p=>{if(typeof s.stock[p.id]!=="number")s.stock[p.id]=20;});
function isDisplayFurniture(o){return o&&["shelf","fridge","freezer"].includes(o.type);}
let initialShelfIndex=0;s.placed.forEach(o=>{if(isDisplayFurniture(o)&&!products.some(p=>p.id===o.productId)){o.productId=products[initialShelfIndex%products.length].id;initialShelfIndex++;}});
function ensureStockEmployee(){if(!s.staff.some(x=>x.permanentStockRole)){s.staff.unshift({id:"marktivo-stockkeeper",role:"Lager- & Regalmitarbeiter",wage:90,permanentStockRole:true});}s.staff=s.staff.filter(x=>x.role!=="Lagerarbeiter"&&x.role!=="Regalauffüller");}
ensureStockEmployee();
let root,toastTimer,preview=null,gameScene=null,buildMode=false,activeTab="build",placedVisuals=[],restockCounter=0,buildRotation=0,lastPointerX=0,lastPointerY=0;
const euro=n=>new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"}).format(n);
const time=()=>String(Math.floor(s.minute/60)).padStart(2,"0")+":"+String(s.minute%60).padStart(2,"0");
function say(t){let e=document.getElementById("mv-toast");if(!e){e=document.createElement("div");e.id="mv-toast";document.getElementById("game-shell").appendChild(e);}e.textContent=t;e.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove("show"),2200);}
function save(silent){localStorage.setItem(KEY,JSON.stringify(s));if(window.marktivoAccount)window.marktivoAccount.queueSave(s);if(!silent)say("Spielstand gespeichert");render();}
function item(type){return furniture.find(f=>f.id===type);}
function setBuildMode(type){s.selected=type||null;buildMode=!!type;if(root){root.classList.toggle("build-active",buildMode);document.getElementById("mv-build-note").textContent=buildMode?"Bau-Modus · Vorschau am Raster · Linksklick platzieren · Rechtsklick oder Umschalt+Linksklick verkaufen":"Bau-Modus beendet";root.querySelectorAll(".mv-build-card").forEach(b=>b.classList.toggle("selected",b.dataset.type===s.selected));}if(!buildMode)hidePreview();else say(item(type).name+" ausgewählt – Rastervorschau aktiv");}
function hidePreview(){if(preview){preview.destroy();preview=null;}}
function worldPoint(event){const canvas=document.querySelector("#game-canvas canvas");if(!canvas||!gameScene)return null;const rect=canvas.getBoundingClientRect();return gameScene.cameras.main.getWorldPoint(event.clientX-rect.left,event.clientY-rect.top);}
function dimensions(f,rotation){return rotation%180===90?{w:f.h,h:f.w}:{w:f.w,h:f.h};}
function snapped(point,f,rotation=0){const d=dimensions(f,rotation),left=Math.floor(point.x/GRID)*GRID,top=Math.floor(point.y/GRID)*GRID;return{x:left+d.w*GRID/2,y:top+d.h*GRID/2,left,top,right:left+d.w*GRID,bottom:top+d.h*GRID,w:d.w,h:d.h};}
function inStore(r){return r.left>=512&&r.top>=352&&r.right<=1280&&r.bottom<=864;}
function objectRect(o){const f=item(o.type);if(!f)return null;const d=dimensions(f,o.rotation||0);return{left:o.x-d.w*GRID/2,top:o.y-d.h*GRID/2,right:o.x+d.w*GRID/2,bottom:o.y+d.h*GRID/2};}
function overlaps(r,skip){return s.placed.some(o=>{if(o===skip)return false;const q=objectRect(o);return q&&r.left<q.right-0.01&&r.right>q.left+0.01&&r.top<q.bottom-0.01&&r.bottom>q.top+0.01;});}
function drawPreview(pointer){if(!gameScene||!buildMode)return;const f=item(s.selected);if(!f)return;const p=worldPoint({clientX:pointer.clientX,clientY:pointer.clientY});if(!p)return;const r=snapped(p,f,buildRotation),valid=inStore(r)&&!overlaps(r);if(!preview)preview=gameScene.add.graphics().setDepth(20);preview.clear();preview.lineStyle(2,valid?0x9cff86:0xff6666,1);preview.strokeRect(r.left+2,r.top+2,r.w*GRID-4,r.h*GRID-4);preview.lineStyle(1,valid?0x9cff86:0xff6666,.45);for(let x=0;x<=r.w;x++)preview.lineBetween(r.left+x*GRID,r.top,r.left+x*GRID,r.bottom);for(let y=0;y<=r.h;y++)preview.lineBetween(r.left,r.top+y*GRID,r.right,r.top+y*GRID);preview.fillStyle(valid?0x8be58b:0xff6666,.13);preview.fillRect(r.left,r.top,r.w*GRID,r.h*GRID);preview.setData("valid",valid);preview.setData("left",r.left);preview.setData("top",r.top);preview.setData("centerX",r.x);preview.setData("centerY",r.y);}
function drawFurniture(o){if(!gameScene)return;const f=item(o.type);if(!f)return;const d=dimensions(f,o.rotation||0),shadowW=d.w*GRID,shadowH=d.h*GRID;const shadow=gameScene.add.graphics().setDepth(3.8);shadow.fillStyle(0x000000,.22).fillRect(o.x-shadowW/2+3,o.y-shadowH/2+5,shadowW,shadowH);const w=f.w*GRID,h=f.h*GRID;const container=gameScene.add.container(o.x,o.y).setDepth(4);const g=gameScene.add.graphics();let stockLabel=null;const x=-w/2,y=-h/2;
g.fillStyle(f.color,1).fillRect(x,y,w,h);g.lineStyle(3,0x30271e,1).strokeRect(x+1.5,y+1.5,w-3,h-3);
if(o.type==="shelf"||o.type==="fridge"||o.type==="freezer"){g.fillStyle(0xffffff,.18);for(let i=1;i<=3;i++)g.fillRect(x+5,y+i*7,w-10,2);g.fillStyle(0xf7df9c,.9);for(let i=0;i<Math.max(3,f.w*3);i++)g.fillRect(x+7+i*9,y+3,4,3);if(o.type!=="shelf")g.lineStyle(2,0xffffff,.55).strokeRect(x+4,y+4,w-8,h-8);const assigned=products.find(p=>p.id===o.productId)||products[0];stockLabel=gameScene.add.text(0,y+h/2-5,assigned.name+": "+(Number(s.stock[assigned.id])||0),{fontFamily:"monospace",fontSize:"8px",color:"#fff4d2",backgroundColor:"#30271e",padding:{x:3,y:2}}).setOrigin(.5);}
else if(o.type==="checkout"||o.type==="sb"){g.fillStyle(0x343b32).fillRect(x+w-18,y+4,12,8);g.fillStyle(0xeee0ae).fillRect(x+6,y+5,Math.max(12,w-32),5);g.fillStyle(0x3c453a).fillRect(x+6,y+h-9,w-12,4);}
else if(o.type==="plant"){g.fillStyle(0x70472e).fillRect(x+10,y+h-10,w-20,7);g.fillStyle(0x4b9b4d).fillCircle(0,-2,9);g.fillStyle(0x75b95b).fillCircle(-5,1,5);g.fillCircle(5,1,5);}
else{g.fillStyle(0xfff0b0,.9).fillCircle(0,0,7);g.lineStyle(2,0x604c2c).strokeCircle(0,0,10);}
container.add(g);if(stockLabel)container.add(stockLabel);const label=gameScene.add.text(0,y+h/2-13,f.name,{fontFamily:"monospace",fontSize:"8px",color:"#fff4d2",backgroundColor:"#30271e",padding:{x:3,y:2}}).setOrigin(.5);container.add(label);container.setRotation((o.rotation||0)*Math.PI/180);placedVisuals.push({graphics:container,shadow:shadow,label:null});}
function redrawFurniture(){if(!gameScene)return;placedVisuals.forEach(v=>{if(v.graphics)v.graphics.destroy();if(v.shadow)v.shadow.destroy();if(v.label)v.label.destroy();});placedVisuals=[];s.placed.forEach(o=>drawFurniture(o));}
function removeFurniture(event){const p=worldPoint(event);if(!p)return;const idx=s.placed.findIndex(o=>{const r=objectRect(o);return r&&p.x>=r.left-2&&p.x<=r.right+2&&p.y>=r.top-2&&p.y<=r.bottom+2;});if(idx<0){say("Kein Möbelstück an dieser Stelle.");return;}const o=s.placed[idx],f=item(o.type);if(!f)return;s.cash+=Math.floor(f.price*.5);s.placed.splice(idx,1);redrawFurniture();save(true);say(f.name+" verkauft · 50 % erstattet");}
function placeFurniture(event){if(!buildMode||!s.selected)return;const f=item(s.selected),p=worldPoint(event);if(!f||!p)return;const r=snapped(p,f,buildRotation);if(!inStore(r))return say("Bitte innerhalb der Ladenfläche platzieren.");if(overlaps(r))return say("Der Platz ist bereits belegt.");if(s.cash<f.price)return say("Nicht genug Geld.");s.cash-=f.price;const placed={type:f.id,x:r.x,y:r.y,rotation:buildRotation};if(isDisplayFurniture(placed)){const used=s.placed.filter(isDisplayFurniture).map(o=>o.productId);placed.productId=(products.find(p=>!used.includes(p.id))||products[s.placed.filter(isDisplayFurniture).length%products.length]).id;}s.placed.push(placed);drawFurniture(placed);save(true);say(f.name+" platziert.");}
function showPage(name){activeTab=name;root.querySelectorAll("[data-page]").forEach(x=>x.hidden=x.dataset.page!==name);root.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x.dataset.tab===name));if(name!=="build")setBuildMode(null);}
function createUI(){
root=document.createElement("div");root.id="mv-management-ui";
root.innerHTML='<div class="mv-bar"><span>💶 <b id="mv-money"></b></span><span>TAG <b id="mv-day"></b></span><span>🕒 <b id="mv-clock"></b></span><span>🛒 Im Laden <b id="mv-served"></b></span><span id="mv-opening-reminder" style="display:none;padding:5px 10px;border-radius:5px;background:#f5d477;color:#382b12;font-weight:700;">🌅 Shop öffnen!</span><button data-do="toggle">Laden öffnen</button><button data-do="speed">1×</button><button data-do="save">Speichern</button><button data-do="panel">Verwaltung</button></div><aside class="mv-panel" id="mv-panel"><div class="mv-tabs"><button data-tab="build">Bauen</button><button data-tab="goods">Bestellen</button><button data-tab="storage">Lager</button><button data-tab="staff">Personal</button><button data-tab="finance">Finanzen</button></div><section data-page="build"><h3>Einrichtung</h3><p>Wähle ein Objekt. Mit R drehst du es vor dem Platzieren um 90°.</p><div id="mv-build-list"></div><p class="mv-selection">Ausgewählt: <b id="mv-selected">Kein Objekt</b></p><button data-do="cancel-build" class="mv-secondary">Bau-Modus beenden</button></section><section data-page="goods" hidden><h3>Waren & Lieferanten</h3><p>Jede ausgewählte Ware wird mit 24 Stück bestellt. Die Lieferung landet zuerst im Lager; dein Lager- & Regalmitarbeiter füllt anschließend passende Regale auf.</p><div id="mv-goods-list"></div><button data-do="order" class="mv-primary">Bestellung aufgeben</button></section><section data-page="storage" hidden><h3>Dein Lager</h3><p>Hier siehst du alle vorhandenen Waren, Lieferungen und die Produktzuordnung deiner Regale.</p><div id="mv-storage-list"></div><h4>Regale zuordnen</h4><div id="mv-shelf-list"></div></section><section data-page="staff" hidden><h3>Personal</h3><p>Der Lager- & Regalmitarbeiter ist fest angestellt und kümmert sich um Lieferungen und Regale. Ohne Kassierer musst du selbst kassieren.</p><div id="mv-staff-list"></div><button data-do="cashier">＋ Kassierer einstellen · 95 €/Tag</button></section><section data-page="finance" hidden><h3>Finanzen</h3><div id="mv-finance"></div><button data-do="loan">Kredit aufnehmen · 2.000 €</button><button data-do="dayend">Tag beenden</button></section><small>WASD bewegen · Mausrad zoomen · B Bauen · ESC Pause</small></aside><div class="mv-build-note" id="mv-build-note">Bau-Modus beendet</div><div id="mv-register" style="display:none;position:fixed;z-index:20000;left:50%;bottom:14px;transform:translateX(-50%);width:min(760px,94vw);background:#29231c;border:4px solid #b78a50;border-radius:10px;padding:12px;color:#fff4d2;box-shadow:0 8px 30px #000b;font-family:monospace"><div style="display:flex;justify-content:space-between;align-items:center"><b>🧾 KASSE · Selbst kassieren</b><span id="mv-register-total">0,00 €</span></div><p style="margin:6px 0">Ziehe die Waren des Kunden einzeln über den Scanner.</p><div id="mv-register-items" style="display:flex;gap:8px;flex-wrap:wrap;min-height:48px"></div><div id="mv-scanner" style="margin-top:10px;border:3px dashed #74b879;border-radius:7px;padding:14px;text-align:center;background:#394a35">▤ SCANNER · Waren hier ablegen</div><div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px"><span id="mv-register-status">Noch nichts gescannt</span><button data-do="finish-register" style="background:#75a85c;color:#17220f;border:0;border-radius:5px;padding:9px 16px;font-weight:bold">Kunde kassieren ✓</button></div></div>';
if(window.marktivoGameStarted)root.classList.add("playing");
document.getElementById("game-shell").appendChild(root);
furniture.forEach(f=>{let b=document.createElement("button");b.className="mv-build-card";b.dataset.type=f.id;b.innerHTML='<span class="mv-item-icon '+f.id+'"></span><span class="mv-item-copy"><b>'+f.name+'</b><small>'+f.w+' × '+f.h+' Felder</small></span><strong>'+euro(f.price)+'</strong>';b.onclick=()=>{setBuildMode(s.selected===f.id?null:f.id);document.getElementById("mv-selected").textContent=s.selected?f.name:"Kein Objekt";};document.getElementById("mv-build-list").appendChild(b);});
products.forEach(p=>{let row=document.createElement("label");row.className="mv-goods-row";row.innerHTML='<span><b>'+p.name+'</b><small>'+p.cat+' · EK '+euro(p.cost)+' · VK '+euro(p.price)+'</small></span><span class="mv-stock-select">Lager <b id="mv-stock-'+p.id+'">'+s.stock[p.id]+'</b><input type="checkbox" value="'+p.id+'"></span>';document.getElementById("mv-goods-list").appendChild(row);});
root.addEventListener("click",e=>{let tab=e.target.closest("[data-tab]");if(tab){showPage(tab.dataset.tab);return;}let fire=e.target.closest("[data-fire]");if(fire){action("fire:"+fire.dataset.fire);return;}let act=e.target.closest("[data-do]");if(act)action(act.dataset.do);});
root.addEventListener("change",e=>{const select=e.target.closest("[data-shelf-product]");if(!select)return;const shelf=s.placed[Number(select.dataset.shelfIndex)];if(!shelf||!isDisplayFurniture(shelf))return;shelf.productId=select.value;save(true);redrawFurniture();say("Regalzuordnung gespeichert.");});
document.getElementById("game-canvas").addEventListener("pointermove",e=>{lastPointerX=e.clientX;lastPointerY=e.clientY;if(buildMode&&root.classList.contains("playing"))drawPreview(e);});
document.getElementById("game-canvas").addEventListener("pointerdown",e=>{if(!root.classList.contains("playing"))return;if(e.button===2||(e.button===0&&e.shiftKey)){e.preventDefault();removeFurniture(e);return;}if(buildMode&&e.button===0)placeFurniture(e);});
document.getElementById("game-canvas").addEventListener("contextmenu",e=>e.preventDefault());
document.getElementById("play-button").addEventListener("click",()=>{root.classList.add("playing");setBuildMode(null);});
["main-menu-button","settings-button","about-button","pause-button","settings-back","about-back"].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener("click",()=>{setBuildMode(null);root.classList.remove("build-active");closeRegister();});});
document.getElementById("resume-button").addEventListener("click",()=>{root.classList.add("playing");});
document.addEventListener("keydown",e=>{if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;const t=e.target;if(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable))return;if(e.key.toLowerCase()==="r"&&window.marktivoGameStarted&&buildMode){e.preventDefault();e.stopPropagation();buildRotation=(buildRotation+90)%360;if(lastPointerX||lastPointerY)drawPreview({clientX:lastPointerX,clientY:lastPointerY});say("Ausrichtung: "+(buildRotation===0?"horizontal":"vertikal"));return;}if(e.key.toLowerCase()==="b"&&window.marktivoGameStarted){e.preventDefault();e.stopPropagation();root.classList.add("playing");if(activeTab!=="build")showPage("build");const panel=root.querySelector("#mv-panel");const opening=!panel.classList.contains("expanded");panel.classList.toggle("expanded",opening);if(!opening)setBuildMode(null);}},true);
redrawFurniture();render();
}
function action(a){
if(a==="panel"){const panel=document.getElementById("mv-panel");panel.classList.toggle("expanded");if(!panel.classList.contains("expanded"))setBuildMode(null);return;}
if(a==="cancel-build"){setBuildMode(null);document.getElementById("mv-selected").textContent="Kein Objekt";return;}
if(a==="save"){save();return;}
if(a==="finish-register"){finishRegister();return;}
if(a==="toggle"){if(s.minute>=1200){endDay();return;}s.open=!s.open;say(s.open?"Der Laden ist geöffnet.":"Der Laden ist geschlossen.");render();return;}
if(a==="speed"){s.speed=s.speed===1?2:s.speed===2?3:1;render();return;}
if(a==="order"){const selected=[...document.querySelectorAll("#mv-goods-list input:checked")].map(i=>products.find(p=>p.id===i.value)).filter(Boolean);if(!selected.length)return say("Bitte wähle mindestens ein Produkt aus.");const total=selected.reduce((sum,p)=>sum+p.cost*24,0);if(total>s.cash)return say("Nicht genug Geld für diese Bestellung.");s.cash-=total;const warehouseWorkers=s.staff.filter(x=>x.permanentStockRole||x.role==="Lager- & Regalmitarbeiter").length;const deliveryMs=Math.max(3000,Math.round(10000/(1+warehouseWorkers*.5)));s.pendingOrders.push({deliveryAt:Date.now()+deliveryMs,items:selected.map(p=>({id:p.id,quantity:24}))});save(true);say("Bestellung über "+euro(total)+" aufgegeben. Lieferung in ca. "+Math.ceil(deliveryMs/1000)+" Sekunden.");return;}
const hires={cashier:["Kassierer",95]};if(hires[a]){if(s.cash<250)return say("Nicht genug Geld.");s.cash-=250;s.staff.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),role:hires[a][0],wage:hires[a][1]});if(a==="cashier"&&activeRegister){const scene=gameScene;if(scene&&window.marktivoManagement&&window.marktivoManagement.completeSale)window.marktivoManagement.completeSale();closeRegister();if(scene&&scene.finishManualCheckout)scene.finishManualCheckout();}save(true);say(hires[a][0]+" eingestellt.");return;}
if(a.startsWith("fire:")){const index=Number(a.slice(5));if(!Number.isInteger(index)||!s.staff[index]||s.staff[index].permanentStockRole)return;say(s.staff[index].role+" entlassen.");s.staff.splice(index,1);save(true);return;}
if(a==="loan"){s.cash+=2000;s.debt+=2200;say("Kredit aufgenommen: 2.200 € Rückzahlung.");render();return;}
if(a==="dayend")endDay();
}
let activeRegister=null;
function openRegister(order){
 if(!root||!root.classList.contains("playing")||s.staff.some(x=>x.role==="Kassierer")||activeRegister)return;
 activeRegister=order;
 const panel=document.getElementById("mv-register");
 const items=document.getElementById("mv-register-items");
 const assigned=new Set(s.placed.filter(isDisplayFurniture).map(o=>o.productId));
 const candidates=products.filter(p=>assigned.has(p.id)&&(Number(s.stock[p.id])||0)>0);
 const chosen=[];
 for(let i=0;i<Math.min(3,candidates.length);i++){const p=candidates[Math.floor(Math.random()*candidates.length)];if(!chosen.some(x=>x.id===p.id))chosen.push(p);}
 activeRegister.items=chosen.map(p=>({id:p.id,scanned:false}));
 activeRegister.total=0;
 items.innerHTML=activeRegister.items.map((entry,i)=>{const p=products.find(x=>x.id===entry.id);return '<div data-register-item="'+i+'" style="user-select:none;touch-action:none;background:#d8c49a;color:#30271e;border:2px solid #6f5635;border-radius:5px;padding:9px;cursor:grab;min-width:110px;text-align:center"><b>'+p.name+'</b><br>'+euro(p.price)+'<small style="display:block">Ziehen oder antippen</small></div>';}).join("");
 const scanner=document.getElementById("mv-scanner");
 const scanItem=(i)=>{const entry=activeRegister&&activeRegister.items[i];if(!entry||entry.scanned)return;const p=products.find(x=>x.id===entry.id);if(!p||s.stock[p.id]<=0)return;entry.scanned=true;activeRegister.total+=p.price;const card=items.querySelector('[data-register-item="'+i+'"]');if(card){card.style.opacity=".35";card.style.textDecoration="line-through";card.style.cursor="default";}document.getElementById("mv-register-total").textContent=euro(activeRegister.total);document.getElementById("mv-register-status").textContent=activeRegister.items.filter(x=>x.scanned).length+" / "+activeRegister.items.length+" Waren gescannt";};
 let draggedIndex=null;
 items.querySelectorAll("[data-register-item]").forEach(el=>{
  el.addEventListener("pointerdown",e=>{if(!activeRegister)return;draggedIndex=Number(el.dataset.registerItem);el.setPointerCapture&&el.setPointerCapture(e.pointerId);});
  el.addEventListener("pointerup",e=>{if(draggedIndex===null)return;const r=scanner.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){scanItem(draggedIndex);scanner.style.background="#394a35";}draggedIndex=null;});
  el.addEventListener("click",()=>scanItem(Number(el.dataset.registerItem)));
 });
 scanner.ondragover=e=>{e.preventDefault();scanner.style.background="#58794c";};
 scanner.ondragleave=()=>scanner.style.background="#394a35";
 scanner.ondrop=e=>{e.preventDefault();scanner.style.background="#394a35";scanItem(Number(e.dataTransfer.getData("text/plain")));};
 scanner.onclick=()=>{if(!activeRegister)return;const i=activeRegister.items.findIndex(x=>!x.scanned);if(i>=0)scanItem(i);};
 document.getElementById("mv-register-total").textContent=euro(0);
 document.getElementById("mv-register-status").textContent="Noch nichts gescannt";
 panel.style.display="block";
}
function closeRegister(){const panel=document.getElementById("mv-register");if(panel)panel.style.display="none";activeRegister=null;}
function finishRegister(){
 if(!activeRegister)return;
 const scanned=activeRegister.items.filter(x=>x.scanned);
 if(!scanned.length)return say("Scanne zuerst mindestens einen Artikel.");
 const scene=gameScene;
 scanned.forEach(entry=>{const p=products.find(x=>x.id===entry.id);if(p&&s.stock[p.id]>0){s.stock[p.id]--;s.cash+=p.price;s.sales+=p.price;s.customers++;s.served++;}});
 save(true);redrawFurniture();closeRegister();
 if(scene&&scene.finishManualCheckout)scene.finishManualCheckout();
 say("Kassiervorgang abgeschlossen · "+scanned.length+" Artikel");
}
function processDeliveries(){const now=Date.now();let delivered=0;s.pendingOrders=s.pendingOrders.filter(order=>{if(order.deliveryAt<=now){order.items.forEach(i=>{s.backstock[i.id]=(s.backstock[i.id]||0)+i.quantity;delivered+=i.quantity;});return false;}return true;});if(delivered){save(true);say("Lieferung angekommen: "+delivered+" Waren sind jetzt im Lager.");}return delivered;}
function endDay(){const wages=s.staff.reduce((n,x)=>n+x.wage,0),fixed=155,repay=s.debt?Math.min(100,s.debt):0;s.cash-=wages+fixed+repay;s.debt-=repay;s.day++;s.minute=480;s.open=false;s.sales=0;s.customers=0;s.served=0;render();save(true);say("Neuer Tag! Tageskosten "+euro(wages+fixed+repay));}
function render(){
if(!root)return;
document.getElementById("mv-money").textContent=euro(s.cash);
document.getElementById("mv-day").textContent=String(s.day).padStart(2,"0");
document.getElementById("mv-clock").textContent=time();
const activeCount=gameScene&&gameScene.customers?gameScene.customers.length:0;document.getElementById("mv-served").textContent=String(activeCount);
root.querySelector('[data-do="toggle"]').textContent=s.minute>=1200?"Tag beenden":(s.open?"Laden schließen":"Laden öffnen");
const openingReminder=document.getElementById("mv-opening-reminder");if(openingReminder)openingReminder.style.display=(!s.open&&s.minute<1200)?"inline-block":"none";
root.querySelector('[data-do="speed"]').textContent=s.speed+"×";
document.getElementById("mv-selected").textContent=(item(s.selected)||{}).name||"Kein Objekt";
products.forEach(p=>{const el=document.getElementById("mv-stock-"+p.id);if(el)el.textContent=s.stock[p.id];});
const storage=document.getElementById("mv-storage-list");
if(storage){
storage.innerHTML=products.map(p=>`<div class="mv-storage-row"><span>${p.name}<small>${p.cat}</small></span><b>Regal: ${Number(s.stock[p.id])||0} · Lager: ${Number(s.backstock[p.id])||0}</b></div>`).join("")+
(s.pendingOrders.length?`<h4>Unterwegs</h4>`+s.pendingOrders.map(o=>`<p class="mv-delivery">🚚 ${o.items.map(i=>{const product=products.find(x=>x.id===i.id);return (product?product.name:i.id)+" × "+i.quantity;}).join(", ")} · ${Math.max(0,Math.ceil((o.deliveryAt-Date.now())/1000))} s</p>`).join(""):"<p>Keine offenen Lieferungen.</p>");
}
const shelfList=document.getElementById("mv-shelf-list");if(shelfList){const shelves=s.placed.filter(isDisplayFurniture);shelfList.innerHTML=shelves.length?shelves.map((o,i)=>`<label class="mv-storage-row"><span><b>${item(o.type).name} ${i+1}</b><small>Aktuell: ${products.find(p=>p.id===o.productId)?.name||"Nicht zugeordnet"}</small></span><select data-shelf-product="1" data-shelf-index="${s.placed.indexOf(o)}">${products.map(p=>`<option value="${p.id}" ${p.id===o.productId?"selected":""}>${p.name}</option>`).join("")}</select></label>`).join(""):"<p>Platziere zuerst ein Waren-, Kühl- oder Tiefkühlregal.</p>";}
document.getElementById("mv-staff-list").innerHTML=s.staff.length?s.staff.map((x,i)=>`<div class="mv-staff-row"><span><b>${x.role}</b><small>${euro(x.wage)}/Tag · aktiv${x.permanentStockRole?" · fest angestellt":""}</small></span>${x.permanentStockRole?"<span>Unkündbar</span>":`<button type="button" data-fire="${i}">Entlassen</button>`}</div>`).join(""):"<p>Noch kein Personal.</p>";
document.getElementById("mv-finance").innerHTML=`<p>Kontostand: <b>${euro(s.cash)}</b></p><p>Umsatz heute: ${euro(s.sales)}</p><p>Kunden heute: ${s.customers}</p><p>Schulden: ${euro(s.debt)}</p><p>Offene Lieferungen: ${s.pendingOrders.length}</p><p>Mitarbeiter: ${s.staff.length}</p>`;
}
function tick(){if(!root||!window.marktivoGameStarted||window.marktivoPaused)return;if(!root.classList.contains("playing"))root.classList.add("playing");processDeliveries();restockCounter++;if(restockCounter>=1){restockCounter=0;if(s.staff.some(x=>x.permanentStockRole||x.role==="Lager- & Regalmitarbeiter")){let moved=false;const assigned=[...new Set(s.placed.filter(isDisplayFurniture).map(o=>o.productId).filter(Boolean))];assigned.forEach(id=>{const room=Math.max(0,48-(Number(s.stock[id])||0));const amount=Math.min(4,room,Number(s.backstock[id])||0);if(amount>0){s.backstock[id]-=amount;s.stock[id]=(Number(s.stock[id])||0)+amount;moved=true;}});if(moved)save(true);}}s.minute+=s.speed;if(s.minute>=1200)s.open=false;if(s.minute>=1320){endDay();return;}render();}
function init(){if(root)return;createUI();function attachScene(){const scene=window.marktivoGameScene||null;if(scene&&scene!==gameScene){gameScene=scene;redrawFurniture();}}attachScene();setInterval(attachScene,250);setInterval(tick,1000);}
window.marktivoManagement={save:save,state:()=>s,setBuildMode:setBuildMode,completeSale:function(){const assigned=new Set(s.placed.filter(isDisplayFurniture).map(o=>o.productId));const available=products.filter(p=>assigned.has(p.id)&&(Number(s.stock[p.id])||0)>0);if(!available.length)return null;const p=available[Math.floor(Math.random()*available.length)];const amount=p.price*(1+Math.floor(Math.random()*3));s.stock[p.id]--;s.cash+=amount;s.sales+=amount;s.customers++;s.served++;save(true);redrawFurniture();return {product:p.id,amount};},openRegister:openRegister,replaceState:function(next){if(!next||typeof next!=="object")return;s=Object.assign({},defaults,next);s.stock=Object.assign({},defaults.stock,next.stock||{});s.backstock=Object.assign({},defaults.backstock,next.backstock||{});s.staff=Array.isArray(next.staff)?next.staff:[];ensureStockEmployee();s.placed=Array.isArray(next.placed)?next.placed:[];s.pendingOrders=Array.isArray(next.pendingOrders)?next.pendingOrders:[];products.forEach(p=>{if(typeof s.stock[p.id]!=="number")s.stock[p.id]=20;});let idx=0;s.placed.forEach(o=>{if(isDisplayFurniture(o)&&!products.some(p=>p.id===o.productId)){o.productId=products[idx%products.length].id;idx++;}});localStorage.setItem(KEY,JSON.stringify(s));redrawFurniture();render();},resetState:function(){s=Object.assign({},defaults,{stock:{},staff:[],placed:[],pendingOrders:[]});products.forEach(p=>s.stock[p.id]=20);ensureStockEmployee();localStorage.removeItem(KEY);setBuildMode(null);redrawFurniture();render();}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();