// node dev/group-test.mjs : groups, reordering with groups, copies of groups, points of several items (round 6, core)
import { createStore } from '../js/core/store.js';
import { createCommands } from '../js/core/commands.js';
import * as D from '../js/core/doc.js';
let fails = 0, n = 0; const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL', m, i); } };
const sq = (x, y) => D.newItem('outline', { name: 'S' + x, x, y, paths: [{ closed: true, nodes: [[0, 0], [40, 0], [40, 40], [0, 40]].map(p => D.newNode(p[0], p[1])) }] });
const S = createStore(), app = { store: S, geom: {}, status: () => {} }, cmd = createCommands(app);
const L = () => S.doc.layers[0], names = () => L().items.map(i => i.name + (i.group ? '*' : '')).join(' '), contiguous = l => { const done = new Set(); let prev = ''; for (const i of l.items) { if (i.group && i.group !== prev && done.has(i.group)) return false; if (i.group) done.add(i.group); prev = i.group; } return true; };
const ids = []; for (let i = 0; i < 6; i++) ids.push(cmd.addItem(sq(i * 50, 0)));
ok(L().groups.length === 0 && L().items.every(i => i.group === ''), 'no groups to begin with');
S.select([ids[0], ids[3], ids[4]]); const g = cmd.group();
ok(!!g && L().groups.length === 1, 'one group'); ok(names() === 'S50 S100 S0* S150* S200* S250', 'gathered at the topmost member', names());
ok(D.withGroups(S.doc, [ids[3]]).length === 3 && D.withGroups(S.doc, [ids[3]]).pop() === ids[3], 'withGroups: all members, the clicked one last');
ok(D.layerRows(L()).length === 4 && D.layerRows(L())[2].items.length === 3, 'rows for the panel');
S.undo(); ok(L().groups.length === 0 && names() === 'S0 S50 S100 S150 S200 S250', 'undo', names()); S.redo(); ok(L().groups.length === 1, 'redo');
// arrange: the whole group as one thing
cmd.selectGroup(g); cmd.arrange(-1); ok(names() === 'S50 S0* S150* S200* S100 S250', 'group back one', names());
cmd.arrange(Infinity); ok(names() === 'S50 S100 S250 S0* S150* S200*', 'group to front', names());
S.select([ids[4]]); cmd.arrange(-Infinity); ok(names() === 'S50 S100 S250 S200* S0* S150*', 'a member moves inside its group only', names());
// move an item into and out of the group
cmd.moveItem(ids[1], L().id, 4, g); ok(L().items.filter(i => i.group === g).length === 4 && contiguous(L()), 'joined', names());
cmd.moveItem(ids[1], L().id, 0); ok(L().items[0].id === ids[1] && L().items[0].group === '', 'left', names());
cmd.moveGroup(g, L().id, 0); ok(L().items.slice(0, 3).every(i => i.group === g), 'group to the bottom', names());
// copies
cmd.selectGroup(g); const dup = cmd.duplicateSelection(); ok(L().groups.length === 2 && contiguous(L()) && new Set(dup.map(id => S.item(id).item.group)).size === 1 && S.item(dup[0]).item.group !== g, 'a whole group duplicated is a new group', names());
S.select([ids[0]]); const one = cmd.duplicateSelection(); ok(S.item(one[0]).item.group === g, 'a copy of one member joins the group');
cmd.selectGroup(g); cmd.copy(); const l2 = cmd.addLayer(); const pasted = cmd.paste(); const pl = D.findLayer(S.doc, l2); ok(pl.groups.length === 1 && pl.items.every(i => i.group === pl.groups[0].id) && pl.groups[0].id !== g, 'pasted whole group is a new group in the other layer');
S.select([ids[0]]); cmd.copy(); const p1 = cmd.paste(); ok(S.item(p1[0]).item.group === '', 'a pasted single member has no group');
// ungroup, delete
S.select([ids[0]]); ok(cmd.ungroup() === 1 && !L().groups.some(x => x.id === g) && L().items.every(i => i.group !== g), 'ungroup');
S.select(dup); cmd.deleteSelection(); ok(L().groups.length === 0, 'deleting the members removes the group', JSON.stringify(L().groups));
// duplicate layer, merge down
S.select([ids[1], ids[2]]); const g2 = cmd.group(); const copyL = cmd.duplicateLayer(L().id), cl = D.findLayer(S.doc, copyL); ok(cl.groups.length === 1 && cl.groups[0].id !== g2 && cl.items.filter(i => i.group === cl.groups[0].id).length === 2, 'a duplicated layer has its own groups');
cmd.mergeDown(copyL); ok(L().groups.length === 2 && contiguous(L()), 'merge down keeps both groups');
// two layers cannot share a group
S.select([ids[5], pasted[0]]); ok(cmd.group() === null, 'no group across layers');
// points of several items
S.select([ids[1], ids[2]]); S.selectNodes([{ item: ids[1], path: 0, node: 0 }, { item: ids[2], path: 0, node: 1 }, { path: 0, node: 2 }]);
ok(S.ui.nodes.length === 3 && S.ui.nodes[2].item === ids[2], 'an entry without an item means the primary');
S.select([ids[5]], { add: true, keepNodes: true }); ok(S.ui.nodes.length === 3, 'keepNodes'); S.select([ids[1], ids[2]]); ok(S.ui.nodes.length === 0, 'a plain select drops the points');
S.selectNodes([{ item: ids[1], path: 0, node: 0 }, { item: ids[2], path: 0, node: 1 }]); cmd.deleteNodes();
ok(S.item(ids[1]).item.paths[0].nodes.length === 3 && S.item(ids[2]).item.paths[0].nodes.length === 3 && S.ui.nodes.length === 0, 'points deleted from both items in one step');
S.undo(); ok(S.item(ids[1]).item.paths[0].nodes.length === 4 && S.item(ids[2]).item.paths[0].nodes.length === 4, 'and one undo brings both back');
// a file with untidy groups is put right on load
{ const d = structuredClone(S.doc); const l = d.layers[0]; l.items[0].group = 'gx'; l.items[l.items.length - 1].group = 'gx'; l.groups.push({ id: 'dead', name: 'x', open: true }); const nd = D.normalizeDoc(d); ok(contiguous(nd.layers[0]) && nd.layers[0].groups.some(x => x.id === 'gx') && !nd.layers[0].groups.some(x => x.id === 'dead'), 'normalize tidies'); }
// boolean: with a stand-in geom
app.geom.booleanItems = (items, op) => [{ closed: true, nodes: [[0, 0], [90, 0], [90, 40], [0, 40]].map(p => D.newNode(p[0], p[1])) }];
S.select([ids[1], ids[2]]); const before = L().items.length, kept = cmd.boolean('unite'); ok(kept === ids[1] && L().items.length === before - 1 && S.item(kept).item.paths[0].nodes[1].x === 90 && S.ui.selection.join() === kept, 'boolean keeps the bottom one');
S.undo(); ok(L().items.length === before, 'boolean is one undo step');
console.log(`group: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
