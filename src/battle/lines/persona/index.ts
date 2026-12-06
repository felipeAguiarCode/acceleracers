/**
 * The rivals whose every line lives in one sheet of their own (R261, R262): their voices were rewritten as a whole
 * (intro, crash, result, phone and passes), so each sheet replaces what the shared files held for that rival. The
 * twenty-two rivals of the second batch (R340) never had shared lines: their sheets are their whole voice.
 */
import type { RivalLines } from '../../lines';
import { LINES as agentNitro } from './agent-nitro';
import { LINES as agentWheel } from './agent-wheel';
import { LINES as racerV } from './racer-v';
import { LINES as mike777 } from './mike-777';
import { LINES as nashRash } from './nash-rash';
import { LINES as missBrah } from './miss-brah';
import { LINES as patySwan } from './paty-swan';
import { LINES as troubleDouble } from './trouble-double';
import { LINES as roseRivalz } from './rose-rivalz';
import { LINES as angelRevenge } from './angel-revenge';
import { LINES as nanaF } from './nana-f';
// R340: the second batch, written whole from the start.
import { LINES as monsterMochi } from './monster-mochi';
import { LINES as straightA } from './straight-a';
import { LINES as goldenHour } from './golden-hour';
import { LINES as kidScratch } from './kid-scratch';
import { LINES as banchoBlaze } from './bancho-blaze';
import { LINES as blueChip } from './blue-chip';
import { LINES as alohaTank } from './aloha-tank';
import { LINES as thunderLily } from './thunder-lily';
import { LINES as riffRaider } from './riff-raider';
import { LINES as hush } from './hush';
import { LINES as slowBurn } from './slow-burn';
import { LINES as gumshoe } from './gumshoe';
import { LINES as champagne } from './champagne';
import { LINES as requiem } from './requiem';
import { LINES as redline } from './redline';
import { LINES as hornet } from './hornet';
import { LINES as ladyKnuckles } from './lady-knuckles';
import { LINES as tinStar } from './tin-star';
import { LINES as blackLedger } from './black-ledger';
import { LINES as goldFang } from './gold-fang';
import { LINES as ivoryDon } from './ivory-don';

export const PERSONAS: Readonly<Record<string, RivalLines>> = {
  'agent-nitro': agentNitro,
  'agent-wheel': agentWheel,
  'racer-v': racerV,
  'mike-777': mike777,
  'nash-rash': nashRash,
  'miss-brah': missBrah,
  'paty-swan': patySwan,
  'trouble-double': troubleDouble,
  'rose-rivalz': roseRivalz,
  'angel-revenge': angelRevenge,
  'nana-f': nanaF,
  'monster-mochi': monsterMochi,
  'straight-a': straightA,
  'golden-hour': goldenHour,
  'kid-scratch': kidScratch,
  'bancho-blaze': banchoBlaze,
  'blue-chip': blueChip,
  'aloha-tank': alohaTank,
  'thunder-lily': thunderLily,
  'riff-raider': riffRaider,
  'hush': hush,
  'slow-burn': slowBurn,
  'gumshoe': gumshoe,
  'champagne': champagne,
  'requiem': requiem,
  'redline': redline,
  'hornet': hornet,
  'lady-knuckles': ladyKnuckles,
  'tin-star': tinStar,
  'black-ledger': blackLedger,
  'gold-fang': goldFang,
  'ivory-don': ivoryDon,
};
