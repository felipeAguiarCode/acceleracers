# Environment assets

The coast (Costa Rossa) combines original procedural road, terrain, sea, signs, guardrails, dry-stone walls, kilometre stones and sailboats with five downloaded Kenney GLB assets and, since R281, the models listed under "Refined Costa Rossa and Tsukimi Touge" below.

## Downloaded meshes

| Local file under `dist/assets/environment/` | Creator / original pack | License | Use |
| --- | --- | --- | --- |
| `woodland_palm_1.glb`, `woodland_palm_2.glb`, `woodland_palm_4.glb` | Quaternius, [Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) | CC0 1.0 | Palms on the coast and in Miami |
| `woodland_pine_1.glb`, `woodland_pine_2.glb`, `woodland_pine_4.glb` | Quaternius, [Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) | CC0 1.0 | Coastal, island and mountain forests |
| `woodland_birch_1.glb`, `woodland_birch_3.glb` | Quaternius, [Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) | CC0 1.0 | Birch stands on mountain descents |
| `woodland_broadleaf_2.glb`, `woodland_broadleaf_4.glb` | Quaternius, [Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) | CC0 1.0 | Hillsides and wooded taxi routes |
| `rock_large.glb` | Kenney / Nature Kit | CC0 1.0 | Cliffs and large rocks |
| `rock_medium.glb` | Kenney / Nature Kit | CC0 1.0 | Roadside rock formations |
| `rock_small.glb` | Kenney / Nature Kit | CC0 1.0 | Coastal rocks |
| `building_house.glb` | Kenney / City Kit | CC0 1.0 | Coastal houses |
| `building_tower.glb` | Kenney / Tower Defense Kit | CC0 1.0 | Distant towers |

Original creator: https://kenney.nl

Original nature pack: https://kenney.nl/assets/nature-kit

Source mirror with explicit provenance and CC0 declaration: https://github.com/syuhei176/ai-game-assets

The five Kenney files were downloaded from the versioned mirror: `https://cdn.jsdelivr.net/gh/syuhei176/ai-game-assets@v1/models/environment/<filename>`.

License reference: https://creativecommons.org/publicdomain/zero/1.0/

Meshes are normalized by original bounds, scaled, rotated and GPU-instanced. The three rock meshes preserve the downloaded bytes. `building_house.glb` was repainted in R281 (see below). Both building meshes were repaired to eliminate missing external texture dependencies. No external asset requests are necessary at runtime; files ship with the game.

### Roadside trees

Costa Rossa, Miami, the mountain and island circuits and the wooded Taxi Rush routes use ten Quaternius trees from the [Ultimate Nature Pack](https://quaternius.com/packs/ultimatenature.html) (CC0). The three palm, three pine, two birch and two broadleaf meshes have separate silhouettes. Source filenames and the pinned download are recorded in [the asset license](../source-assets/environment/quaternius-woodland.license.txt). Run `node development/models/prepare-trees.mjs` to rebuild the local single-material meshes.

### Building texture repairs

- `building_house.glb` is Kenney's `building-type-a` from City Kit Suburban. Its intended `Textures/colormap.png` (11,784 bytes) was recovered from the Suburban pack in `https://github.com/iwsdk-adventures/city-builder`, at `public/gltf/kenney-city/suburban/Textures/colormap.png`, then embedded as an `image/png` buffer view inside the GLB. Geometry and original UV mapping are unchanged.
- `building_tower.glb` is Kenney's `tower-round-build-a` from Tower Defense Kit. The source mirror omitted its external palette; the identified original palette download could not be retrieved. The missing texture reference was removed and replaced with an original warm-stone vertex palette, retaining the original complete mesh and UV coordinates. Stone, darker base surfaces and dark openings receive distinct colors. This is a documented local color adaptation, not the original Kenney tower texture.
- Model identification and original pack/license references: `https://flockbay.com/assets/building-type-a/` and `https://flockbay.com/assets/tower-round-build-a/` (both identify Kenney and CC0).
- The final 14 runtime GLB files were scanned: zero external image or buffer URIs remain; all buffer-view ranges fit inside their bundled binary chunks.

## Mountain pass and Miami scenery

Two more circuits (`src/world/touge.ts`, `src/world/miami.ts`) add twenty-five downloaded meshes, listed with sources and licences in [credits.md](credits.md#cenários-da-serra-e-de-miami) and kept with their licence notes in `source-assets/environment/`: Kenney Nature Kit, City Kit Suburban and City Kit Commercial (CC0), Quaternius bush, curved palm, birch, autumn tree, long dock, boat, tall grass and wispy grass (CC0, Poly Pizza), and six CC BY 3.0 Poly Pizza models (telephone pole and cattail by Poly by Google, stone lantern by Flopsi, torii by Hattie Stroud, vending machine by Anastasiia Ku, lifeguard tower by Daniel Doran). The touge theme recolours the birch bark and leaves and the maple leaves at load time (`modelTints`), and the loader computes normals a model lacks and points any zero normal up (a zero normal shades to NaN, which the bloom spreads over the whole view). Unlit (`KHR_materials_unlit`) materials are converted to standard materials when loaded, so they take the cel shading and darken at night.

Generated by code: the touge massif (a chamfer distance field around the road), rock walls on the inside of bends, the lake, valley lights, roadside reflectors and hairpin signs; Miami's beach, causeway, bridge decks, the skyline (instanced towers with procedural windows in a fog-aware shader), neon rooflines and signs, guide gantries, piers, cruise ships and the lighthouse.

## Tunnels and reflectors

Generated by code, no downloaded meshes (`src/world/tunnels.ts`): two tunnels per circuit (vaulted tube swept along the road with tiled walls, a band in the circuit colour and a sooty vault; two rows of HDR sodium strips every 4 m; additive light pools on the road and walls; amber cat-eyes; a concrete headwall at each portal with the name plate; a rock hill over the bore on the coast and the pass whose silhouette closes the portal face). Theme props inside a tunnel or under its hill are dropped through clear zones (`world/common.ts`), and street lamps stop 12 m before each portal. The guardrail posts on the coast and in Miami carry cat-eye reflectors every 10 m (amber on the screen-left rail, white on the right) that glow at night; the pass keeps its own Japanese-style reflectors.

## Kasumi Expressway

The fictional route uses ten Kenney GLBs for its office towers, shopfronts and freight district. Six come from [City Kit (Commercial) 2.1](https://kenney.nl/assets/city-kit-commercial) and four from [City Kit (Industrial) 2.0](https://kenney.nl/assets/city-kit-industrial). Both packs are CC0 1.0. [Asset sources and licence](../source-assets/environment/kasumi-kenney.license.txt).

`python development/assets/prepare-kasumi.py` downloads the checked archives and embeds the original texture palettes in the ten runtime files under `dist/assets/environment/`. The viaduct, parapets, elevated crossings, tunnel approaches, distant façades and signs are built in [kasumiExpressway.ts](../src/world/kasumiExpressway.ts).

## Aonami Crossway

The Point-to-Point route follows five districts on three one-way lanes. Its real crossing puts the upper racing deck about 30 m above the lower one. The elevation drops to about −9 m beneath the floodway and climbs to about 43 m above sea level at Signal Ridge. Route chevrons are translucent projections along the outer parapet, with short fades at the ends of each run.

The cranes, cable stays, quays and signs are built in the project. The cargo ship, tugboat and buoy come from Kenney's CC0 [Watercraft Kit](https://kenney.nl/assets/watercraft-kit). `python -B development/assets/prepare-aonami.py` downloads the checked archive and embeds the original model palettes. [Source files and licence](../source-assets/environment/aonami-watercraft.license.txt).

The Point-to-Point surface audit uses 16 m intervals across the route and 3 m intervals around portals, bridge towers, the stacked crossing and changes of grade. The 12,243 probes found no obstruction or unsupported rail. Chase and roadside captures cover the port, the two tunnels, the lower and upper decks and the final climb.

## Coast course

The coast course is 17.5 km, with five 3.5 km stages (coast, mountain pass, golden coast, windy cliffs, the red cape); each stage picks its own tree mix and building density. All objects use the same distance-based centerline and lateral offset convention. The road follows its sampled elevation and curvature; scenery remains tied to that same curve. Coarse chunk visibility and instanced repeated objects bound scene cost.

## Refined Costa Rossa and Tsukimi Touge (R281)

The first two circuits were refined with models that had already been downloaded, converted by `gltf-tools/r281-opt.mjs` (downloads read as data, never run). Sources and licences are in [credits.md](credits.md#refinamento-da-costa-rossa-e-da-tsukimi-touge-r281), and the licence notes in `source-assets/environment/`. The layout, lanes, clocks, traffic and handling are unchanged. Nothing reacts to the cars there: falling petals, petals blown up from the road and cherry trees stay exclusive to the Hanafubuki pass.

| Local file under `dist/assets/environment/` | Source | License | Use |
| --- | --- | --- | --- |
| `coast_cypress.glb` | Andrea Zvinakis, "cypress tree" (Poly Pizza), recoloured | CC BY 3.0 | Italian cypress rows by the road, pairs at the villas, clumps on the hills |
| `coast_palm.glb` | Poly by Google, "Queen Palm Tree" (Poly Pizza), 512 px JPEG | CC BY 3.0 | Seafront and roadside queen palms (anchored by the trunk) |
| `coast_townhouse_a/b/c.glb` | Kay Lousberg, KayKit City Builder Bits `building_C`/`building_H` (b repainted ochre) | CC0 1.0 | Tall coloured townhouses in terraces up the hill villages and on both sides of the Capo Rosso town |
| `coast_villa_a.glb`, `coast_villa_b.glb` | Kenney, City Kit Suburban `building-type-l`/`-p`, repainted | CC0 1.0 | Mediterranean villas (terracotta roofs, ochre/salmon and cream walls) on the hills |
| `coast_agave.glb` | Kenney, Nature Kit `plant_bushDetailed`, blue-green | CC0 1.0 | Agave clusters on the sea-side sand |
| `coast_bougainvillea.glb` | Quaternius, "Bush", magenta | CC0 1.0 | Flowering shrubs along the inland verge |
| `road_barrier.glb` | J-Toastie, "Concrete Barrier" (Poly Pizza), lighter | CC BY 3.0 | The cliff-edge row of the two sea-view lay-bys |
| `touge_station.glb` | Andrew-John Hickman, "Japanese Train Station" (Poly Pizza), 375 meshes joined into 8 | CC BY 3.0 | The small railway halt by the lake, after the Kohan tunnel |
| `touge_fern.glb` | Kenney, Nature Kit `plant_bushDetailed`, forest green, double-sided | CC0 1.0 | Fern undergrowth on the pass verges and the cut tops |

**Costa Rossa** (`src/world/coast.ts`):
- **Ground:** every prop stands on the surface the terrain strips draw (`coastGround`), sunk a little into it.
- **Trees:** queen palms on the seafront, cypress rows, oaks and cypress clumps on the hills.
- **Verges:** a dry-stone wall with a cap stone and gaps on the inland verge, shrubs and bougainvillea, agaves on the sand.
- **Buildings:** villas every ~105 m with cypress pairs. Hill villages (`BORGHI`) have terraces of townhouses facing the road, and the Capo Rosso town has a harbour row across the road.
- **Lay-bys:** two belvederes (`BELVEDERES`), each with a level lay-by behind the rail and a row of concrete barriers.
- **Sea:** fishing boats (`touge_boat`) moored in three bays (`ANCHORAGES`), placed 120–140 m out. The shoreline itself, about 80 m out and 20 m down a convex slope, is never in sight from the road. The cliffs have small rocks, kept clear of the road view.
- **Milestones:** white kilometre stones with a red cap.

**Tsukimi Touge** (`src/world/touge.ts`):
- **Trees:** tall cedars (`sakura_cedar`, a static model) stand among the pines at the summit and in Hairpin Alley.
- **Undergrowth:** ferns grow on the verges and the cut tops of the lower stages. The summit keeps its pampas grass and the lakeside village its gardens.
- **Station:** the railway halt sits on its own flat terrace (`STATION`, a `FLATS` entry) with a lamp over the forecourt. Trees and houses keep off it.

**Lit windows** (`modelGlow`, `src/world.ts`):
- **Mask:** when loading, a building's material gets a lit copy whose emissive map covers only its window cells (`KENNEY_HOUSE_WINDOWS` and the KayKit window cells). Each building takes one lit variant or stays dark, picked by a stable hash of its position.
- **Brightness:** the glow follows the night (`setAtmosphere`).
- **Station:** the whole name-board material (`mat10`) glows green.
- **Files:** they are not changed.

## Night skies (R283)

Every circuit has its own night sky, and it changes from stage to stage (`src/render/skies.ts`; shader in `src/render/skyDome.ts`). Two textures were downloaded from Solar System Scope (INOVE, based on NASA data, CC BY 4.0) into a new folder of their own and read as data, never run. They were adapted by a conversion script (sharp, in the scratch tools; not shipped). Credits: [credits.md](credits.md#céus-noturnos-r283); licence note: `source-assets/sky/solarsystemscope-textures.license.txt`.

| Local file under `dist/assets/sky/` | Source | License | Use |
| --- | --- | --- | --- |
| `moon.jpg` | `2k_moon.jpg`: the middle (near side) resampled on an orthographic disc, 512 x 512 grey, black outside | CC BY 4.0 | The moon disc: maria and craters, limb darkening, tinted per circuit (silver, golden, hazy pink, warm) |
| `milkyway.jpg` | `8k_stars_milky_way.jpg`: greyscale, area-averaged to 2048 x 1024, point stars removed by a 5 x 5 median in floats, blurred, levels stretched with a little dither | CC BY 4.0 | The Milky Way glow, looked up in galactic coordinates; each circuit places and tilts the band and sets its strength |

Drawn by the shader: the three-stop gradient, the horizon glow (moon side), light pollution, two star fields (thicker along the Milky Way, held to about a pixel so they do not shimmer), grain over the Milky Way, the moon halo and spring-haze corona, a cloud layer from a tileable equalised noise made at load (`cloudNoise`), moonlit edges, city light under the clouds, horizon haze and far heat lightning (Miami, a pure function of the clock). The old canvas cloud sprites were removed.

## Cherry-blossom downhill (Hanafubuki Touge, R268/R269)

The sixth theme (`src/world/sakura.ts`) adds six downloaded meshes, listed with sources and licences in [credits.md](credits.md#cenário-da-descida-das-cerejeiras-hanafubuki-touge-r268r269) and kept with their licence notes in `source-assets/environment/` (`polypizza-cc0.license.txt`, `polypizza-ccby.license.txt`):

| Local file under `dist/assets/environment/` | Source | License | Use |
| --- | --- | --- | --- |
| `sakura_tree_a.glb` … `sakura_tree_d.glb` | Quaternius, "Twisted Tree" (four variants, Poly Pizza) | CC0 1.0 | Cherry trees in bloom along the road |
| `sakura_lantern.glb` | Sophie Kim, "red lantern" (Poly Pizza) | CC BY 3.0 | Red paper lantern lines strung beside the road |
| `sakura_pagoda.glb` | Poly by Google, "Pagoda" (Poly Pizza) | CC BY 3.0 | The temple pagoda on its terrace in the valley |
| `sakura_tree_e.glb`, `sakura_tree_f.glb` | Quaternius, "Tree" (a round and a tall one, Poly Pizza) | CC0 1.0 | Two more cherry shapes in the rows (R273) |
| `sakura_weeping.glb` | Quaternius, "Willow" (Poly Pizza) | CC0 1.0 | Weeping cherries by the shrines, the terraces, the pagoda and along the ridge and the valley (R273) |
| `sakura_maple_a.glb`, `sakura_maple_b.glb` | Quaternius, "Maple Trees" (two of the five, Poly Pizza) | CC0 1.0 | Red Japanese maples among the cherries and the pines (R273) |
| `sakura_cedar.glb` | Quaternius, "Pine" (Poly Pizza) | CC0 1.0 | Tall mountain cedars down the switchbacks and far up the slope (R273) |

They were converted for the game with a glTF Transform script (downloads read as data, never run):

- **Trees:**
  - the red leaf cards became pink cherry blossom, a 512 px texture coloured from the card's own alpha (deep pink at the rim of each cluster, pale in the middle, a few white flowers);
  - the leaves use alpha mask instead of blend, both faces and a faint emissive, so the canopy reads at night;
  - the bark lost its normal map, took a darker cherry-bark tint and a 256 px JPEG, and was simplified from about 7,000 to 2,400 triangles;
  - each tree has about 4,500 to 5,000 triangles and weighs about 300 KB.
- **Variety (R273):**
  - the two "Tree" models go through the same blossom pipeline as the twisted trees (about 2,700 to 3,300 triangles, about 200 KB);
  - the "Willow" keeps its trunk and boughs (dark cherry bark); its crown shrinks into a deep pink core, and 64 strands of blossom hang from the top of it nearly to the ground, with 30 round flower clusters over the top. The strands and clusters are crossed alpha cards (about 1,300 triangles), and their 256×512 flower texture (five-petal flowers along a twig, two round clusters) is drawn by the build script;
  - the maple leaves turned deep crimson (alpha mask, both faces, a faint emissive) and the "Pine" needles a dark blue-green; both lost their normal maps and use smaller textures.
- **Lantern:** the paper is emissive, so it glows at night.
- **Pagoda:** the 2048 px texture became a 512 px JPEG (1.7 MB → 190 KB).

The twisted trees lean, so their canopy hangs to one side. The theme anchors them by the trunk (`modelAnchors: 'trunk'`): the loader places the middle of the lowest vertices, not the middle of the bounds, on the placement point. The theme also tints the kit's teal pines and rocks to a deep green and a dark grey (`modelTints`).

The rest is generated by the game:
- the mountain, with pink cherry groves on the slopes;
- the jagged rock cuts, the far pines and blossom crowns, and the lake;
- the glows of the lanterns and of the lit canopies;
- the fallen-petal strips along the road edges, and the petals in the air (`src/render/petals.ts`; the cloud thins where few cherries stand);
- the petals falling from every blossom crown near the camera (R273, `src/render/petalShed.ts`): the loader records each cherry's crown (`canopies` in the theme, `Chunk.canopies`), and each crown lets go of a few petals a second, more in the gusts. They flutter down on the breeze and lie a moment where they land (on the road or at the foot of the tree);
- the fallen petals lying on the road (R274, `src/render/petalCarpet.ts`): thick through the night cherry, in drifts of 60–150 m along the ridge and the valley, thin ones down the switchbacks, none in the tunnels (`sakuraPetalCarpet`). The player's car and the rival blow them up as they pass: higher, wider and further the faster they go, more in a drift. The petals ride the wake and the breeze for a moment, then flutter down and lie again.
