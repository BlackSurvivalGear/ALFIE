const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const studio = require('../creative-studio.js');
const ROOT = path.join(__dirname, '..');

test('symmetry reflects points across each axis and clamps pixel boundaries', () => {
  const p = { x: 2, y: 3 };
  assert.deepEqual(studio.transforms('both').map(f => studio.reflect(p, f, 24, 16)),
    [{x:2,y:3},{x:21,y:3},{x:2,y:12},{x:21,y:12}]);
  assert.deepEqual(studio.point(-4, 900), {x:0,y:511});
  assert.deepEqual(studio.cell({x:767,y:511}), {x:23,y:15});
  assert.equal(studio.transforms('none').length, 1);
});

test('pixel interpolation covers each cell without gaps in either direction', () => {
  const line = studio.pixelLine({x:1,y:1},{x:8,y:4});
  assert.deepEqual(line[0], {x:1,y:1});
  assert.deepEqual(line.at(-1), {x:8,y:4});
  assert.equal(line.length, 8);
  for (let i=1;i<line.length;i++) {
    assert.ok(Math.abs(line[i].x-line[i-1].x)<=1);
    assert.ok(Math.abs(line[i].y-line[i-1].y)<=1);
  }
  assert.equal(studio.pixelLine({x:8,y:4},{x:1,y:1}).length, 8);
  assert.equal(studio.pixelLine({x:2,y:2},{x:2,y:2}).length, 1);
});

test('history supports undo, redo, a new branch and bounded memory', () => {
  const h=studio.history('blank',3);
  assert.equal(h.canUndo(),false);
  h.commit('a');h.commit('b');h.commit('c');
  assert.equal(h.current(),'c');
  assert.equal(h.undo(),'b');
  assert.equal(h.undo(),'a');
  assert.equal(h.canUndo(),false);
  assert.equal(h.redo(),'b');
  h.commit('d');
  assert.equal(h.canRedo(),false);
  assert.equal(h.current(),'d');
});

function fakeContext() {
  let operations=[];
  const ctx={
    fillRect(...args){operations.push(['fillRect',this.fillStyle,...args]);},
    beginPath(){operations.push(['beginPath']);},
    arc(...args){operations.push(['arc',...args]);},
    rect(...args){operations.push(['rect',...args]);},
    ellipse(...args){operations.push(['ellipse',...args]);},
    moveTo(...args){operations.push(['moveTo',...args]);},
    lineTo(...args){operations.push(['lineTo',...args]);},
    stroke(){operations.push(['stroke',this.strokeStyle]);},
    fill(){operations.push(['fill',this.fillStyle]);},
    getImageData(){return JSON.parse(JSON.stringify(operations));},
    putImageData(data){operations=JSON.parse(JSON.stringify(data));},
    get ops(){return operations;}
  };
  return ctx;
}
test('drawing engine executes shapes, pencil, eraser and mirrored pixel actions', () => {
  const ctx=fakeContext();
  const base={mode:'drawing',tool:'brush',colour:'#162c40',size:6,symmetry:'both'};
  studio.paint(ctx,{x:100,y:40},{x:120,y:80},base);
  assert.equal(ctx.ops.filter(x=>x[0]==='stroke').length,4);
  studio.paint(ctx,{x:100,y:40},{x:120,y:80},{...base,tool:'rectangle',symmetry:'none'});
  assert.ok(ctx.ops.some(x=>x[0]==='rect'&&x[3]===20&&x[4]===40));
  studio.paint(ctx,{x:100,y:40},{x:120,y:80},{...base,tool:'ellipse',symmetry:'none'});
  assert.ok(ctx.ops.some(x=>x[0]==='ellipse'&&x[3]===10&&x[4]===20));
  studio.paint(ctx,{x:0,y:0},{x:64,y:0},{...base,mode:'pixels',symmetry:'vertical'});
  assert.equal(ctx.ops.filter(x=>x[0]==='fillRect').length,6);
  studio.paint(ctx,{x:0,y:0},{x:0,y:0},{...base,mode:'pixels',tool:'eraser',symmetry:'none'});
  assert.deepEqual(ctx.ops.at(-1),['fillRect','#ffffff',0,0,32,32]);
});

function setup(){
  const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  let focused=null,download=null;
  const ctx=fakeContext();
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
  Object.assign(e['studio-canvas'],{getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:768,height:512}),
    setPointerCapture(){this.captured=true;},hasPointerCapture(){return !!this.captured;},releasePointerCapture(){this.captured=false;},
    toDataURL:()=> 'data:image/png;base64,example'});
  e['studio-tool'].options=['brush','eraser','line','rectangle','ellipse'].map(value=>({value,disabled:false}));
  for(const [id,value] of Object.entries({'studio-mode':'drawing','studio-tool':'brush','studio-colour':'#162c40','studio-size':'6','studio-symmetry':'none','lab-mode':'patterns','lab-level':'starter'}))e[id].value=value;
  const swatch=element('gold');swatch.dataset.colour='#e5a52c';
  const context=vm.createContext({document:{getElementById:id=>e[id],querySelectorAll:()=>[swatch],createElement(tag){if(tag==='a')return {click(){download={name:this.download,href:this.href};}};return element(tag);}},window:{scrollTo(){}}});
  for(const file of ['gate.js','number-lab.js','creative-studio.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,file),'utf8'),context);
  return {e,ctx,swatch,focused:()=>focused,download:()=>download};
}

test('integrated studio opens after gate, draws, undoes, switches canvas, exports and preserves Number Lab',()=>{
  const {e,ctx,swatch,focused,download}=setup();
  assert.equal(e['creative-studio'].hidden,true);
  e['open-gate'].fire('click');e['world-password'].value='123456';e['password-gate'].fire('submit');
  e['open-creative-studio'].fire('click');
  assert.equal(e['creative-studio'].hidden,false);assert.equal(e['activity-overview'].hidden,true);assert.equal(focused(),'studio-title');
  swatch.fire('click');assert.equal(e['studio-colour'].value,'#e5a52c');
  const canvas=e['studio-canvas'];
  const before=JSON.stringify(ctx.ops);
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:10,clientY:10});
  canvas.fire('pointermove',{pointerId:1,clientX:30,clientY:40});
  canvas.fire('pointerup',{pointerId:1,clientX:30,clientY:40});
  const drawing=JSON.stringify(ctx.ops);assert.notEqual(drawing,before);
  assert.equal(e['studio-undo'].disabled,false);
  e['studio-undo'].fire('click');assert.equal(JSON.stringify(ctx.ops),before);
  e['studio-redo'].fire('click');assert.equal(JSON.stringify(ctx.ops),drawing);
  e['studio-mode'].value='pixels';e['studio-mode'].fire('change');
  assert.equal(e['studio-grid'].hidden,false);assert.equal(e['studio-size-control'].hidden,true);
  assert.equal(e['studio-tool'].options.find(o=>o.value==='ellipse').disabled,true);
  assert.equal(JSON.stringify(ctx.ops),before);
  e['studio-symmetry'].value='both';e['studio-symmetry'].fire('change');
  assert.equal(e['studio-guide-v'].hidden,false);assert.equal(e['studio-guide-h'].hidden,false);
  canvas.fire('keydown',{key:'ArrowRight'});canvas.fire('keydown',{key:' '});
  const pixels=JSON.stringify(ctx.ops);assert.notEqual(pixels,before);
  e['studio-save'].fire('click');assert.deepEqual(download(),{name:'alfie-pixel-art.png',href:'data:image/png;base64,example'});
  e['studio-mode'].value='drawing';e['studio-mode'].fire('change');
  assert.equal(JSON.stringify(ctx.ops),drawing);
  e['studio-clear'].fire('click');assert.notEqual(JSON.stringify(ctx.ops),drawing);
  e['studio-undo'].fire('click');assert.equal(JSON.stringify(ctx.ops),drawing);
  e['studio-mode'].value='pixels';e['studio-mode'].fire('change');assert.equal(JSON.stringify(ctx.ops),pixels);
  e['close-creative-studio'].fire('click');assert.equal(e['creative-studio'].hidden,true);
  e['open-number-lab'].fire('click');assert.equal(e['number-lab'].hidden,false);
  e['close-number-lab'].fire('click');e['open-creative-studio'].fire('click');
  assert.equal(JSON.stringify(ctx.ops),pixels);
  e['back-home'].fire('click');assert.equal(e.discover.hidden,true);assert.equal(e['creative-studio'].hidden,true);
  assert.equal(e['activity-overview'].hidden,false);
});

test('shape preview replaces earlier preview and cancelled pointer restores the committed canvas',()=>{
  const {e,ctx}=setup();
  e['open-gate'].fire('click');e['world-password'].value='123456';e['password-gate'].fire('submit');
  e['open-creative-studio'].fire('click');
  const before=JSON.stringify(ctx.ops),canvas=e['studio-canvas'];
  e['studio-tool'].value='rectangle';
  canvas.fire('pointerdown',{button:0,pointerId:1,clientX:10,clientY:10});
  canvas.fire('pointermove',{pointerId:1,clientX:30,clientY:40});
  canvas.fire('pointermove',{pointerId:1,clientX:40,clientY:60});
  assert.equal(ctx.ops.filter(x=>x[0]==='rect').length,1);
  canvas.fire('pointercancel',{pointerId:1});
  assert.equal(JSON.stringify(ctx.ops),before);
  assert.equal(e['studio-undo'].disabled,true);
  canvas.fire('pointerdown',{button:0,pointerId:2,clientX:10,clientY:10});
  canvas.fire('pointerup',{pointerId:2,clientX:40,clientY:60});
  assert.equal(ctx.ops.filter(x=>x[0]==='rect').length,1);
  assert.equal(e['studio-undo'].disabled,false);
  const idea=e['studio-idea'].textContent;e['studio-new-idea'].fire('click');
  assert.notEqual(e['studio-idea'].textContent,idea);
});
