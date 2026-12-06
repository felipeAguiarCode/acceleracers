// Car sources for optimize-cars.mjs: one entry per car (the id is the game's car id, and the GLB names).
//   src: the model inside <downloadsDir>; yaw: degrees about Y so the car faces +Z; paint: regex of the body paint
//   material (renamed rc_paint so the game can repaint it); tyre: material regex for the wheel-zone search; texSize: the
//   player model's texture size. Optional: dropEmissive, dropMats, blank (materials to drop or blank), wheelParents (the
//   source's own wheel groups), sloppyWheels / sloppyError / sloppyMats / lodTarget / lodDrop (LOD budget tweaks).
// Every model must be realistic (no low-poly toy cars) and CC0 / CC BY 3.0 / CC BY 4.0, credited in docs/credits.md,
// LICENSES.md, dist/assets/CREDITS.txt and the in-game credits.
export const CARS = [
  { id: 'nissan-skyline-r34', src: 'dl-r34-lexyc16/scene.gltf', yaw: 0, paint: /^Material\.001$/, texSize: 512 },
  { id: 'nissan-silvia-s13', src: 'dl-s13-lstance/s13_lod.glb', yaw: 0, paint: /^solid$/, tyre: /^Tyre$/, texSize: 512 },
  { id: 'miami-cab', src: 'mod-taxi-crownvic/scene.gltf', yaw: 0, paint: /^$/, texSize: 1024 },
  { id: 'ferrari-testarossa', src: 'dl-ferrari-testarossa/scene.gltf', yaw: 180, paint: /^material$/, texSize: 512 },
  { id: 'ferrari-288gto', src: 'dl-ferrari-288gto/scene.gltf', yaw: 180, paint: /^Gto84headlightframer0031Mtl$/, texSize: 512, dropEmissive: /^(?!Gto84(headlightframer0021|headlightframer1|nosecone0081|taillightr0041)Mtl$)/ },
  { id: 'lamborghini-countach', src: 'dl-lambo-countach/scene.gltf', yaw: 0, paint: /^BodyMetal$/, tyre: /^Tires$/, texSize: 512 },
  { id: 'police-fairheaven', src: 'dl-police-fairheaven/scene.gltf', yaw: 90, paint: /^$/, texSize: 1024 },
  { id: 'police-negotiator', src: 'dl-police-negotiator/scene.gltf', yaw: -90, paint: /^$/, texSize: 1024 },
  { id: 'police-phoenix', src: 'dl-police-phoenix/scene.gltf', yaw: 0, paint: /^$/, texSize: 1024 },
  { id: 'police-crownvic', src: 'dl-police-crownvic/scene.gltf', yaw: 0, paint: /^$/, texSize: 1024 },
  { id: 'police-thunderbolt', src: 'dl-police-thunderbolt/thunderbolt.glb', yaw: -90, paint: /^$/, texSize: 1024 },
  { id: 'police-urban10', src: 'dl-police-urban10/urban10.glb', yaw: -90, paint: /^$/, texSize: 1024 },
  { id: 'police-saba', src: 'dl-police-saba/interceptor.glb', yaw: 0, paint: /^$/, texSize: 512 },
  { id: 'ferrari-512tr', src: 'dl-ferrari-512tr/scene.gltf', yaw: 0, paint: /^fFerrari_512TR_1991Paint_Material1$/, texSize: 512 },
  { id: 'ferrari-dino', src: 'dl-ferrari-dino/scene.gltf', yaw: 0, paint: /^carpaint$/, tyre: /^wheel\.001$/, texSize: 512, sloppyWheels: 1500 },
  { id: 'lamborghini-diablo', src: 'dl-lambo-diablo/scene.gltf', yaw: 0, paint: /^$/, texSize: 1024 },
  { id: 'ferrari-dino-gts', src: 'dl-ferrari-dino-gts/model.glb', yaw: 0, paint: /^carpaint$/, tyre: /^wheel\.001$/, texSize: 512, sloppyWheels: 1500 },
  { id: 'ferrari-166mm', src: 'dl-ferrari-166mm/model.glb', yaw: 0, paint: /^car_paint$/, tyre: /^tires$/, texSize: 512, sloppyWheels: 450, lodTarget: 15000, lodDrop: /^(Torus_23|Cylinder\.0(02|06|09|10|11|12|13|14|15)_|Cube\.00[1-8]_|Cube_32|Circle\.003_|mat_4)/ },
  { id: 'toyota-ae86', src: 'dl-lex-ae86/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512, dropMats: /^tofu_shop/, blank: /^fpostersmallwall/, wheelParents: /^Circle\.00[1235]_/ },
  { id: 'mazda-rx7-fd', src: 'dl-lex-rx7fd/model.glb', yaw: 0, paint: /^Material\.007$/, texSize: 512 },
  { id: 'mazda-rx7-fc', src: 'dl-lex-rx7fc/model.glb', yaw: 0, paint: /^Material$/, texSize: 512, dropMats: /^Material\.010$/ },
  { id: 'nissan-skyline-r32', src: 'dl-lex-r32/model.glb', yaw: 0, paint: /^car_paint$/, tyre: /^rubber$/, texSize: 512 },
  { id: 'nissan-silvia-s14', src: 'dl-lex-s14/model.glb', yaw: 0, paint: /^Material\.003$/, texSize: 512 },
  { id: 'nissan-180sx', src: 'dl-lex-sx180/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512 },
  { id: 'nissan-sileighty', src: 'dl-lex-sileighty/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512 },
  { id: 'nissan-300zx', src: 'dl-lex-z32/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512, sloppyWheels: 1200 },
  { id: 'nissan-fairlady-240z', src: 'dl-lex-s30/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512, sloppyWheels: 1200 },
  { id: 'honda-nsx', src: 'dl-lex-nsx/model.glb', yaw: 0, paint: /^Material\.003$/, texSize: 512 },
  { id: 'porsche-930', src: 'dl-lex-p930/model.glb', yaw: 0, paint: /^Material\.001$/, texSize: 512 },
  { id: 'lamborghini-countach-qv', src: 'dl-lambo-countach-qv/scene.gltf', yaw: 0, paint: /^CAR_Paint$/, tyre: /^Ctire$/, texSize: 512 },
  // R246: Lexyc16's MX-5 NA and realwallon's street FD (tyre lettering removed by rx7-clean.mjs).
  { id: 'mazda-mx5-na', src: 'dl-lex-miata/model.glb', yaw: 0, paint: /^Material\.002$/, texSize: 512 },
  { id: 'mazda-rx7-street', src: 'mod-rw-rx7/model.glb', yaw: 0, paint: /^Car_body$/, texSize: 1024, sloppyWheels: 900, sloppyError: 0.1, sloppyMats: [[/^Chrome_Parts$/, 1400]], lodTarget: 10500 },
];
