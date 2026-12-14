import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {filterDefense} from '../dist/defense-page.js';

const asset = path => new URL('../dist/' + path, import.meta.url);
const load = path => JSON.parse(readFileSync(asset(path), 'utf8'));
const {pacts, strategies} = load('defense-season.json');
const {checkedAt, lineups} = load('defense-lineups.json');
const art = load('assets/defense/mapping.json');
const operators = new Map(load('operators.json').operators.map(o => [o.name, o.image]));
const named = (list, name) => list.find(item => item.name === name);

test('Sequence I has all alliances and strategies with matching local art and rules', () => {
  assert.equal(pacts.length, 26);
  assert.equal(strategies.length, 61);
  assert.equal(pacts.filter(p => p.group === '核心盟约').length, 10);
  assert.equal(strategies.filter(s => s.group === '盟约型策略').length, 17);
  assert.equal(pacts.flatMap(p => p.members).length, 253);
  assert.ok(existsSync(asset(art.banner)));
  for (const [kind, items] of Object.entries({pacts, strategies})) {
    assert.deepEqual(items.map(item => item.name).sort(), Object.keys(art[kind]).sort());
    for (const row of items) {
      assert.ok(row.effect.length > 8);
      assert.ok(existsSync(asset(art[kind][row.name])));
      if (kind === 'pacts') {
        assert.ok(row.required);
        assert.equal(new Set(row.members).size, row.members.length);
      } else {
        assert.ok(row.hp > 0);
        assert.ok(['被动','点击','拖拽'].includes(row.mode));
        assert.equal(art.owners[row.owner], art[kind][row.name]);
        if (row.pact) assert.ok(named(pacts, row.pact));
      }
    }
  }
});

test('each guide points to its own Bilibili video, includes a playable eight, and activates its listed alliances', () => {
  assert.equal(lineups.length, 6);
  assert.equal(new Set(lineups.map(team => team.video.bvid)).size, lineups.length);
  for (const team of lineups) {
    const {video} = team;
    assert.equal(video.url, 'https://www.bilibili.com/video/' + video.bvid + '/');
    assert.ok(video.published <= checkedAt && video.likes > 0 && video.author && video.title);
    for (const step of ['opening', 'midgame', 'finish', 'tip']) assert.ok(team[step].trim());
    assert.equal(team.operators.length, 8);
    assert.equal(new Set(team.operators).size, 8);
    for (const name of [...team.operators,...team.reserve || []]) {
      assert.ok(operators.has(name) && existsSync(asset(operators.get(name))), name);
    }
    for (const skill of team.strategies) assert.ok(named(strategies, skill), skill);
    for (const name of team.pacts) {
      const pact = named(pacts, name);
      const eligible = name === '投资人' ? team.operators.concat(team.reserve || []) : team.operators;
      const bonus = pact.group === '核心盟约' && team.operators.includes('魔王') ? 1 : 0;
      const count = eligible.filter(op => pact.members.includes(op)).length + bonus;
      assert.ok(count >= parseInt(pact.required), team.name + ' / ' + name);
      if (team.name.startsWith('炎') && name === '炎') assert.equal(count, 6);
    }
  }
});

test('guide filters support members, creators, strategy owners and combined categories', () => {
  assert.equal(filterDefense(lineups, '久城')[0].operators[0], '蓝毒');
  assert.equal(filterDefense(lineups, '锡人').length, 1);
  assert.equal(filterDefense(pacts, '雪猎', '核心盟约')[0].name, '谢拉格');
  assert.equal(filterDefense(strategies, '引星棘刺', '盟约型策略', '拖拽')[0].name, '出航时刻');
  assert.equal(filterDefense(strategies, '引星棘刺', '泛用型策略').length, 0);
  assert.equal(filterDefense(strategies, '', '泛用型策略').length, 44);
});
