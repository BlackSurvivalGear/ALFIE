const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const model=require('../world-builder.js');
const ROOT=path.join(__dirname,'..');

test('building, replacing and removing tiles maintains budget and statistics',()=>{
  let map=model.blank();
  assert.equal(map.length,96);
  assert.equal(model.stats(map).budget,3000);
  for(const [i,type] of [[0,'road'],[1,'rail'],[2,'house'],[3,'park'],[4,'school'],[5,'hospital'],[6,'station']]){
    const r=model.place(map,i,type);assert.equal(r.ok,true);map=r.map;
  }
  assert.deepEqual(model.stats(map),{budget:2190,residents:4,roads:1,rails:1,services:4});
  map=model.place(map,2,'empty').map;
  assert.equal(model.stats(map).budget,2270);
  map=model.place(map,0,'house').map;
  assert.equal(model.stats(map).budget,2205);
  assert.equal(model.stats(map).residents,4);
  assert.equal(model.place(map,0,'house').reason,'same');
  assert.equal(model.place(map,96,'road').reason,'invalid');
  assert.equal(model.place(map,0,'invalid').reason,'invalid');
});

test('budget limit cannot be bypassed and replacing returns original tile cost',()=>{
  let map=model.blank();
  for(let i=0;i<10;i++)map=model.place(map,i,'hospital').map;
  assert.equal(model.stats(map).budget,0);
  assert.equal(model.place(map,10,'road').reason,'budget');
  const result=model.place(map,0,'school');
  assert.equal(result.ok,true);
  assert.equal(model.stats(result.map).budget,100);
  assert.equal(model.stats(map).budget,0);
});

test('road and railway connections respect map edges and railway stations',()=>{
  let map=model.blank();
  map[0]='road';map[1]='road';map[12]='road';
  assert.equal(model.glyph(map,0),'┌');
  assert.equal(model.glyph(map,1),'╴');
  assert.equal(model.glyph(map,12),'╵');
  map[11]='road';map[12]='road';
  assert.equal(model.neighbours(11)[1],-1);
  assert.equal(model.neighbours(12)[3],-1);
  map[20]='rail';map[21]='station';map[32]='rail';
  assert.equal(model.glyph(map,20),'╔');
  assert.equal(model.glyph(map,21),'🚉');
});

test('stored plans validate tile types, length and budget; CSV has labelled rows and columns',()=>{
  const map=model.blank();map[0]='house';
  assert.equal(model.load(JSON.stringify({map,name:'My City'})).name,'My City');
  assert.equal(model.load('bad'),null);
  assert.equal(model.load(JSON.stringify({map:['house'],name:'X'})),null);
  assert.equal(model.load(JSON.stringify({map:Array(96).fill('hospital'),name:'X'})),null);
  map[2]='constructor';assert.equal(model.validMap(map),false);
  map[2]='empty';
  const csv=model.csv(map).trimEnd().split('\r\n');
  assert.equal(csv.length,9);assert.equal(csv[0].split(',').length,13);
  assert.match(csv[1],/^1,Home,/);
});

function setup(saved){
  const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  let focused=null,download=null,storage=saved;
  function element(id,hidden=false){
    const listeners=new Map(),attrs=new Map();
    return {hidden,value:'',textContent:'',children:[],disabled:false,style:{},dataset:{},
      addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);},
      setAttribute(name,value){attrs.set(name,value);},removeAttribute(name){attrs.delete(name);},getAttribute(name){return attrs.get(name);},
      focus(){focused=id;},select(){},replaceChildren(){this.children=[];},appendChild(child){this.children.push(child);},
      fire(type,extra={}){let prevented=false;for(const cb of listeners.get(type)||[])cb({preventDefault(){prevented=true;},...extra});return prevented;}
    };
  }
  const e=Object.fromEntries([...html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[1],element(m[1],/\bhidden(?:\s|>)/.test(m[0]))]));
  e['lab-mode'].value='patterns';e['lab-level'].value='starter';
  const context=vm.createContext({document:{
    getElementById:id=>e[id],
    querySelectorAll:()=>[],
    createElement(tag){if(tag==='a')return {click(){download={name:this.download,href:this.href};}};return element(tag);}
  },window:{scrollTo(){}},localStorage:{getItem:()=>storage,setItem:(k,v)=>{storage=v;}}});
  // The studio is present but canvas is deliberately unavailable in this navigation mock.
  e['studio-canvas'].getContext=()=>null;
  e['studio-tool'].options=[];
  for(const file of ['gate.js','number-lab.js','creative-studio.js','world-builder.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,file),'utf8'),context);
  return {e,focused:()=>focused,download:()=>download,saved:()=>storage};
}
test('world builder integrates with gate, budget, undo, export, local save and other activities',()=>{
  const app=setup(),{e,download,saved}=app;
  assert.equal(e['world-builder'].hidden,true);
  e['open-gate'].fire('click');e['world-password'].value='123456';e['password-gate'].fire('submit');
  e['open-world-builder'].fire('click');
  assert.equal(e['world-builder'].hidden,false);assert.equal(e['activity-overview'].hidden,true);
  const cells=e['world-map'].children, tools=e['world-tools'].children;
  assert.equal(cells.length,96);assert.equal(tools.length,8);
  cells[0].fire('click');assert.equal(e['world-budget'].textContent,'2985');
  tools[2].fire('click');cells[1].fire('click');
  assert.equal(e['world-residents'].textContent,'4');
  assert.equal(cells[1].getAttribute('data-tile'),'house');
  e['world-name'].value='New Town';e['world-name'].fire('input');
  assert.equal(e['world-map-name'].textContent,'New Town');
  assert.equal(JSON.parse(saved()).map[1],'house');
  e['world-export'].fire('click');assert.equal(download().name,'New Town-plan.csv');
  assert.match(decodeURIComponent(download().href),/Road,Home/);
  e['world-reset'].fire('click');assert.equal(e['world-budget'].textContent,'3000');
  e['world-undo'].fire('click');assert.equal(e['world-residents'].textContent,'4');
  cells[0].fire('keydown',{key:'ArrowRight'});assert.equal(cells[1].tabIndex,0);
  e['close-world-builder'].fire('click');assert.equal(e['world-builder'].hidden,true);
  e['open-number-lab'].fire('click');assert.equal(e['number-lab'].hidden,false);
  e['close-number-lab'].fire('click');e['open-world-builder'].fire('click');
  assert.equal(e['world-map'].children.length,96);
  e['back-home'].fire('click');assert.equal(e.discover.hidden,true);assert.equal(e['world-builder'].hidden,true);
  assert.equal(e['activity-overview'].hidden,false);
  const fresh=setup(saved());fresh.e['open-gate'].fire('click');fresh.e['world-password'].value='123456';fresh.e['password-gate'].fire('submit');fresh.e['open-world-builder'].fire('click');
  assert.equal(fresh.e['world-map-name'].textContent,'New Town');assert.equal(fresh.e['world-residents'].textContent,'4');
});
