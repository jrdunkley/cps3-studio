/* Source-bound, fixed-size move edits. Original bytes remain the authority for unedited fields. */
(function(g){
  'use strict';
  const get=(n,p)=>g[n]||(typeof require==='function'&&require(p));
  const Schema=get('CPS3MoveSchema','./schema'),Anim=get('ArtAnim','../../art_editor/js/anim'),Names=get('ArtNames','../../art_editor/js/names');
  const BASE=0x06000000,FORMAT='cps3-moves-v1';
  const tableKinds={hiit:'collision',atit:'attack',boda:'rectangle',hana:'rectangle',atta:'rectangle',cata:'rectangle',caua:'rectangle',hosa:'rectangle',ovix:'overlap',ovct:'overlap_part',stxy:'step',mvxy:'movement',prot:'movement',rict:'catch_pose'};
  const groups={atca:'Normal attacks',saca:'Specials & supers',nmca:'Movement',dmca:'Reactions',btca:'Recovery',caca:'Throws',cuca:'Caught',exca:'Extensions',cbca:'Command bank',yuca:'Other animations'};
  const labels={duration:'Duration',cel_index:'Artwork',signed_attack_selector:'Attack record',collision_index:'Collision record',power_index:'Power index',stun_selector:'Stun selector',own_hit_stop:'Self hit stop',other_hit_stop:'Opponent hit stop',x_offset:'X',y_offset:'Y',width:'Width',height:'Height',sound_selector:'Sound selector',flip:'Flip',event_type:'Event type',next_record:'Next record',x_velocity_q8:'X velocity (1/256)',y_velocity_q8:'Y velocity (1/256)',x_acceleration_q8:'X acceleration (1/256)',y_acceleration_q8:'Y acceleration (1/256)',
    cancel_chain:'Chain into a normal',cancel_target_combo:'Target combo',cancel_rapid:'Rapid press',cancel_special:'Special or taunt',cancel_super:'Super Art',cancel_high_jump:'High jump',cancel_dash:'Dash',cancel_on_release:'Button release counts',
    on_hit_record:'On hit: go to record',on_hit_mode:'On hit: when (0-3)',camera_zoom_level:'Camera zoom level',camera_focus:'Camera focus flags',
    hurt_box_glide_position:'Hurt box glide (position)',hurt_box_glide_size:'Hurt box glide (size)',hit_mark:'Hit mark',
    cpu_hit_range:'CPU reach class',cpu_hit_count:'CPU hit count',cpu_technique_id:'CPU technique ID'};
  const label=s=>labels[s]||s.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
  const hex=n=>'0x'+n.toString(16).toUpperCase().padStart(8,'0');
  function fields(kind,size,opcode){
    if(kind==='frame')return Schema.frame.filter(f=>f.offset+f.width<=size);
    if(kind==='command')return [{name:'opcode',offset:0,width:2,bits:16,shift:0,known:true},...Array.from({length:3},(_,i)=>({name:Schema.operands[opcode]?.[i]||'unknown_operand_'+i,offset:2+i*2,width:2,bits:16,shift:0,signed:true,known:!!Schema.operands[opcode]?.[i],reader:Schema.commands[opcode]?.handler}))];
    return Schema.schemas[kind]?.fields||[];
  }
  function range(f){return {min:f.signed?-(2**(f.bits-1)):0,max:2**(f.bits-(f.signed?1:0))-1};}
  function read(program,address,f){let v=0;for(let i=0;i<f.width;i++)v=v*256+program[address-BASE+f.offset+i];v=Math.floor(v/2**f.shift)%2**f.bits;if(f.signed&&v>=2**(f.bits-1))v-=2**f.bits;return v;}
  function write(program,address,f,value){const r=range(f);if(!Number.isSafeInteger(value)||value<r.min||value>r.max)throw new Error(label(f.name)+' must be a whole number from '+r.min+' to '+r.max+'.');let word=0,at=address-BASE+f.offset;for(let i=0;i<f.width;i++)word=word*256+program[at+i];const width=2**f.bits,shift=2**f.shift,old=Math.floor(word/shift)%width;word+=(value<0?value+width:value)*shift-old*shift;for(let i=f.width-1;i>=0;i--){program[at+i]=word%256;word=Math.floor(word/256);}}
  class Model{
    constructor(program,source){if(!(program instanceof Uint8Array)||program.length!==0x1000000)throw new Error('Load a complete program image.');this.base=program;this.program=program.slice();this.source=source;this.characters=Anim.characters(program);this.cache=new Map();this.targets=new Map();this.edits=new Map();}
    section(character,name){
      const root=this.characters[character]?.roots[name];
      const b=Schema.bounds.find(b=>b[0]===character&&b[1]===name);
      if(b&&root===b[2])return {address:b[2],end:b[3],size:b[3]-b[2]};
      if(root>=BASE&&root<BASE+this.base.length){
        const end=(b&&b[3]>root)?b[3]:BASE+this.base.length;
        return {address:root,end,size:end-root};
      }
      throw new Error('This table has moved outside the program image.');
    }
    moves(character){if(!this.cache.has(character)){const list=Anim.animations(this.base,character).map(a=>{this.section(character,a.section);const records=Names.records(a).filter(r=>r.type!=='unknown').map(r=>this.target({character,section:a.section,address:r.address,size:a.stride,kind:r.type,opcode:r.opcode,record:r.recordNumber,stream:a.address}));return {...a,id:character+':'+a.section+':'+a.slot,records};});this.cache.set(character,list);}return this.cache.get(character);}
    target(spec){const key=spec.character+':'+spec.section+':'+spec.address;let t=this.targets.get(key);if(!t){if(spec.kind==='frame'||spec.kind==='command'){if(spec.address<BASE||spec.address+spec.size>BASE+this.base.length)throw new Error('Record escapes the program image.');}else{const b=this.section(spec.character,spec.section);if(spec.address<b.address||spec.address+spec.size>b.end)throw new Error('Record escapes its section.');}t={...spec,key,fields:fields(spec.kind,spec.size,spec.opcode)};this.targets.set(key,t);}return t;}
    table(character,section,index){const kind=tableKinds[section],size=Schema.schemas[kind]?.size,b=this.section(character,section);if(!size||!Number.isInteger(index)||index<0||(index+1)*size>b.size)throw new Error(label(section)+' record '+index+' is outside its table.');return this.target({character,section,address:b.address+index*size,size,kind,index});}
    values(t,program=this.program){return Object.fromEntries(t.fields.map(f=>[f.name,read(program,t.address,f)]));}
    field(t,name){const f=t.fields.find(f=>f.name===name);if(!f||!f.known||f.pointer||name==='opcode')throw new Error('This field is preserved by the editor.');return f;}
    validate(t,name,value){const f=this.field(t,name),r=range(f);if(!Number.isSafeInteger(value)||value<r.min||value>r.max)throw new Error(label(name)+' must be a whole number from '+r.min+' to '+r.max+'.');if(name==='effect_initializer'){const n=(Schema.effects||[]).length||58,lo=t.kind==='command'?1:0;if(value<lo||value>=n)throw new Error('Effect must be '+lo+' to '+(n-1)+': the effect table has '+n+' entries.');}
      if(t.kind==='frame'&&name==='duration'&&value===0)throw new Error('A frame needs at least one tick; zero would turn it into a command.');
      if(name==='cel_index'){const v=new DataView(this.base.buffer,this.base.byteOffset,this.base.byteLength),p=v.getUint32(0x800004+value*8);if(p<BASE||p>=BASE+this.base.length)throw new Error('Choose a stored artwork record.');}
      const link={signed_attack_selector:['atit',Math.abs(value)],collision_index:['hiit',value],overlap_index:['ovix',value],step_word_index:['stxy',value],rival_catch_index:['rict',value],movement_record_index:['mvxy',value],movement_index:['mvxy',value]}[name];if(link&&value)this.table(t.character,...link);
      if(t.kind==='collision'){const geom={body_set:['boda',4],attack_set:['atta',4],catch_rectangle:['cata',1],caught_rectangle:['caua',1],hosei_rectangle:['hosa',1]}[name];if(geom)this.table(t.character,geom[0],value*geom[1]+geom[1]-1);if(name==='hand_base'||name==='hand_add'){const v=this.values(t);v[name]=value;this.table(t.character,'hana',(v.hand_base+v.hand_add)*4+3);}}
      if(t.kind==='command'&&['target_koc','target_index','target_record','loop_record','records_backward','routine_word_index','work_word_operand','records_forward','variable','source_variable','other_variable','routine_1','routine_2','routine_3','add_routine_4','add_routine_5','add_routine_6','input_flag','image','shadow_cel','command_request'].includes(name))throw new Error('This control-flow operand needs a verified target before it can be changed.');
      return f;
    }
    edit(t,name,value){const f=this.validate(t,name,value),before=read(this.base,t.address,f),key=[t.address+f.offset,f.width,f.bits,f.shift].join(':');write(this.program,t.address,f,value);if(value===before)this.edits.delete(key);else this.edits.set(key,{character:t.character,section:t.section,address:t.address,kind:t.kind,size:t.size,field:name,before,after:value});return this.document();}
    document(){return {format:FORMAT,source:this.source,edits:[...this.edits.values()].sort((a,b)=>a.address-b.address||a.field.localeCompare(b.field))};}
    restore(doc){if(!doc||doc.format!==FORMAT||doc.source!==this.source||!Array.isArray(doc.edits)||doc.edits.length>100000)throw new Error('This move document belongs to a different game or format.');const staged=new Model(this.base,this.source),seen=new Set();for(const e of doc.edits){if(!Number.isInteger(e.character)||e.character<0||e.character>20)throw new Error('Invalid character.');let t;if(tableKinds[e.section]){const b=staged.section(e.character,e.section),size=Schema.schemas[tableKinds[e.section]].size;t=staged.table(e.character,e.section,(e.address-b.address)/size);}else{staged.moves(e.character);t=staged.targets.get(e.character+':'+e.section+':'+e.address);}if(!t||t.kind!==e.kind||t.size!==e.size)throw new Error('Edited record no longer matches its layout.');const f=staged.field(t,e.field),key=[t.address+f.offset,f.width,f.bits,f.shift].join(':');if(seen.has(key))throw new Error('Duplicate move edit.');seen.add(key);if(read(staged.base,t.address,f)!==e.before)throw new Error('Move edit source bytes differ.');staged.edit(t,e.field,e.after);}this.program=staged.program;this.edits=staged.edits;return this;}
    links(t){if(t.kind!=='frame')return {};const v=this.values(t),out={boxes:[],errors:[]},get=(section,index)=>{try{return this.table(t.character,section,index);}catch(e){out.errors.push(e.message);return null;}};if(v.signed_attack_selector)out.attack=get('atit',Math.abs(v.signed_attack_selector));if(v.collision_index!==undefined){out.collision=get('hiit',v.collision_index);if(out.collision){const c=this.values(out.collision);for(const [name,section,index,count]of [['Body','boda',c.body_set,4],['Hands','hana',c.hand_base+c.hand_add,4],['Attack','atta',c.attack_set,4],['Throw','cata',c.catch_rectangle,1],['Caught','caua',c.caught_rectangle,1],['Push','hosa',c.hosei_rectangle,1]])for(let i=0;i<count;i++){const target=get(section,index*count+i);if(target)out.boxes.push({name:name+' '+(i+1),family:name,target,values:this.values(target)});}}}return out;}
  }
  const api={Model,fields,read,write,range,tableKinds,groups,label,hex,FORMAT};g.CPS3Moves=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
