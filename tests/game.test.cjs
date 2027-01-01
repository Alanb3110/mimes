const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Run the shipped script against the controls in index.html, with a manual clock.
function game(storage = new Map(), navigator = {}) {
  const events = {};
  const elements = {};
  let now = 0;
  let tick;
  for (const [tag, id] of html.matchAll(/<[^<>]*\bid="([^"]+)"[^<>]*>/g)) {
    const handlers = {};
    elements[id] = {
      checked: tag.includes(' checked'), hidden: tag.includes(' hidden'),
      disabled: tag.includes(' disabled'), textContent: '', value: '',
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(key, value) { this[key]=value; }, showModal() {}, close() {}, focus() {},
      addEventListener(event, fn) { handlers[event] = fn; },
      click() { if (!this.disabled) handlers.click(); },
      change(value) {
        if (typeof value === 'boolean') this.checked = value;
        else this.value = value;
        handlers.change();
      }
    };
  }
  for (const [, id, body] of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)) {
    elements[id].options = Array.from(body.matchAll(/<option value="([^"]+)"/g), m => ({value:m[1]}));
  }
  const context = vm.createContext({
    document: { getElementById: id => elements[id], addEventListener() {} },
    window: { navigator, addEventListener(name,fn) {events[name]=fn;} },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval(fn) { tick = fn; return 1; }, clearInterval() { tick = null; },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    Date: { now: () => now }
  });
  const read = code => vm.runInContext(code, context);
  read(source);
  return { ui: elements, events, read, advance(ms) { now += ms; tick?.(); } };
}

const keys=['expressions','halloween','animals','daily'];
function levels(key){
  return key==='expressions'?['easy','scene','crazy','naim']:['easy','scene','crazy'];
}
function only(ui,id){
  ui.theme.click();
  const key=keys.find(k=>ui['pick-'+k].checked||ui['pick-'+k].indeterminate);
  ui['expand-'+key].click();
  ui['pick-'+key].change(false);
  if(id==='all')ui['pick-'+key].change(true);
  else ui['cat-'+key+'-'+id].change(true);
  ui['apply-themes'].click();
}
function choose(ui,...choices){
  ui.theme.click();
  for(const key of keys)ui['pick-'+key].change(choices.includes(key));
  ui['apply-themes'].click();
}

test('Chacune des 13 catégories propose 100 cartes distinctes et un filtre cohérent',()=>{
  const {read}=game();
  const cards=read('cards');
  const groups=read('Object.values(themes).flatMap(theme=>Object.values(theme.groups))');
  assert.equal(groups.length,13);
  for(const group of groups){
    assert.equal(group.cards.length,100,group.label);
  }
  const normalized=cards.map(c=>c.text.toLocaleLowerCase('fr').replace(/[^a-zà-ÿœ]/gu,''));
  assert.equal(new Set(normalized).size,cards.length);
  for(const card of cards){
    assert.equal(card.text,card.text.trim());
    assert.ok(card.text.length>0);
    if(card.theme==='expressions'&&['crazy','naim'].includes(card.level))assert.ok(!card.kidFriendly);
    if(card.level==='naim')assert.ok(card.origins.every(o=>o.trim().length>0));
  }
});

test('Catalogue et sélections, sans doublon ni carte adulte dans le filtre enfant', () => {
  const {ui, read} = game();
  const cards = read('cards');
  assert.equal(cards.length, 1300);
  assert.equal(new Set(cards.map(c => c.id)).size, 1300);
  assert.equal(new Set(cards.map(c => c.text)).size, 1300);
  assert.equal(cards.filter(c => c.kidFriendly).length, 605);
  for (const kids of [false, true]) {
    ui['kids-only'].change(kids);
    for (const theme of ['expressions','halloween','animals','daily']) {
      choose(ui,theme);
      for (const value of ['all',...levels(theme)]) {
        const disabled=value!=='all' && ui['cat-'+theme+'-'+value].disabled;
        assert.equal(disabled,kids && theme==='expressions' && ['crazy','naim'].includes(value));
        if (disabled) continue;
        only(ui,value);
        ui.reset.click();
        const size = read('pool().length');
        assert.ok(size > 1);
        const seen = new Set();
        let previousSpecial = 0;
        for (let i=1; i<=size; i++) {
          (i===1 ? ui.draw : ui.reveal).click();
          const card = read('current');
          assert.equal(card.theme, theme);
          assert.ok(!kids || card.kidFriendly);
          assert.ok(!kids || theme !== 'expressions' || card.level !== 'crazy');
          assert.ok(value === 'all' || card.level === value);
          assert.ok(!seen.has(card.id));
          seen.add(card.id);
          assert.ok(i-previousSpecial <= 6);
          if (!ui.outcomes.hidden) {
            assert.ok(i-previousSpecial >= 4);
            previousSpecial=i;
          }
          ui.draw.click();
          assert.equal(ui.controls.hidden, true);
          assert.equal(ui.reveal.hidden, false);
          assert.equal(read('current'), null);
        }
        const last = [...seen].at(-1);
        ui.reveal.click();
        assert.notEqual(read('current.id'), last);
        assert.equal(ui.status.textContent, '1 / '+size+' cartes');
      }
    }
  }
});

test('Le filtre et les réglages survivent au rechargement, sans révéler de carte', () => {
  const storage = new Map();
  const {ui} = game(storage);
  only(ui,'crazy');
  ui.draw.click();
  ui['kids-only'].change(true);
  assert.equal(ui['category-label'].textContent, 'Tout mélanger');
  assert.equal(ui.status.textContent, '0 / 80 cartes');
  ui.duration.change('30');
  ui.specials.change(false);
  choose(ui,'halloween');
  only(ui,'scene');
  const next = game(storage).ui;
  assert.match(next['theme-label'].textContent,/Halloween/);
  assert.equal(next['category-label'].textContent, 'Scènes');
  assert.equal(next.status.textContent, '0 / 50 cartes');
  assert.equal(next.clock.textContent, '0:30');
  assert.equal(next.specials.checked, false);
  assert.equal(next['kids-only'].checked, true);
  choose(next,'expressions');
  assert.equal(next['cat-expressions-crazy'].disabled, true);
  assert.equal(next.status.textContent, '0 / 80 cartes');
});

test('Le jeu fonctionne avec un stockage bloqué ou corrompu', () => {
  const blocked = () => { throw Error('blocked'); };
  for (const storage of [{get:blocked,set:blocked}, {get:()=>'{',set(){}}]) {
    const {ui} = game(storage);
    ui['kids-only'].change(true);
    ui.draw.click();
    assert.equal(ui.status.textContent, '1 / 80 cartes');
    assert.match(ui['storage-note'].textContent,/indisponible/);
  }
});

test('Changement de filtre, passage du téléphone et nouvelle partie', () => {
  const {ui, read} = game();
  only(ui,'easy');
  ui.draw.click();
  const first = ui.prompt.textContent;
  ui.hide.click();
  ui.draw.click();
  assert.equal(ui.prompt.textContent,'Passe le téléphone');
  assert.equal(ui.start.disabled,true);
  ui.draw.click();
  assert.equal(read('current'),null);
  choose(ui,'halloween');
  ui.reveal.click();
  choose(ui,'expressions');
  assert.equal(ui.status.textContent,'1 / 400 cartes');
  only(ui,'easy');
  assert.equal(ui.status.textContent,'1 / 100 cartes');
  ui.reveal.click();
  assert.notEqual(ui.prompt.textContent,first);
  ui.reset.click();
  assert.equal(ui.status.textContent,'0 / 100 cartes');
  assert.equal(ui.controls.hidden,false);
});

test('Les deux issues d’un gage affichent puis masquent la réponse et le défi', () => {
  const {ui} = game();
  ui.draw.click();
  for (const found of [true,false]) {
    for(let i=0; i<6 && ui.outcomes.hidden; i++){
      ui.draw.click();
      ui.reveal.click();
    }
    assert.equal(ui.outcomes.hidden,false);
    const answer=ui.prompt.textContent;
    ui.hide.click();
    (found ? ui.found : ui.missed).click();
    assert.ok(ui.hint.textContent.includes(answer));
    assert.equal(ui.recipient.textContent,found?'Le mime a un gage':'Les autres joueurs ont un gage');
    const dare=ui.prompt.textContent;
    ui.hide.click();
    assert.equal(ui.timerbar.hidden,true);
    assert.equal(ui['special-badge'].hidden,true);
    assert.ok(!ui.hint.textContent.includes(answer));
    assert.notEqual(ui.prompt.textContent,dare);
    ui.hide.click();
    assert.equal(ui.prompt.textContent,dare);
    ui.draw.click();
    ui.reveal.click();
  }
});

test('Le chrono conserve les fractions de seconde et s’arrête à zéro', () => {
  const {ui,advance,read}=game();
  ui.draw.click();
  for(let i=0;i<10;i++){
    ui.start.click();
    advance(850);
    ui.start.click();
    advance(1000);
  }
  assert.equal(read('remainingMs'),51500);
  assert.equal(ui.clock.textContent,'0:52');
  ui.start.click();
  advance(51500);
  assert.equal(ui.clock.textContent,'0:00');
  ui.start.click();
  advance(500);
  ui['open-settings'].click();
  assert.equal(read('timerState'),'paused');
  ui.duration.change('0');
  assert.equal(ui.start.disabled,true);
  assert.equal(ui.clock.textContent,'∞');
});

test('Les thèmes proposés et leurs effectifs correspondent aux sélections', () => {
  const {ui,read} = game();
  assert.equal(read('dares.length'),30);
  assert.equal(read('dares.every(d=>d.solo && d.group)'),true);
  assert.deepEqual(Object.keys(ui).filter(id=>id.startsWith('pick-')).map(id=>id.slice(5)),keys);
  for (const [key,total,kids] of [['expressions',400,80],['halloween',300,165],['animals',300,180],['daily',300,180]]) {
    choose(ui,key);
    assert.equal(read('pool().length'),total);
    ui['kids-only'].change(true);
    assert.equal(read('pool().length'),kids);
    ui['kids-only'].change(false);
  }
});

test('En mode surprise, le chrono et les contrôles ne dévoilent aucune carte spéciale', () => {
  const storage=new Map();
  game(storage).ui.surprise.change(true);
  const {ui,read,advance}=game(storage);
  assert.equal(ui.surprise.checked,true);
  let last=0;
  let previousHint;
  for(let turn=1;turn<=30;turn++){
    (turn===1?ui.draw:ui.reveal).click();
    const card=ui.prompt.textContent;
    assert.equal(ui['special-badge'].hidden,true);
    assert.equal(ui.outcomes.hidden,false);
    assert.match(ui.draw.textContent,/Passer/);
    assert.doesNotMatch(ui.hint.textContent,/gage/i);
    assert.match(ui['control-note'].textContent,/Gage ou pas/);
    ui.start.click();
    advance(60000);
    assert.equal(ui['timer-detail'].textContent,'Trouvé à temps ?');
    assert.equal(ui.announcement.textContent,'Temps écoulé. Confirmez le résultat.');
    if(previousHint)assert.equal(ui.hint.textContent,previousHint);
    previousHint=ui.hint.textContent;
    const special=read('isSpecial');
    const found=turn%2===0;
    (found?ui.found:ui.missed).click();
    assert.equal(ui.outcomes.hidden,true);
    assert.equal(ui.timerbar.hidden,true);
    assert.ok(turn-last<=6);
    if(special){
      assert.ok(turn-last>=4);
      last=turn;
      assert.equal(ui.recipient.textContent,found?'Le mime a un gage':'Les autres joueurs ont un gage');
      assert.ok(ui.hint.textContent.includes(card));
    }else{
      assert.equal(ui.tag.textContent,'Aucun gage');
      assert.equal(ui.prompt.textContent,card);
      assert.equal(read('currentDare'),null);
    }
    ui.hide.click();
    assert.ok(!ui.hint.textContent.includes(card));
    assert.notEqual(ui.prompt.textContent,card);
    ui.draw.click();
    assert.equal(ui.prompt.textContent,'Passe le téléphone');
  }
  assert.ok(last>=25);
});

test('Modifier la surprise en cours de tour ne dévoile rien et désactiver les gages les retire',()=>{
  const {ui,read}=game();
  ui.surprise.change(true);
  ui.draw.click();
  ui.surprise.change(false);
  assert.equal(ui.outcomes.hidden,false);
  ui.draw.click();
  ui.reveal.click();
  assert.equal(ui.outcomes.hidden,true);
  ui.surprise.change(true);
  ui.specials.change(false);
  assert.equal(ui['surprise-row'].hidden,true);
  for(let i=0;i<10;i++){
    ui.draw.click();
    ui.reveal.click();
    assert.equal(ui.outcomes.hidden,true);
    assert.equal(read('isSpecial'),false);
  }
});

test('Le visuel et les commandes suivent le tour sans dévoiler un gage surprise', () => {
  const {ui} = game();
  assert.equal(ui.hide.hidden,true);
  assert.equal(ui.timerbar.hidden,true);
  assert.equal(ui.quick.hidden,false);
  ui.surprise.change(true);
  for (const [theme,art] of Object.entries({animals:'bird',daily:'rain',expressions:'pair',halloween:'boo'})){
    choose(ui,theme);
    ui.reset.click();
    assert.equal(ui.icon.href,'#'+art);
    ui.draw.click();
    assert.equal(ui.quick.hidden,true);
    assert.equal(ui.hide.textContent,'Cacher la carte');
    assert.equal(ui.hide.hidden,false);
    assert.equal(ui.icon.href,'#'+art);
    ui.hide.click();
    assert.equal(ui.icon.href,'#secret');
    ui.draw.click();
    assert.equal(ui.icon.href,'#deck');
    assert.equal(ui.controls.hidden,true);
  }
  for(let turn=0;turn<6;turn++){
    ui.reveal.click();
    assert.equal(ui.icon.href,'#boo');
    ui.missed.click();
    if(ui.icon.href==='#gift'){
      ui.hide.click();
      assert.equal(ui.icon.href,'#secret');
      return;
    }
    ui.draw.click();
  }
  assert.fail('Gage non révélé');
});

test('Les menus compacts restent synchronisés avec les filtres complets',()=>{
  const {ui}=game();
  assert.equal(ui['short-theme'].textContent,'💬 Expressions');
  assert.equal(ui['category-label'].textContent,'Tout mélanger');
  only(ui,'scene');
  assert.equal(ui['category-label'].textContent,'Bien imagées');
  assert.match(ui.theme['aria-label'],/Bien imagées/);
  choose(ui,'animals');
  assert.equal(ui['short-theme'].textContent,'🐧 Animaux');
  assert.equal(ui['category-label'].textContent,'Tout mélanger');
  only(ui,'crazy');
  assert.equal(ui['category-label'].textContent,'En spectacle');
});

test('Tous les mélanges, avec et sans filtre enfant, sans doublon ni thème exclu',()=>{
  const counts=[400,300,300,300], family=[80,165,180,180];
  for(const kids of [false,true])for(let mask=1;mask<16;mask++){
    const {ui,read}=game();
    const chosen=keys.filter((k,i)=>mask&(1<<i));
    const total=chosen.reduce((n,k)=>n+(kids?family:counts)[keys.indexOf(k)],0);
    ui['kids-only'].change(kids);
    choose(ui,...chosen);
    assert.equal(ui['category-label'].textContent,'Tout mélanger');
    assert.equal(ui.status.textContent,'0 / '+total+' cartes');
    const seen=new Set();
    ui.specials.change(false);
    for(let i=0;i<total;i++){
      (i===0?ui.draw:ui.reveal).click();
      const card=read('current');
      assert.ok(chosen.includes(card.theme));
      assert.ok(!kids||card.kidFriendly);
      assert.ok(!seen.has(card.id));
      seen.add(card.id);
      assert.equal(ui.card['data-theme'],card.theme);
      assert.equal(ui.hint.textContent,card.origins ? card.origins.join('\n+ ') : read('themes[current.theme].hint'));
      ui.draw.click();
    }
    const last=[...seen].at(-1);
    ui.reveal.click();
    assert.notEqual(read('current.id'),last);
  }
});

test('Le choix libre est mémorisé et les anciens réglages sont conservés',()=>{
  const storage=new Map([['mimes.preferences.v1',JSON.stringify({theme:'animals',level:'scene',kidsOnly:true})]]);
  const {ui}=game(storage);
  assert.equal(ui['category-label'].textContent,'En vadrouille');
  assert.match(ui['theme-label'].textContent,/Animaux/);
  choose(ui,'expressions','animals','daily');
  const next=game(storage).ui;
  assert.equal(next.status.textContent,'0 / 440 cartes');
  assert.equal(next['category-label'].textContent,'Tout mélanger');
  next.theme.click();
  assert.equal(next['pick-halloween'].checked,false);
  assert.equal(next['apply-themes'].textContent,'Valider · 440 cartes');
  next['cancel-themes'].click();
  next['kids-only'].change(false);
  assert.equal(next.status.textContent,'0 / 1000 cartes');
  choose(next,'daily');
  assert.equal(next['category-label'].textContent,'Tout mélanger');
  assert.equal(next['theme-label'].textContent.includes('Petites galères'),true);
});

test('Une sélection vide ou annulée et une validation sans modification préservent le tour',()=>{
  const {ui,read}=game();
  only(ui,'easy');
  ui.draw.click();
  const id=read('current.id');
  ui.start.click();
  ui.theme.click();
  assert.equal(read('timerState'),'paused');
  ui['pick-expressions'].change(false);
  assert.equal(ui['apply-themes'].disabled,true);
  ui['pick-daily'].change(true);
  ui['cancel-themes'].click();
  ui.theme.click();
  assert.equal(ui['pick-daily'].checked,false);
  assert.equal(ui['pick-expressions'].indeterminate,true);
  ui['apply-themes'].click();
  assert.equal(read('current.id'),id);
  assert.equal(ui['category-label'].textContent,'Classiques');
  assert.equal(ui.status.textContent,'1 / 100 cartes');
  choose(ui,'expressions','animals');
  assert.equal(ui.status.textContent,'1 / 700 cartes');
  assert.equal(ui.prompt.textContent,'Passe le téléphone');
});

test('Les options appareil sont facultatives et les thèmes restent enregistrés',()=>{
  const unsupported=game().ui;
  assert.ok(unsupported['awake-row'].hidden && unsupported['buzz-row'].hidden);
  assert.match(unsupported['offline-status'].textContent,/indisponible/);
  const storage=new Map();
  const navigator={wakeLock:{request(){}},vibrate(){}};
  const {ui}=game(storage,navigator);
  assert.ok(!ui['awake-row'].hidden && !ui['buzz-row'].hidden);
  assert.ok(!ui.awake.checked && !ui.buzz.checked);
  choose(ui,'expressions','animals','daily');
  ui['kids-only'].change(true);
  ui.awake.change(true);
  ui.buzz.change(true);
  const next=game(storage,navigator).ui;
  assert.ok(next.awake.checked && next.buzz.checked && next['kids-only'].checked);
  assert.equal(next.status.textContent,'0 / 440 cartes');
});

const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('Écran allumé pendant le mime, libéré à la pause, en arrière-plan et au changement de joueur',async()=>{
  let active=0;
  const {ui,events,advance}=game(new Map(),{wakeLock:{async request(type){
    assert.equal(type,'screen');
    active++;
    return {addEventListener(){},async release(){active--;}};
  }}});
  ui.awake.change(true);
  ui.draw.click();
  assert.equal(active,0);
  ui.hide.click();
  await flush();
  assert.equal(active,1);
  ui.start.click();
  ui.start.click();
  await flush();
  assert.equal(active,0);
  ui.start.click();
  await flush();
  events.pagehide();
  await flush();
  assert.equal(active,0);
  events.pageshow();
  await flush();
  assert.equal(active,1);
  advance(60000);
  await flush();
  assert.equal(active,0);
  ui.start.click();
  ui.draw.click();
  await flush();
  assert.equal(active,0);
});

test('Les refus du système et du vibreur ne bloquent pas le chrono',async()=>{
  let calls=0;
  const {ui,advance}=game(new Map(),{
    wakeLock:{async request(){throw Error('denied');}},
    vibrate(pattern){calls++;throw Error('denied');}
  });
  ui.draw.click();
  ui.awake.change(true);
  ui.start.click();
  await flush();
  assert.match(ui['awake-note'].textContent,/refusé/);
  advance(60000);
  assert.equal(calls,0);
  ui.buzz.change(true);
  ui.start.click();
  advance(60000);
  advance(500);
  assert.equal(calls,1);
  assert.equal(ui.clock.textContent,'0:00');
});

test('Le navigateur compatible peut proposer son installation sur action du joueur',async()=>{
  const {ui,events}=game();
  let prompted=0;
  events.beforeinstallprompt({preventDefault(){},prompt(){prompted++;},userChoice:{outcome:'dismissed'}});
  assert.equal(ui.install.hidden,false);
  assert.equal(prompted,0);
  ui.install.click();
  await flush();
  assert.equal(prompted,1);
  assert.equal(ui['install-manual'].hidden,false);
});

function begin(ui,count=2,rounds=3){
  ui['team-launch'].click();
  ui['team-count'].change(String(count));
  ui.rounds.change(String(rounds));
  ui['begin-match'].click();
}

test('Équipes : chaque manche fait jouer chaque équipe une fois, même sans gage',()=>{
  for(const count of [2,3,4])for(const rounds of [1,3,5,10]){
    const {ui,read}=game();
    ui.specials.change(false);
    begin(ui,count,rounds);
    assert.equal(ui.selectors.hidden,true);
    const totals=Array(count).fill(0);
    for(let turn=0;turn<count*rounds;turn++){
      const team=turn%count;
      assert.equal(read('activeTeam()'),team);
      assert.equal(ui['match-round'].textContent,'Manche '+(1+Math.floor(turn/count))+'/'+rounds);
      assert.equal(ui.prompt.textContent,read('match.names[activeTeam()]'));
      assert.equal(read('current'),null);
      ui.reveal.click();
      assert.equal(ui.outcomes.hidden,false);
      if(team===count-1){
        ui.found.click();
        totals[team]++;
        ui.found.click();
        ui.missed.click();
      }else if(turn%2===0){
        ui.draw.click();
        assert.equal(read('outcome'),'pass');
      }else ui.missed.click();
      assert.deepEqual(Array.from(read('match.scores')),totals);
      ui.draw.click();
    }
    assert.equal(read('finished()'),true);
    assert.equal(ui['team-title'].textContent,'Classement final');
    assert.equal(ui['rank-0'].textContent,read('match.names.at(-1)'));
    assert.match(ui['standing-note'].textContent,/Victoire/);
    ui['close-team'].click();
    ui.reveal.click();
    assert.equal(read('current'),null);
    ui.rematch.click();
    assert.equal(read('match.turn'),0);
    assert.deepEqual(Array.from(read('match.scores')),Array(count).fill(0));
    assert.equal(read('played.size'),0);
  }
});

test('Égalité, noms personnalisés et retour au jeu libre',()=>{
  const {ui,read}=game();
  ui['name-0'].value='Lunes';
  ui['name-1'].value=' lunes ';
  begin(ui,2,1);
  assert.equal(ui['begin-match'].disabled,true);
  assert.equal(read('match'),null);
  ui['name-1'].value='Étoiles';
  ui.rounds.change('1');
  ui['begin-match'].click();
  for(const name of ['Lunes','Étoiles']){
    assert.equal(ui.prompt.textContent,name);
    ui.reveal.click();
    ui.found.click();
    ui.draw.click();
  }
  assert.match(ui['standing-note'].textContent,/Égalité.*Lunes.*Étoiles/);
  ui['quit-match'].click();
  assert.equal(read('match'),null);
  assert.equal(ui.selectors.hidden,false);
  assert.equal(ui['score-bar'].hidden,true);
  ui.draw.click();
  assert.equal(ui.outcomes.hidden,true);
});

test('Consulter les scores masque le mime, met le chrono en pause et ne consomme aucun tour',()=>{
  const {ui,read,advance}=game();
  choose(ui,'expressions','animals','daily');
  ui['kids-only'].change(true);
  begin(ui);
  ui.reveal.click();
  const id=read('current.id');
  ui.start.click();
  advance(12000);
  ui['score-bar'].click();
  assert.equal(read('timerState'),'paused');
  assert.equal(read('hidden'),true);
  assert.equal(ui.clock.textContent,'0:48');
  ui['quit-match'].click();
  assert.equal(ui['quit-confirm'].hidden,false);
  ui['resume-match'].click();
  assert.equal(read('current.id'),id);
  ui.start.click();
  advance(48000);
  assert.equal(read('match.turn'),0);
  assert.equal(read('timerState'),'ended');
  ui.missed.click();
  ui.draw.click();
  assert.equal(read('match.turn'),1);
  ui['score-bar'].click();
  ui['quit-match'].click();
  ui['confirm-quit'].click();
  assert.equal(read('match'),null);
  assert.equal(ui.status.textContent,'0 / 440 cartes');
});

test('Les gages surprises respectent les résultats, y compris au dernier tour',()=>{
  for(const result of ['found','missed','pass']){
    const {ui,read}=game();
    ui.surprise.change(true);
    begin(ui,2,1);
    ui.reveal.click();
    ui.missed.click();
    ui.draw.click();
    read('untilSpecial=1');
    ui.reveal.click();
    assert.equal(ui['special-badge'].hidden,true);
    ui[result==='pass'?'draw':result].click();
    assert.equal(ui.draw.textContent,'Résultats');
    assert.equal(read('match.scores[1]'),result==='found'?1:0);
    if(result==='pass')assert.equal(read('currentDare'),null);
    else assert.equal(ui.recipient.textContent,result==='found'?'Le mime a un gage':'Les autres joueurs ont un gage');
    ui.draw.click();
    assert.equal(read('finished()'),true);
  }
});

test('Naïm contient les deux exemples et masque les deux expressions avec le mime',()=>{
  const storage=new Map();
  const {ui,read}=game(storage);
  only(ui,'naim');
  const deck=read('pool()');
  assert.equal(deck.length,100);
  assert.equal(deck[0].text,'Tirer à la courte échelle');
  assert.equal(deck[1].text,'Prendre la vie par les cornes');
  assert.equal(ui['category-label'].textContent,'Naïm');
  assert.equal(game(storage).ui['category-label'].textContent,'Naïm');
  const seen=new Set();
  for(let turn=0;turn<deck.length;turn++){
    (turn===0?ui.draw:ui.reveal).click();
    const card=read('current');
    assert.equal(card.level,'naim');
    assert.equal(card.origins.length,2);
    assert.equal(new Set([card.text,...card.origins]).size,3);
    assert.equal(ui.prompt.textContent,card.text);
    assert.equal(ui.hint.textContent,card.origins.join('\n+ '));
    seen.add(card.text);
    (turn%2===0?ui.start:ui.hide).click();
    for(const text of [card.text,...card.origins]){
      assert.ok(!ui.hint.textContent.includes(text));
      assert.ok(!ui.prompt.textContent.includes(text));
    }
    ui.draw.click();
  }
  assert.equal(seen.size,100);
  ui['kids-only'].change(true);
  assert.equal(ui['category-label'].textContent,'Tout mélanger');
  assert.equal(read("pool().some(c=>c.origins)"),false);
  ui.theme.click();
  assert.equal(ui['cat-expressions-naim'].disabled,true);
  ui['cancel-themes'].click();
  choose(ui,'animals');
  assert.equal(ui['cat-animals-naim'],undefined);
});

test('Les cartes Naïm restent jouables en équipes avec les gages surprises',()=>{
  const {ui,read}=game();
  only(ui,'naim');
  ui.surprise.change(true);
  begin(ui);
  read('untilSpecial=1');
  ui.reveal.click();
  const card=read('current');
  assert.equal(ui['special-badge'].hidden,true);
  assert.equal(ui.prompt.textContent,card.text);
  ui.found.click();
  assert.equal(read('match.scores[0]'),1);
  assert.equal(ui.recipient.textContent,'Le mime a un gage');
  assert.ok(ui.hint.textContent.includes(card.text));
  ui.hide.click();
  assert.ok(!ui.hint.textContent.includes(card.text));
});

test('Ajouter un thème conserve Naïm. Le mélange rétablit uniquement les thèmes cochés',()=>{
  const storage=new Map();
  const {ui,read}=game(storage);
  only(ui,'naim');
  ui.theme.click();
  ui['pick-animals'].change(true);
  assert.equal(ui['apply-themes'].textContent,'Valider · 400 cartes');
  ui['apply-themes'].click();
  assert.equal(read('pool().length'),400);
  ui.theme.click();
  ui['expand-animals'].click();
  assert.equal(ui['cats-animals'].hidden,false);
  assert.equal(ui['expand-animals']['aria-expanded'],'true');
  ui['cat-animals-easy'].change(false);
  ui['cat-animals-crazy'].change(false);
  assert.equal(ui['pick-animals'].indeterminate,true);
  assert.equal(ui['count-animals'].textContent,'100/300');
  ui['apply-themes'].click();
  const next=game(storage);
  assert.equal(next.ui['category-label'].textContent,'2 catégories');
  assert.equal(next.read('pool().length'),200);
  assert.ok(next.read("pool().every(c=>c.theme==='expressions'&&c.level==='naim'||c.theme==='animals'&&c.level==='scene')"));
  next.ui.theme.click();
  next.ui['mix-all'].click();
  assert.equal(next.ui['apply-themes'].textContent,'Valider · 700 cartes');
  assert.match(next.ui['picker-info'].textContent,/100 grivoises/);
  next.ui['apply-themes'].click();
  assert.equal(next.ui['category-label'].textContent,'Tout mélanger');
  assert.ok(next.read("pool().every(c=>['expressions','animals'].includes(c.theme))"));
});

test('Le mélange tient compte du filtre 7 ans et ne réactive pas les thèmes décochés',()=>{
  const {ui,read}=game();
  choose(ui,'expressions','daily');
  ui['kids-only'].change(true);
  ui.theme.click();
  ui['cat-expressions-scene'].change(false);
  ui['cat-daily-crazy'].change(false);
  assert.equal(ui['apply-themes'].textContent,'Valider · 180 cartes');
  ui['mix-all'].click();
  assert.equal(ui['cat-expressions-naim'].checked,false);
  assert.equal(ui['cat-expressions-crazy'].checked,false);
  assert.equal(ui['cat-daily-crazy'].checked,true);
  ui['apply-themes'].click();
  assert.equal(read('pool().length'),260);
  assert.ok(read('pool().every(c=>c.kidFriendly)'));
});

test('Une catégorie sans carte enfant ne fait pas entrer les autres catégories dans un mélange',()=>{
  const {ui,read}=game();
  only(ui,'naim');
  ui.theme.click();
  ui['cat-animals-easy'].change(true);
  ui['apply-themes'].click();
  ui['kids-only'].change(true);
  assert.equal(read('pool().length'),65);
  assert.ok(read("pool().every(c=>c.theme==='animals'&&c.kidFriendly)"));
  ui['kids-only'].change(false);
  assert.equal(read('pool().length'),200);
});
