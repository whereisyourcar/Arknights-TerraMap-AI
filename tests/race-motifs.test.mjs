import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {raceMotif, raceMotifs} from '../dist/race-motifs.js';

const read = file => JSON.parse(readFileSync(new URL('../dist/' + file, import.meta.url)));
const data = read('operators.json');
const groups = new Set(data.operators.map(o => o.race));

test('all archive groups have a localized note while preserving the original race', () => {
  const translations = read('locales/manual-race-motifs.json');
  assert.deepEqual(new Set(Object.keys(raceMotifs)), groups);
  for(const race of groups) {
    const note = raceMotif(race);
    assert.ok(note.trim(), race);
    for(const lang of ['en', 'ja']) assert.ok(translations[lang][note]?.trim(), lang + ' ' + note);
  }
  assert.equal(raceMotif('菲林'), '猫科动物');
  assert.equal(raceMotif('阿斯兰'), '狮子');
  assert.equal(raceMotif('乌萨斯'), '熊科动物');
  assert.equal(raceMotif('未公开'), '保密档案');
  assert.match(raceMotif('未知（疑似黎博利）'), /疑似/);
  assert.match(raceMotif('卡特斯/奇美拉'), /兔类与奇美拉/);
  assert.equal(raceMotif('toString'), '');
});

test('race sidebar, search and profile share one set of motifs, leaving origins separate', async t => {
  const saved = ['document', 'fetch'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  t.after(() => {
    for(const [k, old] of saved) old ? Object.defineProperty(globalThis, k, old) : delete globalThis[k];
  });
  const dialog = {
    dataset: {}, setAttribute(){}, addEventListener(){}, showModal(){},
    querySelector(){return {};}, querySelectorAll(){return [];}
  };
  globalThis.document = {
    createElement: () => dialog, addEventListener(){},
    body: {append(){}, classList: {add(){}}}
  };
  globalThis.fetch = async file => ({ok: true, json: async () => read(file)});
  const {createOperatorsPage} = await import('../dist/operators-page.js');
  const nodes = new Map();
  const root = {
    querySelectorAll(){return [];},
    querySelector(id){
      if(!nodes.has(id)) nodes.set(id, {});
      return nodes.get(id);
    }
  };
  const controller = createOperatorsPage(root, {data});
  controller.render('races');
  assert.equal(root.innerHTML.match(/class="race-motif"/g)?.length, groups.size);
  assert.match(root.querySelector('#operator-heading').innerHTML, /熊科动物/);
  root.querySelector('input').oninput({target: {value: '猫科'}});
  const cards = root.querySelector('.operator-catalog').innerHTML;
  const cats = data.operators.filter(o => o.race === '菲林');
  assert.equal(cards.match(/data-operator="/g)?.length, cats.length);
  assert.equal(cards.match(/猫科动物/g)?.length, cats.length);
  controller.open(cats[0].id);
  assert.match(dialog.innerHTML, /race-profile-label.*菲林.*猫科动物/);
  controller.render('origins');
  assert.doesNotMatch(root.innerHTML, /race-motif/);
  assert.doesNotMatch(root.querySelector('.operator-catalog').innerHTML, /猫科动物/);
  assert.match(root.querySelector('#operator-heading').innerHTML, /乌萨斯/);
});
