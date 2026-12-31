const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Run the shipped script against the controls in index.html, with a manual clock.
function game(storage = new Map()) {
  const elements = {};
  let now = 0;
  let tick;
  for (const [tag, id] of html.matchAll(/<[^<>]*\bid="([^"]+)"[^<>]*>/g)) {
    const handlers = {};
    elements[id] = {
      checked: tag.includes(' checked'), hidden: tag.includes(' hidden'),
      disabled: tag.includes(' disabled'), textContent: '',
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute() {}, showModal() {}, close() {}, focus() {},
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
    window: { addEventListener() {} },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setInterval(fn) { tick = fn; return 1; }, clearInterval() { tick = null; },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    Date: { now: () => now }
  });
  const read = code => vm.runInContext(code, context);
  read(source);
  return { ui: elements, read, advance(ms) { now += ms; tick?.(); } };
}

test('Catalogue et 15 sélections, sans doublon ni carte adulte dans le filtre enfant', () => {
  const {ui, read} = game();
  const cards = read('cards');
  assert.equal(cards.length, 350);
  assert.equal(new Set(cards.map(c => c.id)).size, 350);
  assert.equal(new Set(cards.map(c => c.text)).size, 350);
  assert.equal(cards.filter(c => c.kidFriendly).length, 139);
  for (const kids of [false, true]) {
    ui['kids-only'].change(kids);
    for (const theme of ['expressions','halloween']) {
      ui.theme.change(theme);
      for (const {value,disabled} of ui.category.options) {
        assert.equal(disabled, kids && theme === 'expressions' && value === 'crazy');
        if (disabled) continue;
        ui.category.change(value);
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
  ui.category.change('crazy');
  ui.draw.click();
  ui['kids-only'].change(true);
  assert.equal(ui.category.value, 'all');
  assert.equal(ui.status.textContent, '0 / 34 cartes');
  ui.duration.change('30');
  ui.specials.change(false);
  ui.theme.change('halloween');
  ui.category.change('scene');
  const next = game(storage).ui;
  assert.equal(next.theme.value, 'halloween');
  assert.equal(next.category.value, 'scene');
  assert.equal(next.status.textContent, '0 / 30 cartes');
  assert.equal(next.clock.textContent, '0:30');
  assert.equal(next.specials.checked, false);
  assert.equal(next['kids-only'].checked, true);
  next.theme.change('expressions');
  assert.equal(next.category.options[3].disabled, true);
  assert.equal(next.status.textContent, '0 / 34 cartes');
});

test('Le jeu fonctionne avec un stockage bloqué ou corrompu', () => {
  const blocked = () => { throw Error('blocked'); };
  for (const storage of [{get:blocked,set:blocked}, {get:()=>'{',set(){}}]) {
    const {ui} = game(storage);
    ui['kids-only'].change(true);
    ui.draw.click();
    assert.equal(ui.status.textContent, '1 / 34 cartes');
    assert.match(ui['storage-note'].textContent,/indisponible/);
  }
});

test('Changement de filtre, passage du téléphone et nouvelle partie', () => {
  const {ui, read} = game();
  ui.category.change('easy');
  ui.draw.click();
  const first = ui.prompt.textContent;
  ui.hide.click();
  ui.draw.click();
  assert.equal(ui.prompt.textContent,'Passe le téléphone');
  assert.equal(ui.start.disabled,true);
  ui.draw.click();
  assert.equal(read('current'),null);
  ui.theme.change('halloween');
  ui.reveal.click();
  ui.theme.change('expressions');
  assert.equal(ui.status.textContent,'1 / 140 cartes');
  ui.category.change('easy');
  assert.equal(ui.status.textContent,'1 / 50 cartes');
  ui.reveal.click();
  assert.notEqual(ui.prompt.textContent,first);
  ui.reset.click();
  assert.equal(ui.status.textContent,'0 / 50 cartes');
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
