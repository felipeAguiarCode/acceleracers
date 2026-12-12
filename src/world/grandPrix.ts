import * as THREE from 'three';
import { CIRCUIT } from '../circuits';
import { getRoadSample, sceneryPoint } from '../track';
import type { GrandPrixId } from '../tracks/grandPrix';
import { addInstances, getMatrix, getRibbon, getRoadClearance, getSignTexture, getTerrainStrip, hash, type Chunk, type Materials, type WorldTheme } from './common';
import { boatMaterials, marinaBoat } from './marinaBoat';
import { addHarbour, addVenueTerrain, inHarbour } from './gpTerrain';

export const pitModels = ['gp_grandstand','gp_bleachers','gp_garage','gp_control','gp_marquee','gp_flag'];
const eifelTrees = ['woodland_pine_2','woodland_pine_4','woodland_birch_1','woodland_broadleaf_4'];
const parkTrees = ['woodland_broadleaf_2','woodland_broadleaf_4','woodland_pine_1','touge_birch'];
const city = ['coast_townhouse_a','coast_townhouse_b','coast_townhouse_c','coast_villa_b','miami_deco_a','miami_tower_b'];
const cube = new THREE.BoxGeometry();
const white = new THREE.Color('#d9d6cf'), gravel = new THREE.Color('#b8a079'), lawn = new THREE.Color('#88a24c');
type Ground = (x: number, z: number) => number;
function place(chunk: Chunk, ground: Ground, model: string, s: number, lateral: number, scale: number, angle: number, tree = false) {
  const p = sceneryPoint(getRoadSample(s), lateral);
  const base = ground(p.x, p.z);
  // A grove on one bend can reach the runoff on a neighbouring leg of the same lap.
  if (tree && getRoadClearance()?.blocksAtHeight(p.x, p.z, scale * 0.14, base, base + scale, CIRCUIT.profile.railOffset + 0.4)) return;
  chunk.placements[model].push({distance: s, lateral, scale, angle, height: base - p.y});
}
function paddock(chunk: Chunk, ground: Ground, id: GrandPrixId, materials: Materials) {
  const lap = CIRCUIT.lapLength!, street = id === 'monaco', rail = CIRCUIT.profile.railOffset;
  const side = street ? -1 : 1;
  const apronColor = new THREE.Color('#737880');
  for (const [lo,hi] of [[0,street ? 98 : 234],[lap-(street ? 64 : 150),lap]]) {
    const start = Math.max(lo,chunk.start), end = Math.min(hi,chunk.end);
    if (end<=start) continue;
    const offsets = [rail+1,rail+9,rail+17,rail+(street ? 22 : 44)].map(x=>-side*x).sort((a,b)=>a-b);
    const surface = getTerrainStrip(start,end,offsets,(s,offset)=>{
      const p=sceneryPoint(getRoadSample(s),offset);
      return {y:ground(p.x,p.z)+0.10,color:apronColor};
    },3);
    chunk.group.add(new THREE.Mesh(surface,materials.gpPaving));
  }
  for (let s = Math.ceil(chunk.start / 12) * 12; s < chunk.end; s += 12) {
    const line = s > lap/2 ? s - lap : s;
    if (line < (street ? -58 : -144) || line > (street ? 92 : 228)) continue;
    place(chunk,ground,'gp_grandstand',s,side*(rail+12),13.7,side*Math.PI/2);
    place(chunk,ground,Math.abs(line) < 15 ? 'gp_control' : 'gp_garage',s,-side*(rail+15),Math.abs(line)<15 ? 5.9 : 8.0,-side*Math.PI/2);
    if (s % 48 === 0) {
      place(chunk,ground,'gp_flag',s,side*(rail+3),6,0);
      if (!street) place(chunk,ground,'gp_marquee',s,-side*(rail+37),5,-side*Math.PI/2);
    }
  }
}
const stands: Record<GrandPrixId,number[]> = {
  'nurburgring-gp':[615,875,2430,3610,4600], monaco:[266,915,2170,2460,2670,3000], suzuka:[430,1270,2690,3750,5160,5350],
};
const braking: Record<GrandPrixId,number[]> = {
  'nurburgring-gp':[650,1715,2465,3615,4580],monaco:[277,1170,1310,2145,2990],suzuka:[450,1940,2240,2700,3580,5175],
};
function addRunoff(chunk: Chunk, materials: Materials, ground: Ground, id: GrandPrixId) {
  const rail=CIRCUIT.profile.railOffset;
  const colours = id==='suzuka' ? ['#42885e','#eceadd','#b43f41','#c0a984'] : ['#617761','#d6dbd5','#547b87','#c7b294'];
  for (const apex of braking[id]) {
    const start=Math.max(chunk.start,apex-75), end=Math.min(chunk.end,apex+56);
    if(start>=end) continue;
    const side=getRoadSample(apex).curvature>=0 ? 1 : -1;
    const extent=(s:number)=>Math.min(1,Math.max(0,(s-apex+75)/36),Math.max(0,(apex+56-s)/32));
    const widths=[0,4.8,5.7,9.6,29];
    for (let band=0;band<4;band++) {
      const offsets=[widths[band],widths[band+1]].map(width=>(s:number)=>side*(rail+1.28+width*extent(s)));
      if (side<0) offsets.reverse();
      const color=new THREE.Color(colours[band]);
      const geo=getTerrainStrip(start,end,offsets,(s,offset,_j,y)=>{
        const p=sceneryPoint(getRoadSample(s),offset), t=Math.min(1,Math.max(0,(Math.abs(offset)-rail-1.28)/3));
        return {y:THREE.MathUtils.lerp(y-0.15,ground(p.x,p.z)+0.11,t),color};
      },2);
      chunk.group.add(new THREE.Mesh(geo,band === 3 ? materials.terrain : materials.gpPaving));
    }
  }
}
function wheel(chunk: Chunk, ground: Ground, materials: Materials) {
  const s = 5395;
  if (s < chunk.start || s >= chunk.end) return;
  const base = sceneryPoint(getRoadSample(s), -95);
  const group = new THREE.Group(); group.position.set(base.x,ground(base.x,base.z),base.z);
  group.rotation.y = getRoadSample(s).heading + 0.36;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(23,0.5,6,64), materials.white);
  rim.position.y = 28; group.add(rim);
  const bars: THREE.Matrix4[] = [], cabins: THREE.Matrix4[] = [];
  const rod = (a: THREE.Vector3,b: THREE.Vector3,width: number) => {
    const delta = b.clone().sub(a);
    bars.push(new THREE.Matrix4().compose(a.clone().lerp(b,0.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize()),new THREE.Vector3(width,delta.length(),width)));
  };
  const hub = new THREE.Vector3(0,28,0);
  for (const x of [-8,8]) for (const z of [-5,5]) rod(new THREE.Vector3(x,0,z),hub,1.25);
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI / 14, p = new THREE.Vector3(23*Math.cos(a),28+23*Math.sin(a),0);
    rod(hub,p,0.28);
    cabins.push(new THREE.Matrix4().makeScale(2.05,2.3,2.7).setPosition(p.x,p.y-1.35,0));
  }
  addInstances(group,cube,materials.white,bars); addInstances(group,cube,materials.gpRed,cabins);
  group.name = 'Suzuka observation wheel'; chunk.group.add(group);
}

function moorBoats(chunk: Chunk, materials: Materials) {
  // Fingers extend into the basin from the northern quay. Each side has individual berths.
  const boats = [marinaBoat(materials,false),marinaBoat(materials,true)];
  const batches = new Map<THREE.Material,Map<THREE.BufferGeometry,THREE.Matrix4[]>>();
  const decks: THREE.Matrix4[] = [], bollards: THREE.Matrix4[] = [];
  const quays = [[-163,239],[-228,242],[-310,246],[-386,264],[-465,287]];
  for (const [index,[x,z]] of quays.entries()) {
    decks.push(new THREE.Matrix4().makeScale(3.1,1.0,85).setPosition(x,1.32,z-42));
    for (let berth=0;berth<4;berth++) for (const side of [-1,1]) {
      const seed=index*13.14+berth*2.18+side, scale=1.38+hash(seed)*0.68;
      const bx=x+side*(3+5.5*scale), bz=z-19-berth*17;
      if (!inHarbour(bx,bz) || !inHarbour(bx+side*12,bz)) continue;
      const boat=boats[hash(seed+5)<0.78 ? 1 : 0];
      boat.position.set(bx,1,bz);
      boat.rotation.y=side*Math.PI/2+0.10*(hash(seed+1)-0.5);
      boat.scale.setScalar(scale);
      boat.updateMatrixWorld(true);
      bollards.push(new THREE.Matrix4().makeScale(0.34,0.7,0.34).setPosition(x+side,2.04,bz-1.5));
      for (const part of boat.children as THREE.Mesh<THREE.BufferGeometry,THREE.Material>[]) {
        let shapes=batches.get(part.material);
        if (!shapes) { shapes=new Map(); batches.set(part.material,shapes); }
        const poses=shapes.get(part.geometry) ?? [];
        poses.push(part.matrixWorld.clone()); shapes.set(part.geometry,poses);
      }
    }
  }
  for (const [material,shapes] of batches) for (const [geometry,poses] of shapes) addInstances(chunk.detail,geometry,material,poses);
  addInstances(chunk.group,cube,materials.concrete,decks); addInstances(chunk.detail,cube,materials.metal,bollards);
}

function casinoSquare(chunk: Chunk, ground: Ground, materials: Materials) {
  const s=890;
  if (s<chunk.start || s>=chunk.end) return;
  const sample=getRoadSample(s), p=sceneryPoint(sample,-45);
  const group=new THREE.Group(); group.name='Casino Square pavilion';
  group.position.set(p.x,ground(p.x,p.z)-0.35,p.z); group.rotation.y=sample.heading+Math.PI/2;
  const stone: THREE.Matrix4[]=[], trim: THREE.Matrix4[]=[], glass: THREE.Matrix4[]=[];
  const part=(list:THREE.Matrix4[],x:number,y:number,z:number,w:number,h:number,d:number)=>
    list.push(new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  part(stone,0,6,0,39,15,15); part(trim,0,13.7,0,40.4,0.9,16.4);
  part(trim,0,7.2,0,40,0.5,15.8);
  for (let x=-17;x<=17;x+=3.4) for (const z of [-7.55,7.55]) {
    part(glass,x,10.4,z,1.85,3.8,0.15); part(glass,x,3.9,z,2.15,4.3,0.15);
    part(trim,x-1.39,5.3,z,0.4,9.8,0.4);
  }
  for (const x of [-15.8,15.8]) {
    part(stone,x,15,0,7.8,4,8.8); part(trim,x,17,0,8.6,0.65,9.3);
    const dome=new THREE.Mesh(new THREE.SphereGeometry(4.5,16,10,0,Math.PI*2,0,Math.PI/2),materials.gpPatina);
    dome.position.set(x,17.2,0); dome.scale.y=1.35; group.add(dome);
    part(trim,x,23.7,0,0.26,1.9,0.26);
  }
  addInstances(group,cube,materials.gpStone,stone); addInstances(group,cube,materials.white,trim); addInstances(group,cube,materials.gpGlass,glass);
  chunk.group.add(group);
}

function hospitality(chunk: Chunk, materials: Materials, ground: Ground, id: GrandPrixId) {
  const s=115;
  if (s<chunk.start || s>=chunk.end) return;
  const p=sceneryPoint(getRoadSample(s),-51), base=ground(p.x,p.z)-p.y;
  const concrete: THREE.Matrix4[]=[], glass: THREE.Matrix4[]=[];
  for (let floor=0;floor<3;floor++) {
    concrete.push(getMatrix(s,-51,base+floor*4.3,new THREE.Vector3(16.4,0.65,63)));
    glass.push(getMatrix(s,-51,base+floor*4.3+2.15,new THREE.Vector3(15.3,3.95,61.5)));
  }
  concrete.push(getMatrix(s,-51,base+13.0,new THREE.Vector3(17.4,0.82,65)));
  addInstances(chunk.group,cube,materials.white,concrete); addInstances(chunk.group,cube,materials.gpGlass,glass);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(43,2.7),new THREE.MeshBasicMaterial({
    map:getSignTexture(id==='suzuka' ? 'SUZUKA CIRCUIT' : 'NÜRBURGRING','RACE CONTROL',CIRCUIT.accent,512),
    side:THREE.DoubleSide,
  }));
  sign.position.copy(sceneryPoint(getRoadSample(s),-42.2)); sign.position.y+=base+12.9;
  sign.rotation.y=getRoadSample(s).heading+Math.PI/2; chunk.group.add(sign);
}

export function gpTheme(id: GrandPrixId): WorldTheme {
  const street = id === 'monaco';
  let ground: Ground = () => 0;
  const vegetation = street ? ['coast_palm','coast_cypress','woodland_palm_2'] : id==='suzuka' ? parkTrees : eifelTrees;
  const lots: {x:number;z:number;r:number}[] = [];
  return {
    models: [...pitModels,...vegetation,...(street ? city : [])], kerbs: true, lamps: { layout: 'alternate', spacing: street ? 42 : 64, lateralExtra: street ? -0.65 : 0 },
    modelTints: id==='suzuka' ? {gp_grandstand:{red:0x4b8ba6},gp_bleachers:{red:0x5884a6}} : {},
    materials: () => ({gpPaving: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), ...(street ? {...boatMaterials(),gpPatina:new THREE.MeshStandardMaterial({color:'#548c82'}),
      gpStone:new THREE.MeshStandardMaterial({color:'#e5c79d'})} : {}),
      gpGlass:new THREE.MeshStandardMaterial({color:'#607b87',roughness:0.36,metalness:0.25}), gpDeck:new THREE.MeshStandardMaterial({color:'#737b83',side:THREE.DoubleSide}), gpWire:new THREE.LineBasicMaterial({color:'#717b82',transparent:true,opacity:0.48,depthWrite:false}),gpRed:new THREE.MeshStandardMaterial({color:'#b9392b'})}),
    background(root, materials) { lots.length = 0;
      if (street) { const p=sceneryPoint(getRoadSample(890),-45); lots.push({x:p.x,z:p.z,r:24}); }
      ground = addVenueTerrain(root,street ? materials.gpPaving : materials.terrain,id); return street ? addHarbour(root) : {}; },
    chunk(chunk, materials) {
      const { railOffset:rail, shoulderHalfWidth:edge } = CIRCUIT.profile, lap = CIRCUIT.lapLength!;
      // The shoulders tie the road to the terrain. On the Suzuka flyover these become the deck and its fascia.
      for (const side of [-1,1]) {
        const boundary = rail + (street ? 0.35 : 1.3);
        const offsets = [edge-0.1,boundary,boundary+0.18].map(v=>side*v).sort((a,b)=>a-b);
        chunk.group.add(new THREE.Mesh(getTerrainStrip(chunk.start,chunk.end,offsets,(s,offset,_i,y)=>{
          const p = sceneryPoint(getRoadSample(s),offset), bridge = id==='suzuka' && s>4650 && s<4731;
          const outer = Math.abs(offset)>boundary+0.1, color = street || bridge ? white : Math.abs(getRoadSample(s).curvature)>0.003 ? gravel : lawn;
          return {y:outer ? bridge ? y-1.4 : Math.min(y-0.2,ground(p.x,p.z)-0.08) : y-0.12,color};
        },2),street ? materials.gpPaving : materials.terrain));
      }
      if (id === 'suzuka') {
        wheel(chunk,ground,materials);
        const start=Math.max(chunk.start,4648), end=Math.min(chunk.end,4732);
        if (start<end) {
          const soffit=new THREE.Mesh(getRibbon(start,end,-rail-1.25,rail+1.25,-1.32,1),materials.gpDeck);
          soffit.name='Suzuka bridge soffit'; chunk.group.add(soffit);
          const girders: THREE.Matrix4[]=[];
          for (let s=start+1; s<end; s+=2) for (const lateral of [-8,0,8]) {
            girders.push(getMatrix(s,lateral,-1.62,new THREE.Vector3(0.6,0.72,2.13)));
          }
          addInstances(chunk.group,cube,materials.gpDeck,girders);
        }
        for (const s of [4652,4729]) if (s >= chunk.start && s < chunk.end) {
          const p = getRoadSample(s).position, depth = Math.max(1,p.y-ground(p.x,p.z));
          addInstances(chunk.group,cube,materials.concrete,[getMatrix(s,0,-depth/2-0.4,new THREE.Vector3(rail*2+1,depth,2.2))]);
        }
      }
      paddock(chunk,ground,id,materials);
      if (street) casinoSquare(chunk,ground,materials); else hospitality(chunk,materials,ground,id);
      const grid: THREE.Matrix4[] = [];
      for (let slot=0;slot<20;slot++) {
        const s=lap-7-slot*7.5;
        if (s<chunk.start || s>=chunk.end) continue;
        const center=(slot%2 ? 1 : -1)*edge*0.47;
        grid.push(getMatrix(s,center,0.035,new THREE.Vector3(2.7,0.018,0.16)));
        for (const dx of [-1.29,1.29]) grid.push(getMatrix(s-0.6,center+dx,0.035,new THREE.Vector3(0.13,0.018,1.3)));
      }
      addInstances(chunk.group,cube,materials.white,grid);
      const posts: THREE.Matrix4[] = [], wires: number[] = [];
      for (let s=Math.ceil(chunk.start/5)*5;s<chunk.end;s+=5) {
        const turn = stands[id].some(at=>Math.abs(at-s)<95);
        if (!street && !turn && s>240 && s<lap-150) continue;
        if (street && s>1570 && s<1995) continue;
        for (const side of [-1,1]) {
          const lateral = side*(rail+0.32), p=sceneryPoint(getRoadSample(s),lateral), q=sceneryPoint(getRoadSample(Math.min(s+5,chunk.end)),lateral);
          posts.push(getMatrix(s,lateral,2.25,new THREE.Vector3(0.085,3.1,0.085)));
          for (const h of [1.45,2.12,2.8,3.65]) wires.push(p.x,p.y+h,p.z,q.x,q.y+h,q.z);
          wires.push(p.x,p.y+1.45,p.z,q.x,q.y+3.65,q.z,p.x,p.y+3.65,p.z,q.x,q.y+1.45,q.z);
        }
      }
      addInstances(chunk.detail,cube,materials.metal,posts);
      if (wires.length) {
        const geo = new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(wires,3));
        chunk.detail.add(new THREE.LineSegments(geo,materials.gpWire));
      }
      for (const at of stands[id]) for (let k = -2; k <= 2; k++) {
        const s = at + k*12;
        if (s < chunk.start || s >= chunk.end) continue;
        const side = getRoadSample(at).curvature>=0 ? 1 : -1;
        place(chunk,ground,'gp_bleachers',s,side*(rail+10),10.5,side*Math.PI/2);
      }
      for (let s = Math.ceil(chunk.start / 18)*18; s < chunk.end; s += 18) {
        if (s<240 || s>lap-150) continue;
        for (const side of [-1,1]) {
          for (let row=0; row < (street ? 5 : 3); row++) {
            const seed = s*1.73+side*2.7+row*76.31;
            const lateral = side*(rail+(street ? 10 : 19)+row*(street ? 38 : 24)+10*hash(seed));
            const p = sceneryPoint(getRoadSample(s),lateral);
            if (street && inHarbour(p.x,p.z)) {

              continue;
            }
            if (stands[id].some(at=>Math.abs(at-s)<58) && row===0) continue;
            if (street && row>=1) {
              const model=city[Math.floor(hash(seed+2)*city.length)];
              const size=(model.startsWith('miami_tower') ? 28 : 12)+hash(seed+3)*(row>1 ? 21 : 11);
              const r=size*(model.includes('tower') ? 0.37 : 0.64);
              if (lots.some(lot=>(lot.x-p.x)**2+(lot.z-p.z)**2<(lot.r+r+3)**2)) continue;
              if (inHarbour(p.x+r,p.z) || inHarbour(p.x-r,p.z) || inHarbour(p.x,p.z+r) || inHarbour(p.x,p.z-r)) continue;
              lots.push({x:p.x,z:p.z,r});
              const base=Math.min(ground(p.x-r*0.8,p.z),ground(p.x+r*0.8,p.z),ground(p.x,p.z-r*0.8),ground(p.x,p.z+r*0.8));
              // The townhouses have their facade on local +X. The hill terraces open toward the port.
              const angle=row===1 ? (side>0 ? Math.PI : 0)
                : Math.atan2(-290-p.x,90-p.z)-Math.PI/2-getRoadSample(s).heading;
              place(chunk,()=>base,model,s,lateral,size,angle);
              if (row>1) {
                const treeOffset=lateral-side*(r+4);
                place(chunk,ground,'coast_cypress',s+5,treeOffset,8+hash(seed+6)*4,0,true);
              }
            } else {
              place(chunk,ground,vegetation[Math.floor(hash(seed+2)*vegetation.length)],s,lateral,
                (street ? 6 : 8)+hash(seed+4)*7,6.28*hash(seed+9),true);
            }
          }
        }
      }
      if (street && chunk.start<=2300 && chunk.end>2300) moorBoats(chunk,materials);
      if (!street) addRunoff(chunk,materials,ground,id);
      for (const apex of braking[id]) for (const metres of (street ? [50] : [150,100,50])) {
        const s = apex-metres;
        if (s<chunk.start || s>=chunk.end) continue;
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.05),new THREE.MeshBasicMaterial({
          map:getSignTexture(String(metres),'m','#192431',256,'#f2efe7'),side:THREE.DoubleSide,
        }));
        const lateral=(getRoadSample(apex).curvature>=0 ? 1:-1)*(rail+0.85);
        const p=sceneryPoint(getRoadSample(s),lateral); sign.position.copy(p); sign.position.y+=1.25;
        sign.rotation.y=getRoadSample(s).heading+Math.PI; chunk.detail.add(sign);
        addInstances(chunk.detail,cube,materials.metal,[getMatrix(s,lateral,0.48,new THREE.Vector3(0.12,1.4,0.12))]);
      }
    },
  };
}
