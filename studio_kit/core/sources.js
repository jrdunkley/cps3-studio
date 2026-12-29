/* Public source identities. Compatibility is an operation-specific proof, not a version guess.
 * A game set is recognised by the SHA-256 of its decrypted 16 MiB program image (program) and of its 64 MiB
 * graphics and sound image (data). Known releases are listed below so they get friendly names automatically;
 * any other valid Street Fighter III 3rd Strike (sfiii3nr1-layout) ROM set is accepted as a first-class custom
 * source keyed by its own program and data SHA-256 fingerprints, keeping project and storage isolation intact. */
(function(g){
  'use strict';
  const data='605dec69e5895663cdd99f01e3f6bcdb62e10073b475d3b876f1ddd065a0f350',bios='8303455407cef92fde62ab6509515cacd0878e21eaa9c3295aca916614d60b3a';
  const HEX64=/^[0-9a-f]{64}$/i,ID_OK=/^[a-z][a-z0-9_]*$/i;
  const original={id:'original',title:'Original game',short:'Original',store:'rom',pack:'music',program:'35ac2d569893926599b0f68d772e98f412573fb76b305ba3ed910f6136dd2de0',data,bios,about:'Street Fighter III 3rd Strike · Japan 990512 NO CD (rev 1)',hint:'The original game: Fightcade’s sfiii3nr1.zip and sfiii3.zip (Fightcade\\emulator\\fbneo\\ROMs).',runtime:[],listed:true};
  /* [id, version, program, data, labelPrefix?] in release order. Earlier ids are kept so saved projects still open. */
  const RELEASES=[
    ['infinite','1.033','0d97e70a16b287bd5ffc16c8119d35e0748e59aa02dd3c316762275bee52c10d',data],
    ['infinite104','1.04','cd05243fa991ea252d78d0f214393fb8c40a1bce3ebd08d511521ecab18f3f9e',data],
    ['infinite1041','1.041','d172e4cbc0960b82fd9fbe7ecc52b99cad29410dc3047805199ac9a81e653beb',data],
    ['infinite1041b','1.041b / 1.05a','3fa956f00059f02d44a032167b40af8f9314972dc299aac7f44f77924c52e739',data],
    ['infinite105b','1.05b','28be8963cdf27e79025f5a5f12ee3045a176a6ad7986cfe11c02c64646688f39',data],
    ['infinite105c','1.05c','e346e10c574780fd7529a5032579cc4b7ca93cea79d146f7dce20d1f50f27f03',data],
    ['infinite106','1.06','207f33139a521b763528424fbf9c0f2ca9d4fe53c20978bfea615ac8cee6e646','59f02dada17d72e6a75e14e3fa7e3cbcb14b6660bb7f9a30a94895babbab7a65'],
    ['infinite1061','1.06-1','8239a237ed0eb97dba2a0c47f26a2f474a253ceb23d58c143b34c257acc0d6b6','1910ed891c87b58827bb61eb2a7bfe3ebebdf388686cd4ca5806dc33f2264d7c'],
    ['infinite1062','1.06-2','89999340c094719cb79639b5fb78a92d14aa15e9c9e2284663db1401732836a7','e0232baaa759c6e0a63ae83264145401e81743aac5a286671fffb2fcf6914c7c'],
    ['infinite1063','1.06-3','ab08722a0ad0b2c4020d03bea2c1fa4038fc03b66313860e97251f50e571e0c1','b9708ca5ef8bdc2a2848b9794fbb392a76b1947270f6a7052123bf874bb3b90d'],
    ['infinite107','1.07','82bbc7d671c39b72c307dc08b10a2665a8eda1dfa5106132ee16db18e2ac68e7','43d941f3851ae9f2dc21c7d395b631cc870f3295adbae847d881de23cfdc160a'],
    ['infinite1071','1.07-1','6995ea84d2c221ceea8466d28d4bed66f625c2f49ea4a3cb6b31fdcfa9bfebc8','43d941f3851ae9f2dc21c7d395b631cc870f3295adbae847d881de23cfdc160a'],
    ['infinite107b','1.07b','6ce1686649ce9f820fb6c7fd75b05af022f1d162fff538d65c3ed4211f8cd004','fe9bb660e68a85d02134e66e5148a43fab7e4cd80f69ece271a7d28d27db40b2'],
    ['ssf3_11','1.1','8e83b8a737bfe56aa54c0e0571b188531e760062e3281b7a87f327095fdbcbe2','eaf20357801f64045cbf5e0a098788cd81a6a2f20a8f1dfa37651ee046766aa4','Super Street Fighter 3'],
    ['ssf3_12','1.2','8ee51ae90bd900ed40354813c86f93bb64fe16932cd68326c5947a18783c897a','88f24f2affd1467037a355196007cdc0f489b27ba1dc263680b1d20b10e9c566','Super Street Fighter 3'],
  ];
  const CURRENT='ssf3_12';
  function infinite([id,version,program,setData,brand],order){
    const current=id===CURRENT,prefix=brand||'Infinite',title=prefix+' '+version,short=(brand?'SSF3 ':'Infinite ')+version;
    return {id,title,short,family:'infinite',release:version,order,current,listed:current,store:'rom.'+id,pack:'music.'+id,program,data:setData,bios,about:title+' · Japan 990512 NO CD (rev 1)',
      hint:title+': prepared ROMs (Infinite\\roms) and mode settings (Infinite\\modes). Choose the folder containing Infinite.exe or the ROM zips directly.',
      modes:['Super SF3','3rd Strike','3v3'],modeOffsets:[37,85],folder:{marker:'Infinite.exe',inner:'Infinite',zips:'roms',settings:'modes',settingsExt:'.nv'},runtime:['infinite','assists','super-assists']};
  }
  const list=[original,...RELEASES.map(infinite)];
  const byId=new Map(list.map(s=>[s.id,s]));
  const customById=new Map();
  function register(def){
    if(!def||typeof def.id!=='string'||!ID_OK.test(def.id)||byId.has(def.id)||!HEX64.test(def.program||''))throw new Error('Custom source needs a valid id and program SHA-256.');
    if(def.data&&!HEX64.test(def.data))throw new Error('Custom source data SHA-256 is invalid.');
    if(def.bios&&!HEX64.test(def.bios))throw new Error('Custom source BIOS SHA-256 is invalid.');
    const clean=JSON.parse(JSON.stringify({custom:true,listed:true,bios,...def,store:def.store||'rom.'+def.id,pack:def.pack||'music.'+def.id}));
    customById.set(clean.id,clean);
    return JSON.parse(JSON.stringify(clean));
  }
  function makeCustom({program,data:setData,bios:setBios,title,short,id,hasModes,kind,folderName}){
    if(!HEX64.test(program||''))throw new Error('Custom source needs a 64-character program SHA-256.');
    if(setData&&!HEX64.test(setData))throw new Error('Custom source data SHA-256 is invalid.');
    const p8=program.slice(0,8),p12=program.slice(0,12),d8=setData?setData.slice(0,8):'';
    const clash=list.some(x=>x.program===program)&&d8;
    const cid=id||(clash?'rom_'+p12+'_'+d8:'rom_'+p12);
    const baseMatch=list.find(x=>x.program===program);
    const label=title||(baseMatch&&d8?`${baseMatch.title} (modified ${d8})`:(kind==='infinite'||hasModes)?`Super Street Fighter 3 (${p8})`:folderName?`Custom ROM · ${folderName}`:`Custom ROM (${p8})`);
    const shortLabel=short||(baseMatch&&d8?`${baseMatch.short} (${d8})`:(kind==='infinite'||hasModes)?`SSF3 (${p8})`:`Custom (${p8})`);
    const def={id:cid,title:label,short:shortLabel,custom:true,listed:true,store:'rom.'+cid,pack:'music.'+cid,program,data:setData||undefined,bios:setBios||bios,
      about:`Custom Street Fighter III 3rd Strike ROM (${p12}${d8?' · data '+d8:''})`,
      hint:'Custom 3rd Strike ROM set (sfiii3nr1.zip and sfiii3.zip).'};
    if(kind==='infinite'||hasModes){def.family='infinite';def.modes=['Super SF3','3rd Strike','3v3'];def.modeOffsets=[37,85];def.folder={marker:'Infinite.exe',inner:'Infinite',zips:'roms',settings:'modes',settingsExt:'.nv'};}
    return register(def);
  }
  function get(id){const s=byId.get(id)||customById.get(id);if(!s)throw new Error('Unknown source: '+id);return JSON.parse(JSON.stringify(s));}
  function getOrCustom(s){
    if(s&&byId.has(s.id))return get(s.id);
    if(s&&customById.has(s.id))return get(s.id);
    if(s&&typeof s.id==='string'&&ID_OK.test(s.id)&&HEX64.test(s.program||''))return makeCustom({id:s.id,program:s.program,data:s.data,bios:s.bios,hasModes:s.mode!=null});
    throw new Error('Unknown source: '+(s&&s.id));
  }
  function byProgram(program,setData){
    const matches=list.filter(x=>x.program===program);
    if(matches.length){
      const exact=setData?matches.find(x=>x.data===setData):matches[0];
      if(exact)return get(exact.id);
    }
    const custom=[...customById.values()].find(x=>x.program===program&&(!setData||!x.data||x.data===setData));
    return custom?get(custom.id):null;
  }
  const current=()=>get(CURRENT);
  function identity(s){
    if(!s||typeof s.id!=='string'||!ID_OK.test(s.id))throw new Error('Unknown source: '+(s&&s.id));
    const mode=s.mode==null?null:s.mode;
    const def=byId.get(s.id);
    if(def){
      if(def.program!==s.program||s.data&&s.data!==def.data||s.bios&&s.bios!==def.bios)throw new Error('Source fingerprints do not match '+def.title);
      if(mode!==null&&(!def.modes||!Number.isInteger(mode)||mode<0||mode>=def.modes.length))throw new Error('Invalid source mode');
      if(s.settings&&!HEX64.test(s.settings))throw new Error('Invalid settings fingerprint');
      return {id:def.id,mode,program:def.program,data:def.data,bios:def.bios,...(s.settings?{settings:s.settings}:{})};
    }
    if(!HEX64.test(s.program||''))throw new Error('Source needs a valid program SHA-256 fingerprint');
    if(s.data&&!HEX64.test(s.data))throw new Error('Invalid data fingerprint');
    if(s.bios&&!HEX64.test(s.bios))throw new Error('Invalid BIOS fingerprint');
    if(mode!==null&&(!Number.isInteger(mode)||mode<0||mode>15))throw new Error('Invalid source mode');
    if(s.settings&&!HEX64.test(s.settings))throw new Error('Invalid settings fingerprint');
    const c=customById.get(s.id);
    const dataHash=s.data||(c&&c.data)||undefined,biosHash=s.bios||(c&&c.bios)||bios;
    return {id:s.id,mode,program:s.program,...(dataHash?{data:dataHash}:{}),bios:biosHash,...(s.settings?{settings:s.settings}:{})};
  }
  function key(s){const v=identity(s);return [v.id,v.mode==null?'original':v.mode,v.program,v.data||'nodata',v.bios,v.settings||'factory'].join(':');}
  function equal(a,b){return key(a)===key(b);}
  const api={list,get,getOrCustom,register,makeCustom,byProgram,current,CURRENT,BIOS:bios,identity,key,equal};g.CPS3Sources=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
