// npm test: the rules that keep wrong pictures off the game cards (src/info.js). No network.
const assert = require('assert');
const { sameGame, namesToTry, wikiImages, msPoster, isOfficial, NOT_COVER } = require('../src/info');

for (const [a, b] of [['Roblox', 'Roblox - Windows'], ['Overwatch', 'Overwatch® PC'], ['Inside', 'Inside (video game)'], ['EA SPORTS FC 24', 'EA Sports FC 24']]) assert(sameGame(a, b), `${a} = ${b}`);
for (const [a, b] of [['Minecraft Launcher', 'Minecraft'], ['Fortnite', 'Fortnite Festival'], ['Roblox', 'Roblox Codes Tips Offline'], ['Portal', 'Portal 2'], ['', '']]) assert(!sameGame(a, b), `${a} is not ${b}`);

assert.deepStrictEqual(namesToTry('Minecraft Preview for Windows'), ['Minecraft Preview for Windows', 'Minecraft']);
assert.deepStrictEqual(namesToTry('BOMBANANA! Demo'), ['BOMBANANA! Demo', 'BOMBANANA!']);
assert.deepStrictEqual(namesToTry('Football Manager 27 Pre-game Editor'), ['Football Manager 27 Pre-game Editor', 'Football Manager 27']);
assert.deepStrictEqual(namesToTry('Roblox Player'), ['Roblox Player', 'Roblox']);
assert.deepStrictEqual(namesToTry('Prism Launcher'), ['Prism Launcher']);

const img = (title, caption) => ({ type: 'image', title, caption: caption && { text: caption }, srcset: [{ src: `//x/${title}` }] });
assert.strictEqual(wikiImages([img('File:Zombie.png'), img('File:Crafting.png', 'Crafting')], 'Minecraft').cover, null); // no guessing
assert.strictEqual(wikiImages([img('File:Zombie.png'), img('File:Minecraft_cover.png')], 'Minecraft').cover, 'https://x/File:Minecraft_cover.png');
assert.strictEqual(wikiImages([img('File:Football_Manager_2024.jpg')], 'Football Manager 2024').cover, 'https://x/File:Football_Manager_2024.jpg');

assert.strictEqual(msPoster({ LocalizedProperties: [{ Images: [{ ImagePurpose: 'Logo', Uri: '//a/l' }, { ImagePurpose: 'Poster', Uri: '//a/p' }] }] }), 'https://a/p?w=600');
assert.strictEqual(msPoster(undefined), null);

const from = (purl, murl = 'https://cdn.example.org/a.jpg') => isOfficial({ purl, murl });
assert(from('https://store.playstation.com/x') && from('https://www.igdb.com/games/x'));
assert(!from('https://www.pinterest.com/pin/1') && !from('https://www.studocu.com/x') && !from('https://fakexbox.com/x') && !from('https://xbox.com.evil.org/x') && !from('nonsense'));
assert(!from('https://www.hoyolab.com/article/1', 'https://upload-os-bbs.hoyolab.com/a.jpg') && !from('https://steamcommunity.com/x'));
for (const t of ['Game cover AI generated', 'Midjourney box art', 'Fan-made cover', 'Custom cover']) assert(NOT_COVER.test(t), t);
assert(!NOT_COVER.test('Rain World official box art'));
console.log('covers: ok');
