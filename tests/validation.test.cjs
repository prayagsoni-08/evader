const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "..", "script.js"), "utf8");
// Extract the browser-independent validators while the game's main file remains monolithic.
const code = source.slice(source.indexOf("function isValidBoardSnapshot("), source.indexOf("function applyBoardSnapshot("));
const ctx = vm.createContext({ selectedBoardSize: 7, selectedCrewCount: 1, selectedPoliceCount: 1,
  edgeKey: (a,b) => [a.row+","+a.col,b.row+","+b.col].sort().join("|"),
  outwardSides: (r,c,n) => [...(r===0?["top"]:[]),...(r===n-1?["bottom"]:[]),...(c===0?["left"]:[]),...(c===n-1?["right"]:[])] });
vm.runInContext(code, ctx);
const valid = ctx.isValidBoardSnapshot, transition = ctx.isValidRemoteTransition;
const base = () => ({size:7,crew:[{id:"crew-1",num:1,name:"Crew",owner:"c",row:3,col:2,captured:false,escaped:false}],
  police:[{id:"police-1",num:1,name:"Police",owner:"p",row:3,col:5,captured:false,barricadesUsed:0,eliminatedBy:null}],
  cash:[{row:4,col:4}],door:{row:0,col:0,side:"top"},walls:[],activeSide:"crew",phaseIds:["crew-1"],actedIds:[],eliminationPending:null,winner:null});
const before = s => ({...s,walls:new Set(s.walls),actedIds:new Set(s.actedIds)});
const nextTurn = s => { s.activeSide="police";s.phaseIds=["police-1"];s.actedIds=[];return s; };
test("accepts legal one-square crew move and subsequent police move",()=>{
 const old=base(), next=nextTurn(structuredClone(old));next.crew[0].row=2;
 assert.ok(valid(next));assert.ok(transition(before(old), next,"c"));
 const after=structuredClone(next);after.police[0].col=4;after.activeSide="crew";after.phaseIds=["crew-1"];
 assert.ok(valid(after));assert.ok(transition(before(next),after,"p"));
});
test("rejects teleportation and ownership rewrites",()=>{
 const old=base(), next=nextTurn(structuredClone(old));next.crew[0].row=0;
 assert.equal(transition(before(old),next,"c"),false);
 next.crew[0].row=2;next.police[0].owner="c";assert.equal(transition(before(old),next,"c"),false);
});
test("rejects bad walls, overlapping pieces, and false victory",()=>{
 const old=base();old.walls=["0,0|6,6"];assert.equal(valid(old),false);
 const overlap=base();overlap.police[0].row=3;overlap.police[0].col=2;assert.equal(valid(overlap),false);
 const win=base();win.winner="crew";assert.equal(valid(win),false);
});
test("accepts a legal single barricade",()=>{
 const old=nextTurn(base()), next=structuredClone(old);next.walls=["1,1|1,2"];next.police[0].barricadesUsed=1;next.activeSide="crew";next.phaseIds=["crew-1"];
 assert.ok(valid(next));assert.ok(transition(before(old),next,"p"));
});
test("rejects movement through a barricade or on another player's turn",()=>{
 const old=base();old.walls=["2,2|3,2"];const next=nextTurn(structuredClone(old));next.crew[0].row=2;
 assert.equal(transition(before(old),next,"c"),false);assert.equal(transition(before(old),next,"p"),false);
});
test("accepts police capture and crew escape",()=>{
 const old=nextTurn(base());old.police[0].col=3;const capture=structuredClone(old);
 capture.police[0].col=2;capture.crew[0].captured=true;capture.winner="police";capture.actedIds=["police-1"];
 assert.ok(valid(capture));assert.ok(transition(before(old),capture,"p"));
 const crew=base();crew.crew[0].row=0;crew.crew[0].col=1;const exit=structuredClone(crew);
 exit.crew[0].col=0;exit.crew[0].escaped=true;exit.winner="crew";exit.actedIds=["crew-1"];
 assert.ok(valid(exit));assert.ok(transition(before(crew),exit,"c"));
});

test("accepts cash pickup and relocation but rejects unexplained relocation",()=>{
 const old=base();old.cash=[{row:3,col:3}];const next=nextTurn(structuredClone(old));next.crew[0].col=3;
 next.cash=[{row:4,col:3}];next.door={row:6,col:2,side:"bottom"};
 assert.ok(valid(next));assert.ok(transition(before(old),next,"c"));
 const invalid=nextTurn(structuredClone(old));invalid.crew[0].row=2;invalid.cash=[{row:4,col:3}];
 assert.equal(transition(before(old),invalid,"c"),false);
});
test("accepts multi-player escape and subsequent target elimination",()=>{
 ctx.selectedCrewCount=2;ctx.selectedPoliceCount=2;
 try {
 const old=base();old.crew[0].row=0;old.crew[0].col=1;
 old.crew.push({id:"crew-2",num:2,name:"Crew 2",owner:"c2",row:4,col:2,captured:false,escaped:false});
 old.police.push({id:"police-2",num:2,name:"Police 2",owner:"p2",row:5,col:5,captured:false,barricadesUsed:0,eliminatedBy:null});
 old.phaseIds=["crew-1","crew-2"];
 const escaped=structuredClone(old);escaped.crew[0].col=0;escaped.crew[0].escaped=true;escaped.actedIds=["crew-1"];escaped.eliminationPending={crewId:"crew-1",owner:"c"};
 assert.ok(valid(escaped));assert.ok(transition(before(old),escaped,"c"));
 const eliminated=structuredClone(escaped);eliminated.police[1].captured=true;eliminated.police[1].eliminatedBy="crew-1";eliminated.eliminationPending=null;
 assert.ok(valid(eliminated));assert.ok(transition(before(escaped),eliminated,"c"));
 } finally {ctx.selectedCrewCount=1;ctx.selectedPoliceCount=1;}
});
