const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const model=require('../writers-workshop.js');
const ROOT=path.join(__dirname,'..');

test('writing activities provide distinct prompts and planning guides',()=>{
  assert.equal(model.genres.length,5);
  const prompts=new Set();
  for(const genre of model.genres){
    const activity=model.activities[genre];
    assert.equal(activity.prompts.length,4);
    assert.ok(activity.guide.length>20);
    for(const prompt of activity.prompts)prompts.add(prompt);
  }
  assert.equal(prompts.size,20);
});
test('word counting handles contractions, Unicode, numbers and blank lines',()=>{
  assert.deepEqual(model.counts(''),{words:0,paragraphs:0});
  assert.deepEqual(model.counts("Alfie’s twenty-one trains.\n\nCafé 42."),{words:5,paragraphs:2});
  assert.deepEqual(model.counts('  First line\nsecond line  '),{words:4,paragraphs:1});
  assert.deepEqual(model.counts('One\r\n\r\nTwo'),{words:2,paragraphs:2});
});
test('saved projects are validated independently and invalid input is rejected',()=>{
  const state=model.fresh();state.projects[0].title='My story';
  state.projects.push(model.create(2,'article'));state.active=2;state.nextId=3;
  assert.deepEqual(model.validate(JSON.stringify(state)),state);
  assert.equal(model.validate('broken'),null);
  assert.equal(model.validate(JSON.stringify({...state,active:99})),null);
  assert.equal(model.validate(JSON.stringify({...state,nextId:2})),null);
  assert.equal(model.validate(JSON.stringify({...state,projects:[state.projects[0],state.projects[0]]})),null);
  assert.equal(model.validate(JSON.stringify({...state,projects:[{...state.projects[0],genre:'constructor'}]})),null);
  state.projects[0].body='x'.repeat(model.MAX_BODY+1);
  assert.equal(model.validate(JSON.stringify(state)),null);
});
test('text export uses title and draft only, preserving original Unicode',()=>{
  const p={...model.create(1),title:'A / New: City',body:'Alfie’s café\n\nA new day.',notes:'private planning notes'};
  assert.equal(model.filename(p),'A  New City.txt');
  assert.equal(model.exportText(p),'A / New: City\n\nAlfie’s café\n\nA new day.');
  assert.equal(model.label(model.create(1,'article')),'Untitled newspaper article');
});

function setup(saved, failStorage=false){
  const html=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  let focused=null,download=null,storage=saved,blob=null,revoked=false;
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
  e['studio-canvas'].getContext=()=>null;e['studio-tool'].options=[];
  const context=vm.createContext({
    document:{getElementById:id=>e[id],querySelectorAll:()=>[],createElement(tag){if(tag==='a')return {click(){download={name:this.download,href:this.href};}};return element(tag);}},
    window:{scrollTo(){},setTimeout(fn){fn();}},
    localStorage:{getItem(){if(failStorage)throw Error('blocked');return storage??null;},setItem(k,v){if(failStorage)throw Error('blocked');storage=v;}},
    Blob,URL:{createObjectURL(data){blob=data;return 'blob:writing';},revokeObjectURL(){revoked=true;}}
  });
  for(const file of ['gate.js','number-lab.js','creative-studio.js','world-builder.js','writers-workshop.js']) vm.runInContext(fs.readFileSync(path.join(ROOT,file),'utf8'),context);
  return {e,focused:()=>focused,download:()=>download,saved:()=>storage,blob:()=>blob,revoked:()=>revoked};
}
function open(e){
  e['open-gate'].fire('click');e['world-password'].value='123456';e['password-gate'].fire('submit');
  e['open-writers-workshop'].fire('click');
}
test('integrated writing activities preserve drafts, prompts, notes and project switching',async()=>{
  const app=setup(),{e}=app;assert.equal(e['writers-workshop'].hidden,true);open(e);
  assert.equal(e['activity-overview'].hidden,true);assert.equal(app.focused(),'writer-title');
  e['writer-document-title'].value='My city';e['writer-document-title'].fire('input');
  e['writer-body'].value='A new city.\n\nIt has trains.';e['writer-body'].fire('input');
  e['writer-notes'].value='Name the railway station';e['writer-notes'].fire('input');
  assert.equal(e['writer-words'].textContent,'6');assert.equal(e['writer-paragraphs'].textContent,'2');
  const originalPrompt=e['writer-prompt'].textContent;
  e['writer-next-prompt'].fire('click');assert.notEqual(e['writer-prompt'].textContent,originalPrompt);
  assert.equal(e['writer-body'].value,'A new city.\n\nIt has trains.');
  e['writer-new'].fire('click');assert.equal(e['writer-project'].children.length,2);
  e['writer-genre'].value='instructions';e['writer-genre'].fire('change');
  e['writer-document-title'].value='How to draw';e['writer-document-title'].fire('input');
  e['writer-body'].value='Draw a circle.';e['writer-body'].fire('input');
  e['writer-project'].value='1';e['writer-project'].fire('change');
  assert.equal(e['writer-body'].value,'A new city.\n\nIt has trains.');
  assert.equal(e['writer-notes'].value,'Name the railway station');
  e['writer-export'].fire('click');
  assert.equal(app.download().name,'My city.txt');
  assert.equal(await app.blob().text(),'My city\n\nA new city.\n\nIt has trains.');
  assert.equal(app.revoked(),true);
  e['writer-delete'].fire('click');assert.equal(e['writer-delete-confirm'].hidden,false);
  e['writer-delete-no'].fire('click');assert.equal(e['writer-project'].children.length,2);
  e['close-writers-workshop'].fire('click');assert.equal(e['activity-overview'].hidden,false);
  e['open-number-lab'].fire('click');assert.equal(e['number-lab'].hidden,false);
  e['close-number-lab'].fire('click');e['open-writers-workshop'].fire('click');
  e['back-home'].fire('click');assert.equal(e.discover.hidden,true);assert.equal(e['writers-workshop'].hidden,true);
  const fresh=setup(app.saved());open(fresh.e);
  assert.equal(fresh.e['writer-body'].value,'A new city.\n\nIt has trains.');
  assert.equal(fresh.e['writer-project'].children.length,2);
});
test('confirmed delete removes only selected project and last delete creates a fresh project',()=>{
  const {e}=setup();open(e);e['writer-new'].fire('click');
  e['writer-delete'].fire('click');e['writer-delete-yes'].fire('click');
  assert.equal(e['writer-project'].children.length,1);
  e['writer-delete'].fire('click');e['writer-delete-yes'].fire('click');
  assert.equal(e['writer-project'].children.length,1);
  assert.equal(e['writer-body'].value,'');
});
test('writing remains usable if local browser storage is unavailable',()=>{
  const {e}=setup(null,true);open(e);
  assert.match(e['writer-status'].textContent,/storage is unavailable/);
  e['writer-body'].value='My draft';e['writer-body'].fire('input');
  assert.equal(e['writer-words'].textContent,'2');
  assert.match(e['writer-status'].textContent,/Download your writing/);
  e['writer-new'].fire('click');e['writer-project'].value='1';e['writer-project'].fire('change');
  assert.equal(e['writer-body'].value,'My draft');
});
