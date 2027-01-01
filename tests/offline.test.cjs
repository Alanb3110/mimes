const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file));
const scope = 'https://example.test/mimes/';
const entry = scope+'index.html';

function worker(){
  const listeners={}, store=new Map(), removed=[];
  let online=true, bad=false;
  async function fetch(req){
    if(!online)throw new Error('offline');
    const url=new URL(req.url||req);
    assert.ok(url.href.startsWith(scope));
    const file=url.pathname.slice('/mimes/'.length)||'index.html';
    if(bad)return new Response('Erreur',{status:503});
    return new Response(read(file));
  }
  const cache={
    async addAll(requests){
      for(const request of requests)store.set(request.url,await fetch(request));
    },
    async put(url,response){store.set(url,response);},
    async match(url){return store.get(url)?.clone();}
  };
  const caches={
    open:async()=>cache,
    keys:async()=>['mime-a-la-carte-0.8','another-app'],
    delete:async key=>removed.push(key)
  };
  const self={registration:{scope},clients:{claim(){}},skipWaiting(){},addEventListener(key,fn){listeners[key]=fn;}};
  vm.runInNewContext(read('sw.js').toString(),{self,caches,fetch,URL,Request,Response,AbortController,setTimeout,clearTimeout});
  return {
    removed,
    offline(){online=false;},
    fail(){bad=true;},
    async start(){
      for(const name of ['install','activate']){
        let pending;
        listeners[name]({waitUntil(p){pending=p;}});
        await pending;
      }
    },
    get(url,mode='navigate',method='GET'){
      let pending;
      listeners.fetch({request:{url,method,mode},respondWith(p){pending=p;}});
      return pending;
    }
  };
}

test('Démarrage hors ligne depuis l’icône, le lien versionné et index.html',async()=>{
  const app=worker();
  await app.start();
  assert.deepEqual(app.removed,['mime-a-la-carte-0.8']);
  app.offline();
  for(const url of [scope,scope+'?v=2.2',entry,entry+'?v=1.4']){
    const response=await app.get(url);
    assert.equal(await response.text(),read('index.html').toString());
  }
  const manifest=await (await app.get(scope+'manifest.webmanifest','cors')).json();
  assert.equal(new URL(manifest.start_url,scope).href,scope);
  for(const icon of [...manifest.icons,{src:'icons/mimes-180.png',sizes:'180x180'}]){
    const response=await app.get(scope+icon.src,'no-cors');
    const data=Buffer.from(await response.arrayBuffer());
    assert.equal(data.readUInt32BE(16)+'x'+data.readUInt32BE(20),icon.sizes);
  }
  assert.equal(app.get(scope+'tests/layout.html'),undefined);
  assert.equal(app.get(scope,'navigate','POST'),undefined);
  assert.equal(app.get('https://example.test/other/'),undefined);
});

test('Un échec de mise à jour conserve le jeu déjà enregistré',async()=>{
  const app=worker();
  await app.start();
  assert.equal((await app.get(scope)).status,200);
  app.fail();
  assert.equal(await (await app.get(scope)).text(),read('index.html').toString());
  await assert.rejects(app.start(),/indisponible/);
});
