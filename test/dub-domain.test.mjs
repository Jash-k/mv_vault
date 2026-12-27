import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DUB, WALK_VERSION } from '../src/scrape.mjs';

test('dubbed CLI discovers new records on new domain and keeps old series refresh state',()=>{
 assert.equal(DUB,'https://isaidubmovies.com');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dub-domain-'));
 try {
  fs.mkdirSync(path.join(dir,'data'));
  const old='https://isaidub.green/movie/known-2026-tamil-dubbed-web-series/';
  const existing={id:'known-2026',title:'Known',year:2026,kind:'series',pageUrl:old,embeds:[{quality:'720p',url:'https://dub.onestream.today/stream/video/10',season:1,episode:1}],seasons:[{season:1,episodes:[{episode:1,embeds:[{quality:'720p',url:'https://dub.onestream.today/stream/video/10'}]}]}]};
  fs.writeFileSync(path.join(dir,'data/vault.json'),JSON.stringify([existing]));
  fs.writeFileSync(path.join(dir,'data/state.json'),JSON.stringify({done:{[old]:{at:new Date().toISOString(),kind:'series',embeds:1,v:WALK_VERSION}}}));
  fs.writeFileSync(path.join(dir,'mock.mjs'),`globalThis.fetch=async url=>{ const u=new URL(url);
    if(u.hostname==='isaidub.green') throw Error('must not fetch old host');
    if(u.hostname==='isaidubmovies.com'&&u.pathname==='/tamil-dubbed-hollywood-movies/')return new Response('<a href="/movie/known-2026-tamil-dubbed-web-series/">Known (2026)</a><a href="/movie/new-2026-tamil-dubbed-movie/">New (2026)</a>');
    if(u.hostname==='isaidubmovies.com'&&u.pathname==='/movie/known-2026-tamil-dubbed-web-series/')throw Error('recent old-host series must not rewalk');
    if(u.hostname==='isaidubmovies.com'&&u.pathname==='/movie/new-2026-tamil-dubbed-movie/')return new Response('<a href="/movie/new-720p/">720p</a>');
    if(u.hostname==='isaidubmovies.com'&&u.pathname==='/movie/new-720p/')return new Response('<a href="https://dubmv.xyz/download/page/44/">720p</a>');
    if(u.hostname==='dub.onestream.today'&&u.pathname==='/stream/video/44')return new Response('<title>New</title><video src="x"></video>'+ ' '.repeat(500));
    throw Error('unexpected URL '+url);
  };`);
  const runner=path.resolve('src/run.mjs');
  const r=spawnSync(process.execPath,['--import',path.join(dir,'mock.mjs'),runner,'--mode=dubbed','--pages=1','--no-link-check','--metadata-budget-min=0'],{cwd:dir,encoding:'utf8',timeout:15000,env:{...process.env,DELAY_MS:'0',TRIES:'1',TMDB_KEYS:'',TMDB_API_KEY:''}});
  assert.equal(r.status,0,r.stdout+r.stderr);
  const result=JSON.parse(fs.readFileSync(path.join(dir,'data/vault.json'),'utf8'));
  assert.equal(result.length,2);assert.deepEqual(result[0].embeds,existing.embeds);assert.equal(result[0].pageUrl,old);
  assert.equal(result[1].pageUrl,'https://isaidubmovies.com/movie/new-2026-tamil-dubbed-movie/');
  assert.equal(result[1].embeds[0].url,'https://dub.onestream.today/stream/video/44');
  assert.match(r.stdout,/series · refresh in/);
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
