import { $, button } from './forms.js';

export function createCameraWorkspace(snapshot, report, redraw, setScenario, record, saveMount) {
  const frame = $('#cameraMonitor'),
    message = $('#viewMessage'),
    transport = $('#cameraTransport');
  const scrub = $('#cameraTime'),
    clock = $('#cameraClock'),
    play = $('#playClip');
  let context,
    scene,
    version = 0,
    meter,
    active = false,
    key = '',
    lastState = '',
    ready = false,
    suspended = false,
    paused = false;
  const sceneKey = (c) => JSON.stringify([c.track, c.car, c.assetsKey]);
  function updateMessage() {
    if (!ready || suspended) return;
    const s = scene.read();
    message.textContent =
      s.control === 'free'
        ? 'WASD move · Q/E desce e sobe · F mira no carro · arraste para mirar · roda ajusta FOV · Shift acelera · Esc volta'
        : s.control === 'clip' || s.control === 'key'
          ? 'Animação · ' + context.eventLabel
          : (s.scenario === 'drift' ? 'Drift' : 'Corrida') +
            ' · ' +
            s.speed +
            ' km/h' +
            (s.paused ? ' · cena pausada' : '');
  }
  function tick() {
    if (!ready || suspended) return;
    const s = scene.read(),
      end = context.frames.at(-1)?.time ?? 0;
    if (document.activeElement !== scrub || s.playing) scrub.value = s.time;
    clock.textContent = s.time.toFixed(2) + ' / ' + end.toFixed(2) + ' s';
    play.textContent = s.playing ? 'Pausar animação' : 'Reproduzir';
    const status = [s.control, s.playing, !!s.frame, !!s.mount, s.paused].join('/');
    if (status !== lastState) {
      lastState = status;
      actions();
      updateMessage();
    }
  }
  function stop() {
    ++version;
    key = '';
    active = ready = paused = suspended = false;
    scene?.dispose();
    scene = undefined;
    clearInterval(meter);
    frame.removeAttribute('src');
    frame.hidden = true;
    transport.hidden = true;
  }
  async function load(next) {
    const token = ++version;
    ready = false;
    scene?.dispose();
    scene = undefined;
    frame.removeAttribute('src');
    message.textContent = 'Carregando pista e carro…';
    try {
      const url = new URL(await snapshot(), location.origin);
      if (token !== version) return;
      url.pathname = url.pathname.replace(/index\.html$/, 'camera.html');
      url.search = '';
      url.searchParams.set('car', next.car);
      url.searchParams.set('track', next.track);
      frame.src = url.href;
    } catch (e) {
      if (token === version) {
        message.textContent = e.message;
        report(e);
        key = '';
        actions();
      }
    }
  }
  frame.addEventListener('camera-loading', (e) => {
    if (active && !suspended && !ready && frame.contentWindow.location.href === frame.src)
      message.textContent = 'Carregando pista e carro · ' + e.detail + '%';
  });
  frame.addEventListener('camera-error', (e) => {
    if (active && frame.contentWindow.location.href === frame.src) {
      if (!suspended) message.textContent = e.detail;
      report(Error(e.detail));
      key = '';
      actions();
    }
  });
  frame.addEventListener('camera-ready', () => {
    if (!active || frame.contentWindow.location.href !== frame.src) return;
    scene = frame.contentWindow.cameraStage;
    scene.configure(context);
    scene.suspend(suspended);
    scene.pauseScene(paused);
    ready = true;
    lastState = '';
    tick();
    updateMessage();
  });
  frame.addEventListener('camera-follow', () => {
    tick();
    updateMessage();
  });
  play.onclick = () => {
    if (!ready) return;
    if (scene.read().playing) scene.pauseClip();
    else scene.play();
    tick();
  };
  scrub.oninput = () => {
    if (ready) {
      scene.scrub(Number(scrub.value));
      tick();
    }
  };
  function action(bar, label, fn, { selected = false, disabled = false, title } = {}) {
    const b = button(label, fn, selected ? 'active' : '');
    b.disabled = disabled;
    if (title) b.title = title;
    if (selected) b.setAttribute('aria-pressed', 'true');
    bar.append(b);
    return b;
  }
  function actions() {
    if (!active || suspended) return;
    const bar = $('#viewTools'),
      s = scene?.read();
    bar.replaceChildren();
    for (const [id, label] of [
      ['race', 'Corrida'],
      ['drift', 'Drift'],
    ])
      action(
        bar,
        label,
        () => {
          scene?.follow();
          setScenario(id);
        },
        { selected: context.scenario === id && (s?.control ?? 'follow') === 'follow' },
      );
    action(
      bar,
      'Câmera-man',
      () => {
        if (s?.control === 'free') scene.follow();
        else scene.free();
        tick();
        updateMessage();
      },
      { selected: s?.control === 'free', disabled: !s?.frame, title: 'Voar em volta do carro' },
    );
    action(bar, 'Ir para animação', () => {
      const target = $('#cameraTimeline');
      if (document.body.classList.contains('focused')) $('#focusMonitor').click();
      if (matchMedia('(max-width:870px)').matches)
        document.querySelector('[data-panel-button=inspector]').click();
      target.open = true;
      target.scrollIntoView({ block: 'nearest' });
      target.focus({ preventScroll: true });
      if (ready && context.frames.length) {
        scene.play(true);
        tick();
      }
    });
    action(
      bar,
      paused ? 'Retomar cena' : 'Pausar cena',
      () => {
        paused = !paused;
        scene.pauseScene(paused);
        tick();
        updateMessage();
      },
      { disabled: !ready },
    );
    if (s?.control === 'free') {
      action(bar, 'Mirar no carro', () => scene.aimAtCar());
      action(
        bar,
        'Usar no preset',
        () => {
          const mount = scene.read().mount;
          if (!mount) return;
          scene.follow();
          saveMount(structuredClone(mount));
        },
        { disabled: !s.mount },
      );
    }
    action(
      bar,
      'Gravar quadro',
      () => {
        if (s?.frame) {
          record(structuredClone(scene.read().frame));
          if (s.control === 'free') scene.focus();
        }
      },
      { disabled: !s?.frame },
    );
    if (!ready && !key) action(bar, 'Tentar novamente', redraw);
    if ($('#captureCameraKey')) $('#captureCameraKey').disabled = !s?.frame;
    play.disabled = !ready || !context.frames.length;
    scrub.disabled = play.disabled;
    scrub.max = context.frames.at(-1)?.time ?? 0;
  }
  return {
    stop,
    freeMount() {
      return scene?.read().mount;
    },
    suspend(value) {
      suspended = value;
      scene?.suspend(value);
      frame.hidden = transport.hidden = value;
    },
    sync(next) {
      if (!active) {
        active = true;
        frame.hidden = false;
        transport.hidden = false;
        meter = setInterval(tick, 120);
      }
      context = next;
      const nextKey = sceneKey(next);
      if (key !== nextKey) {
        key = nextKey;
        void load(next);
      } else if (ready) {
        scene.configure(next);
        updateMessage();
      }
      actions();
    },
    frame() {
      return scene?.read().frame;
    },
    showKey(index) {
      if (ready) {
        scene.showKey(index);
        tick();
        updateMessage();
      }
    },
  };
}
