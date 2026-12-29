/* Library checks use the same decompiler and copy action as the view. */
(function (g) {
  const S = g.Studio, a = S.assert;
  S.test('library', 'open original read-only, then make an editable copy', async () => { await S.library.openOriginal(16); a(S.state.project.ui.readOnly === true); let refused = false; try { S.edit('Must refuse', p => { p.name = 'Changed'; }); } catch (_) { refused = true; } a(refused); const notes = JSON.stringify(S.state.project.parts); S.library.makeCopy(); a(!S.state.project.ui.readOnly && JSON.stringify(S.state.project.parts) === notes); });
  S.test('library', 'Capcom copy renders identically for ten seconds', () => { const one = new SF3Engine.Engine(S.pack, { stereo: true }), two = new SF3Engine.Engine(S.pack, { stereo: true }), b = S.state.build(); one.request(16); two.patchAt(SF3Engine.CAVE.preview, b.bytes); two.setRequest(60, SF3Engine.CAVE.preview); two.request(60); const left = one.render(596), right = two.render(596); a(left.length === right.length && left.every((v, i) => v === right[i])); });
  S.test('library', 'template keeps drums, clears pitched notes and unpins tracks', () => { const p = S.library.template(16); a(p.parts.some(x => x.notes.length) && p.parts.filter(x => !['drums', 'perc'].includes(x.role)).every(x => !x.notes.length) && p.parts.every(x => x.track == null)); });
  S.test('library', 'original listing retains the sequence and track structure', () => { const text = S.library.listing(16); a(text.includes('sequence:') && text.includes('track 1') && text.includes('track 16')); });
  S.test('library', 'originals audition before a song has any notes', async () => { S.transport.stop(); S.state.newProject(); await S.transport.reference(16, { silent: true }); a(S.transport.playing && S.transport.referenceCode === 16); S.transport.engine.step(); a(S.transport.engine.frame > 0); S.transport.stop(); });
  S.test('library', 'saved project and versions can be listed', async () => { S.state.newProject(S.demo()); await S.state.save(); const ids = await Kit.store.projects.keys(); a(ids.includes(S.state.project.ui.projectId)); const versions = await S.library.versions(S.state.project.ui.projectId); a(versions.length > 0); });
})(window);

(function (g) {
  'use strict';
  const S = g.Studio, K = g.Kit, el = K.el, clone = x => JSON.parse(JSON.stringify(x));
  const L = S.library = {}; let root, list, search, category = 'capcom', request = 0;
  const song = code => { const result = S.data.songs.find(s => s.code === Number(code)); if (!result) throw new Error('This piece was not found.'); return result; };
  L.openOriginal = async code => {
    if (S.state.project) await S.state.save(); S.transport.stop();
    const original = song(code), project = SF3Decomp.fromGame(original, SF3Data.describe(original)); project.ui = { readOnly: true, originalCode: Number(code), annotations: SF3Decomp.annotate(project) }; S.state.newProject(project); S.showView('compose'); return S.state.project;
  };
  L.makeCopy = () => { const p = clone(S.state.project); p.name += ' copy'; delete p.ui.readOnly; delete p.ui.projectId; S.state.newProject(p); S.showView('compose'); return S.state.project; };
  L.template = code => {
    if (code === 'empty') return SF3Compile.normalize({ format: 'sf3project', version: 2, name: 'Untitled song', bars: 8, parts: [] });
    if (code === 'band') { const p = S.demo(); p.name = 'New band'; p.parts.forEach(part => { if (!['drums', 'perc'].includes(part.role)) part.notes = []; }); p.parts.push(SF3Compile.normalize({ format: 'sf3project', version: 2, parts: [{ id: 'chords', name: 'Chords', role: 'chords', ...SF3Catalog.suggest('chords'), notes: [], voices: 3 }] }).parts[0]); return p; }
    const original = song(code), source = SF3Decomp.fromGame(original, SF3Data.describe(original)), annotations = SF3Decomp.annotate(source), remove = new Set();
    // Decompiled roles follow note ranges, which also look pitched for drum slices. Templates
    // use catalog instrument roles so those slices remain drums, without changing the original.
    for (const part of source.parts) part.role = S.state.catalog.programs[part.bank + ':' + part.program]?.role || part.role || 'fx';
    const p = SF3Compile.normalize({ format: 'sf3project', version: 2, name: 'In the style of ' + original.name, bars: 8, bpm: source.bpm, loop: { on: true, start: 0, end: 1536 }, parts: source.parts.map(part => ({ id: part.id, name: SF3Catalog.nameOf(S.state.catalog, part.bank, part.program), role: part.role, bank: part.bank, program: part.program, volume: part.volume, expression: part.expression, pan: part.pan, voices: 1, vibrato: part.vibrato, notes: ['drums', 'perc'].includes(part.role) ? part.notes.filter(n => n.t >= 0 && n.t < 768).map(n => ({ t: n.t, n: n.n, len: n.len, v: n.v })) : [] })) });
    for (const ann of annotations) { const from = p.parts.find(x => x.id === ann.of), target = p.parts.find(x => x.id === ann.partId); if (!from || !target || from.bank !== target.bank || from.program !== target.program || ann.level == null || remove.has(from.id)) continue; from.devices.push({ type: ann.kind, on: true, delay: ann.delay, offset: ann.delay, interval: ann.interval, level: ann.level, pan: target.pan, repeats: 1 }); remove.add(target.id); }
    p.parts = p.parts.filter(x => !remove.has(x.id)); return SF3Compile.normalize(p);
  };
  L.versions = async id => (await K.store.versions.keys()).filter(k => String(k).startsWith(id + ':')).sort().reverse();
  L.projects = async () => { const keys = (await K.store.projects.keys()).filter(k => String(k).startsWith('music-') && k !== 'music-selftest'); return Promise.all(keys.map(async id => { const project = await K.store.projects.get(id), versions = await L.versions(id), time = versions.length ? Number(versions[0].split(':')[1]) : null; return { id, project, time, versions }; })); };
  L.listing = code => SF3Seq.listing(SF3Seq.compile(SF3Data.describe(song(code)).seq));
  /* Every music project in the workspace: style/music_index.js lists them in data/music_index.js and keeps
   * each version's own file, gzipped, in data/music/<id>.js. Opening one goes through the same open as
   * Open file..., so a MIDI, score, song file or project behaves exactly as when it is opened by hand. */
  const loading = new Map();
  g.SF3_MUSIC_FILE = (id, name, payload) => { const job = loading.get(id); if (job) job.done({ name, payload }); };
  function musicFile(id) {
    if (loading.has(id)) return loading.get(id).promise;
    const job = {}; job.promise = new Promise((resolve, reject) => { job.done = resolve; job.fail = reject; }); loading.set(id, job);
    const script = document.createElement('script'); script.src = 'data/music/' + id + '.js';
    script.onload = () => { script.remove(); job.fail(new Error('This version’s copy could not be read. Run node style/music_index.js again.')); };
    script.onerror = () => { script.remove(); job.fail(new Error('This version’s copy is missing. Run node style/music_index.js again.')); };
    document.head.append(script); job.promise.finally(() => loading.delete(id)).catch(() => {});
    return job.promise;
  }
  async function unpack(payload) { const raw = Uint8Array.from(atob(payload.gz), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
  L.music = () => g.SF3_MUSIC && Array.isArray(g.SF3_MUSIC.songs) ? g.SF3_MUSIC : null;
  L.openMusic = async version => { const { name, payload } = await musicFile(version.id); await S.state.open(new File([await unpack(payload)], name)); S.showView('compose'); return S.state.project; };
  const musicFacts = v => v.midi ? 'MIDI file' : `${v.bpm} BPM · ${v.bars} bars · ${v.parts} parts`;
  const button = (text, hint, run, primary = false) => el('button.btn', { class: primary ? 'primary' : 'ghost', 'data-tip': text + '|' + hint, onclick: e => { try { Promise.resolve(run(e)).catch(error => K.toast(error.message, { kind: 'bad' })); } catch (error) { K.toast(error.message, { kind: 'bad' }); } } }, text);
  function row(title, details, actions, note) { return el('div.library-row', null, el('div.library-title', null, el('b', null, title), el('small.hint', null, details), note && el('span.hint', null, note)), el('div.hbox', null, actions)); }
  async function use(project) { await S.state.save(); S.transport.stop(); S.state.newProject(project); S.showView('compose'); }
  function musicVersions(song) {
    const kept = song.versions.filter(v => !v.work), work = song.versions.filter(v => v.work);
    K.dialog({ title: song.title + ' · versions', width: 760, buttons: [{ label: 'Close', value: null }], body: ctx => {
      const line = v => el('div.library-version', null,
        el('div.library-title', { 'data-tip': v.label + '|' + v.name + ' · ' + v.path + (v.copies ? ` (and ${v.copies} identical ${v.copies === 1 ? 'copy' : 'copies'})` : '') }, el('b', null, v.label),
          el('small.hint', null, [v.made, musicFacts(v), v.id === song.main && 'the main version', v.name].filter(Boolean).join(' · '))),
        button('Open', 'Open this version as an editable project.', async () => { await L.openMusic(v); ctx.close(null); }, v.id === song.main));
      const host = el('div.library-versions', null, el('h4', null, `Versions (${kept.length})`), ...kept.map(line));
      if (work.length) host.append(el('details', null, el('summary', null, `Work files (${work.length}): local build passes and trials`), ...work.map(line)));
      return host;
    } });
  }
  function musicRows(query, result) {
    const M = L.music(), hit = s => !query || [s.title, s.note, ...s.versions.map(v => v.name + ' ' + v.label)].some(t => String(t).toLowerCase().includes(query));
    for (const section of M.sections) {
      const songs = M.songs.filter(s => s.section === section.id && hit(s)); if (!songs.length) continue;
      result.push(el('div.library-section', null, el('b', null, section.title), el('small.hint', null, section.about)));
      for (const s of songs) {
        const main = s.versions.find(v => v.id === s.main) || s.versions[0], more = s.versions.length - 1;
        result.push(row(s.title, [s.note, musicFacts(main), more ? `${more} more version${more === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '),
          [more ? button('Versions', 'Every version found: the ones handed over or saved first, then work files.', () => musicVersions(s)) : null,
           button('Open', 'Open ' + (main.midi ? 'this MIDI file' : main.name) + ' as an editable project.', () => L.openMusic(main), true)]));
      }
    }
  }
  async function versions(item) { const host = el('div.library-versions'); for (const key of item.versions) host.append(button(new Date(Number(key.split(':')[1])).toLocaleString(), 'Restore this saved version as a new copy.', async () => { const p = await K.store.versions.get(key); delete p.ui.projectId; p.name += ' restored'; await use(p); })); K.dialog({ title: item.project.name + ' · versions', body: host, width: 560 }); }
  async function draw() {
    if (!list) return; const token = ++request, query = (search.value || '').toLowerCase(), result = [], match = name => name.toLowerCase().includes(query);
    if (category === 'capcom') for (const piece of S.data.songs.filter(p => match(p.name))) { const info = SF3Data.describe(piece); result.push(row(piece.name, `${info.bpm.toFixed(1)} BPM · ${Number((info.bars || Math.max(...info.tracks.map(t => t.end || 0)) / 192).toFixed(1))} bars · ${info.tracks.length} tracks · ${K.fmt.bytes(piece.bytes?.length || SF3Seq.compile(info.seq).length)}`, [button('Play', 'Hear this original in the game’s sound driver.', () => S.transport.reference(piece.code)), button('Open', 'Inspect Capcom’s original without changing it.', () => L.openOriginal(piece.code), true), button('⋯', 'MIDI, WAV and Under the hood.', function (e) { const anchor = e.currentTarget; K.menu(anchor, [{ label: 'Export MIDI', run: () => { const p = SF3Decomp.fromGame(piece, info); K.download(piece.name + '.mid', SF3Midi.fromProject(p), 'audio/midi'); } }, { label: 'Export WAV', run: async () => { const bytes = await S.deliver.referenceWav(piece.code); K.download(piece.name + '.wav', bytes, 'audio/wav'); } }, { label: 'Under the hood', run: () => K.dialog({ title: piece.name + ' · Under the hood', body: el('pre.library-listing', null, L.listing(piece.code)), width: 900 }) }]); })])); }
    else if (category === 'arrangements' && L.music()) musicRows(query, result);
    else if (category === 'arrangements') for (const item of (g.SF3_LIBRARY || []).filter(p => match(p.name))) result.push(row(item.name, `${item.folder} · ${item.bpm} BPM · ${item.bars} bars · ${item.tracks} tracks`, [button('Open', 'Open this arrangement as an editable project.', () => use(SF3Compile.upgrade(item.project)), true)]));
    else if (category === 'templates') { for (const [code, title, description] of [['empty', 'Empty song', 'An empty page for your own music.'], ['band', 'Drums, bass, chords, lead', 'A small band with a drum pattern to begin.'], ...S.data.songs.filter(s => s.code >= 10 && s.code <= 43).map(s => [s.code, 'In the style of ' + s.name, 'The instruments, levels and drum bars; room for your own melody.'])]) if (match(title)) result.push(row(title, description, [button('Start', 'Start a new song from this template.', () => use(L.template(code)), true)])); }
    else { const projects = await L.projects(); for (const item of projects.sort((a, b) => (b.time || 0) - (a.time || 0)).filter(x => match(x.project.name))) result.push(row(item.project.name, `${item.project.bars} bars · ${item.project.bpm} BPM · ${item.time ? new Date(item.time).toLocaleString() : 'Saved locally'}`, [button('Open', 'Open this saved project.', () => use(item.project), true), button('Versions', 'Restore any of its last twenty autosaves.', () => versions(item)), button('⋯', 'Duplicate, export or delete this project.', e => K.menu(e.currentTarget, [{ label: 'Duplicate', run: () => { const p = clone(item.project); delete p.ui.projectId; p.name += ' copy'; return use(p); } }, { label: 'Export project', run: () => K.download(item.project.name + '.sf3project.json', JSON.stringify(item.project, null, 2), 'application/json') }, { label: 'Delete project', danger: true, run: async () => { if (await K.confirm('Delete this saved project and its versions?', { danger: true })) { await K.store.projects.del(item.id); for (const key of item.versions) await K.store.versions.del(key); draw(); } } }]))])); }
    if (!list || token !== request) return; list.replaceChildren(...result); if (!result.length) list.append(el('div.empty', null, el('b', null, 'Nothing here yet.'), el('p', null, category === 'arrangements' && !query ? 'Arrangements appear when your private library is present.' : 'Try another search, start a song or open a project.')));
  }
  S.view({ id: 'library', title: 'Library', icon: 'library', mount(host) { root = el('div.library-workspace'); const nav = el('nav.library-nav'); search = el('input.field', { placeholder: 'Search the library', 'aria-label': 'Search library', 'data-tip': 'Search|Find a piece or project by name.', oninput: draw }); nav.append(el('h3', null, 'Library'), search); for (const [id, title] of [['capcom', 'Capcom’s music'], ['arrangements', 'Arrangements'], ['templates', 'Templates'], ['projects', 'My projects']]) nav.append(button(title, 'Show ' + title.replace(/^My /, 'your ').replace(/^(?!your |Capcom)./, c => c.toLowerCase()) + '.', () => { category = id; for (const b of nav.querySelectorAll('[data-category]')) b.classList.toggle('on', b.dataset.category === id); draw(); }, false)); [...nav.querySelectorAll('button')].forEach((b, i) => { b.dataset.category = ['capcom', 'arrangements', 'templates', 'projects'][i]; b.classList.toggle('on', b.dataset.category === category); }); nav.append(el('span.grow'), button('Open file…', 'Open a MIDI, project, song or score.', () => K.run('music.open')), el('p.hint', null, 'Drop files anywhere. Your projects and ROM data stay on this computer.')); list = el('div.library-list'); root.append(nav, list); host.append(root); draw(); }, unmount() { ++request; root = list = search = null; } });
  K.action({ id: 'library.open', title: 'Library', hint: 'Explore Capcom’s music, templates and your projects.', group: 'Music', run: () => S.showView('library') });
})(window);
