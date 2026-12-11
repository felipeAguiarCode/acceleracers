import { content } from '../content/catalog';

export function createAmbientZones(context: AudioContext, bus: AudioNode) {
  let current = '',
    serial = 0,
    voice: AudioBufferSourceNode | undefined;
  const level = context.createGain();
  level.connect(bus);
  function stop() {
    current = '';
    serial++;
    if (voice) {
      voice.stop();
      voice.disconnect();
      voice = undefined;
    }
  }
  return {
    update(track: string, distance: number) {
      const zone = content.audio.zones?.find(
        (z) => z.track === track && distance >= z.start && distance < z.end,
      );
      if (!zone) {
        if (current) stop();
        return;
      }
      level.gain.setTargetAtTime(zone.volume, context.currentTime, 0.1);
      if (zone.file === current) return;
      stop();
      current = zone.file;
      const token = serial;
      void fetch(zone.file)
        .then((r) => {
          if (!r.ok) throw Error(r.statusText);
          return r.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data))
        .then((buffer) => {
          if (serial !== token) return;
          voice = context.createBufferSource();
          voice.buffer = buffer;
          voice.loop = true;
          voice.connect(level);
          voice.start();
        })
        .catch((error) => console.warn('Ambiente de áudio', error));
    },
    stop,
    dispose() {
      stop();
      level.disconnect();
    },
  };
}
