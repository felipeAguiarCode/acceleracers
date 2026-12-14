"""Cut the shipped engine loops and menu revs from the credited recordings."""

from array import array
from functools import lru_cache
import json
import hashlib
import math
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlparse
import wave
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[3]
CACHE = ROOT / 'development/output/recorded-engine-sources'
OUTPUT = ROOT / 'dist/assets/audio/engine/recorded'
SPEED_DREAMS = 'https://svn.code.sf.net/p/speed-dreams/code/!svn/rvr/9651/trunk/data/data/sound/'
COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'
VETTURA = 'https://vettura.staticgrove.net/downloads/packs/mazda_rx7_fc-1.0.1.zip'
VETTURA_SHA256 = '337061f5f45f104547482644f271707321f470fb6bf25ad800f34cff643655f1'
SAMPLE_RATE = 32000


def freesound(author, sound, user):
    return (f'https://cdn.freesound.org/previews/{sound // 1000}/{sound}_{user}-hq.mp3',
            f'https://freesound.org/people/{author}/sounds/{sound}/', author, 'CC0-1.0')


def local(name, author, sound):
    return (f'source-assets/audio/engine-{name}.mp3',
            f'https://freesound.org/people/{author}/sounds/{sound}/', author, 'CC0-1.0')


def game(name, credit, license_id='CC0-1.0'):
    return (SPEED_DREAMS + name + '.wav', SPEED_DREAMS + 'SoundCredits.txt', credit, license_id)


def commons(path, title, author):
    return (COMMONS + path, 'https://commons.wikimedia.org/wiki/File:' + title, author, 'CC-BY-3.0')


def vettura(take):
    return (f'{VETTURA}#assets/mazda_rx7_fc/sounds/rx7/{take}.ogg', 'https://vettura.staticgrove.net/en/vehicles/mazda/rx7',
            "Wishlist Project, Arthur Slides, Luciano's Classics and spikederailed (recordings); Antaurora / Vettura (loop edits)", 'CC-BY-3.0')


# Sources selected for their native engine character and repeatable engine RPM passages.
SOURCES = {
    'compact': freesound('jackthemurray', 433584, 5618682),
    'beetle': freesound('be_a_hero_not_a_patriot', 331707, 5804919),
    'wrx': freesound('ulose2piranha', 273334, 4168822),
    'wrxtrack': freesound('pawelbas', 165076, 1507059),
    'classic-v8': freesound('timothyd4y', 472610, 288104),
    'v10rev': freesound('kevp888', 649889, 9034501),
    'v8track': freesound('Heigh-hoo', 128611, 21830),
    'ferrari-rev': local('ferrari-360-spider', 'PritzProductions', 241083),
    'ferrari-idle': local('ferrari-idle', 'jtvdb', 857147),
    'amg': local('amg-s63-v8-revs', 'marcelweiss', 505321),
    'lambo-idle': local('lambo-idle-rev', 'cheesepuff', 112075),
    'lambo-rev': local('lambo-rev', 'cheesepuff', 112076),
    'compact-pull': local('acceleration-1', 'biholao', 370278),
    'supra': local('import-dyno-turbo', 'editboy23', 496171),
    'bmw320': freesound('ninebilly', 173005, 773642),
    'm4': freesound('Andreabarata', 335345, 3157579),
    'v10_raw': game('v10_raw', 'kevp888 (recording); June Ravenmoon / Speed Dreams (loop edit)'),
    'v12_raw': game('v12_raw', 'cheesepuff (recording); June Ravenmoon / Speed Dreams (loop edit)'),
    'v12_smooth2': game('v12_smooth2', 'cheesepuff (recording); June Ravenmoon / Speed Dreams (loop edit)'),
    'v6_raw': game('v6_raw', 'Buildinup6 (recording); June Ravenmoon / Speed Dreams (loop edit)', 'CC-BY-3.0'),
    'v8-ears68': game('v8-ears68', 'Ears68 (recording); June Ravenmoon / Speed Dreams (loop edit)'),
    'v8_formula2': game('v8_formula2', 'Heigh-hoo (recording); June Ravenmoon / Speed Dreams (loop edit)'),
    'evo': commons('5/53/Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_%28YouTube_p2UANOqploM%29.opus',
                   'Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_(YouTube_p2UANOqploM).opus', 'prone'),
    'porsche': commons('2/22/Porsche_911_GT3_%28997%29_-_engine_and_exhaust_sound_%28YouTube_Eh89UkPfUfA%29.opus',
                       'Porsche_911_GT3_(997)_-_engine_and_exhaust_sound_(YouTube_Eh89UkPfUfA).opus', 'CARSMANIA'),
    'mazda': commons('3/35/Mazda_RX-7_-_engine_and_exhaust_sound_%28YouTube_4z0y1H2REvE%29.opus',
                     'Mazda_RX-7_-_engine_and_exhaust_sound_(YouTube_4z0y1H2REvE).opus', 'Taz Ringer'),
    'nissan-v6': (COMMONS + '0/0a/NISSAN_VQ35HR_engine.ogg', 'https://commons.wikimedia.org/wiki/File:NISSAN_VQ35HR_engine.ogg',
                  'TTTNIS', 'PD-self'),
}
ROTARY_RPM = (1000, 2000, 3000, 5000, 7000)
SOURCES.update({f'rotary-{load}-{rpm}': vettura(f'{load}_{rpm}') for rpm in ROTARY_RPM for load in ('on', 'off')})

# Each row lists a source, its cut in seconds and the approximate native RPM for the race loop.
# The preview row is a contiguous take, played at its recorded speed.
BANKS = {
    '458': ([('ferrari-idle', 7.8, 1.25, 1150), ('ferrari-rev', 4.96, 0.43, 3300),
             ('v8_formula2', 0.06, 0.86, 4800), ('v8track', 2.61, 0.36, 7100)], ('ferrari-rev', 4.45, 2.15)),
    'f40': ([('amg', 0.12, 0.4, 1050), ('amg', 1.98, 0.34, 2850),
             ('v8-ears68', 1.4, 0.95, 4000), ('v8track', 3.05, 0.4, 6500)], ('amg', 1.0, 2.6)),
    'v10': ([('v10rev', 3.45, 0.54, 1600), ('v10rev', 15.66, 0.48, 3450),
             ('v10_raw', 0.09, 1.03, 5600), ('v10rev', 18.36, 0.43, 7600)], ('v10rev', 15.15, 3.45)),
    'aventador': ([('lambo-idle', 10.1, 1.2, 1120), ('v12_raw', 0.07, 0.82, 3750),
                   ('v12_smooth2', 0.07, 0.82, 6020), ('lambo-rev', 2.55, 0.4, 8200)], ('lambo-rev', 1.13, 2.4)),
    'i4': ([('compact', 5.38, 1.1, 1150), ('compact-pull', 2.78, 0.42, 2900),
            ('compact-pull', 5.1, 0.52, 4900), ('compact-pull', 12.75, 0.38, 7100)], ('compact-pull', 0.59, 2.22)),
    'i4t': ([('evo', 4.06, 0.4, 1500), ('evo', 19.62, 0.43, 3800),
             ('evo', 25.67, 0.56, 6100)], ('evo', 18.77, 2.66)),
    'flat4-air': ([('beetle', 6.31, 0.86, 1050), ('beetle', 1.35, 0.56, 2320),
                   ('beetle', 30.25, 0.49, 3750)], ('beetle', 0.92, 2.05)),
    'flat4': ([('wrx', 2.3, 1.0, 1150), ('wrx', 10.12, 0.44, 3200),
               ('wrx', 22.7, 0.68, 4700), ('wrxtrack', 25.86, 0.55, 6850)], ('wrx', 14.84, 3.1)),
    'i6t': ([('supra', 28.01, 0.66, 1260), ('supra', 12.05, 1.25, 3160),
             ('supra', 20.05, 0.82, 4260), ('supra', 23.83, 0.54, 6660)], ('supra', 22.0, 3.55)),
    'i6': ([('bmw320', 3.24, 0.95, 820), ('bmw320', 8.85, 0.55, 2360),
            ('bmw320', 18.4, 0.54, 3330), ('supra', 22.13, 0.56, 5490)], ('bmw320', 16.12, 3.23)),
    'bmw-six': ([('m4', 26.9, 1.2, 1040), ('m4', 4.35, 0.48, 2710),
                 ('m4', 7.02, 0.62, 4550), ('supra', 24.5, 0.58, 6950)], ('m4', 6.98, 2.55)),
    'v6': ([('nissan-v6', 3.4, 0.72, 1200), ('nissan-v6', 1.32, 0.55, 3200),
            ('v6_raw', 0.09, 0.91, 4700), ('nissan-v6', 2.44, 0.41, 6450)], ('nissan-v6', 0.53, 2.75)),
    'v8us': ([('classic-v8', 8.18, 0.93, 1040), ('classic-v8', 12.19, 0.5, 2050),
              ('v8-ears68', 2.11, 1.22, 3400), ('v8track', 3.46, 0.4, 6050)], ('classic-v8', 28.77, 2.76)),
    'flat6': ([('porsche', 2.35, 0.95, 1370), ('porsche', 36.76, 0.45, 3520),
               ('porsche', 38.14, 0.45, 5240), ('porsche', 38.86, 0.44, 7220)], ('porsche', 36.72, 2.58)),
    'rotary': ([(f'rotary-on-{rpm}', 0.04, 0.48 if rpm == 7000 else 0.9, rpm) for rpm in ROTARY_RPM], ('mazda', 34.55, 3.75)),
}

CAR_BANKS = {
    'porsche-911': 'flat6', 'porsche-930': 'flat6',
    'ferrari-dino': 'v6', 'ferrari-dino-gts': 'v6', 'nissan-300zx': 'v6', 'mclaren-artura': 'v6',
    'bmw-m2': 'bmw-six', 'bmw-m4': 'bmw-six', 'bmw-m5': 'f40', 'taxi-bmw-m5': 'f40',
}


@lru_cache(maxsize=None)
def recording(key):
    resource = SOURCES[key][0]
    if not resource.startswith('https://'):
        path = ROOT / resource
    else:
        url = urlparse(resource)
        if url.fragment:
            path = CACHE / (key + Path(url.fragment).suffix)
            with ZipFile(vettura_archive()) as archive:
                path.write_bytes(archive.read(url.fragment))
        else:
            path = CACHE / (key + Path(url.path).suffix)
            download(resource, path)
    return path


def download(url, path):
    if not path.exists():
        temp = path.with_suffix('.download')
        subprocess.run(['curl', '--fail', '--location', '--silent', '--show-error', '--max-time', '45',
                        '--user-agent', 'RossoCoast/1.0 audio asset importer', '--output', str(temp), url], check=True)
        temp.replace(path)


@lru_cache(maxsize=1)
def vettura_archive():
    archive = CACHE / 'vettura-rx7.zip'
    download(VETTURA, archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != VETTURA_SHA256:
        raise ValueError('Unexpected checksum for the Vettura Mazda RX-7 archive')
    return archive


def prepare(identifier, key, start, length, loop):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', str(recording(key)),
                                   '-t', str(length), '-ac', '1', '-ar', str(SAMPLE_RATE), '-af', 'highpass=f=32',
                                   '-f', 'f32le', '-'])
    samples = array('f', raw)
    if len(samples) < min(length - 0.06, length * 0.9) * SAMPLE_RATE:
        raise ValueError(f'{key} is too short for {identifier}')
    if loop:
        # Bring the recording's head into its tail. The sample following the seam is the next frame of the take.
        overlap = min(round(0.045 * SAMPLE_RATE), len(samples) // 5)
        for i in range(overlap):
            mix = math.sin(i / (overlap - 1) * math.pi / 2) ** 2
            samples[len(samples) - overlap + i] = (1 - mix) * samples[len(samples) - overlap + i] + mix * samples[i]
        del samples[:overlap]
    else:
        attack, release = round(0.04 * SAMPLE_RATE), round(0.17 * SAMPLE_RATE)
        for i in range(len(samples)):
            samples[i] *= max(0, min(1, i / attack, (len(samples) - i - 1) / release))

    rms = math.sqrt(sum(sample * sample for sample in samples) / len(samples))
    peak = max(map(abs, samples))
    gain = min((0.15 if loop else 0.21) / rms, 0.91 / peak)
    pcm = array('h', (round(sample * gain * 32767) for sample in samples))
    if sys.byteorder != 'little':
        pcm.byteswap()
    name = identifier.removeprefix('rec-') + '.wav'
    with wave.open(str(OUTPUT / name), 'wb') as target:
        target.setparams((1, 2, SAMPLE_RATE, 0, 'NONE', 'not compressed'))
        target.writeframes(pcm.tobytes())
    _, attribution, author, license_id = SOURCES[key]
    return dict(id=identifier, file='engine/recorded/' + name, role='engine' if loop else 'rev', loop=loop,
                duration=round(len(samples) / SAMPLE_RATE, 5), gainDb=0, license=license_id, credit=author,
                source=attribution, recording=key, start=start)


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    index = dict(baseUrl='assets/audio/', files=[], profiles={}, cars=CAR_BANKS)
    for name, (cuts, cue) in BANKS.items():
        layers = []
        for number, (source, start, length, rpm) in enumerate(cuts, 1):
            identifier = f'rec-{name}-{number}'
            index['files'].append(prepare(identifier, source, start, length, True))
            layer = dict(id=identifier, rpm=rpm)
            if name == 'rotary':
                layer['coast'] = identifier + '-coast'
                index['files'].append(prepare(layer['coast'], f'rotary-off-{rpm}', 0.04, 0.65, True))
            layers.append(layer)
        rev = f'rec-{name}-rev'
        index['files'].append(prepare(rev, *cue, False))
        index['profiles'][name] = dict(layers=layers, rev=rev)
    (OUTPUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    write_credits(index['files'])
    print(f"{len(BANKS)} recording banks, {len(index['files'])} clips")


def write_credits(files):
    licenses = {'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
                'CC-BY-3.0': 'https://creativecommons.org/licenses/by/3.0/',
                'PD-self': 'https://commons.wikimedia.org/wiki/Template:PD-self'}
    by_source = {}
    for file in files:
        key = (file['credit'], file['source'], file['license'])
        by_source.setdefault(key, []).append(Path(file['file']).name)
    lines = ['Rosso Coast engine recordings', '', 'Changes: trimmed, resampled to mono PCM, level-matched and crossfaded for loops.']
    for (author, link, license_id), names in by_source.items():
        lines.extend(['', ', '.join(names), author, link, f'{license_id} — {licenses[license_id]}'])
    with ZipFile(vettura_archive()) as archive:
        credits = archive.read('CREDITS.txt').decode('utf-8-sig').replace('\r\n', '\n')
    lines.extend(['', 'Vettura pack audio attribution', '', credits.split('Engine sound\n', 1)[1].split('\nKey and everything else', 1)[0].strip()])
    (OUTPUT / 'CREDITS.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
