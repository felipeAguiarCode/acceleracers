import {
  captureWheelControl, loadRacingWheel, sameWheelChannel, saveRacingWheel, wheelSnapshot,
  type RacingWheelProfile, type WheelAction, type WheelAxis, type WheelSnapshot,
} from '../racingWheel';

const STEPS: readonly { action: WheelAxis | WheelAction; label: string; instruction: string; optional?: boolean }[] = [
  { action: 'steering', label: 'Steering', instruction: 'Turn the wheel fully right and hold it there.' },
  { action: 'throttle', label: 'Accelerator', instruction: 'Press the accelerator all the way down and hold it.' },
  { action: 'brake', label: 'Brake', instruction: 'Press the brake all the way down and hold it.' },
  { action: 'shiftUp', label: 'Upshift', instruction: 'Hold the paddle or button for the next gear.', optional: true },
  { action: 'shiftDown', label: 'Downshift', instruction: 'Hold the paddle or button for the previous gear.', optional: true },
  { action: 'pause', label: 'Pause', instruction: 'Hold the pause button.', optional: true },
  { action: 'confirm', label: 'Menu confirm', instruction: 'Hold a button to confirm menu choices.', optional: true },
  { action: 'back', label: 'Menu back', instruction: 'Hold a button to go back.', optional: true },
  { action: 'up', label: 'Menu up', instruction: 'Hold a D-pad direction or button to go up.', optional: true },
  { action: 'down', label: 'Menu down', instruction: 'Hold a D-pad direction or button to go down.', optional: true },
  { action: 'left', label: 'Menu left', instruction: 'Hold a D-pad direction or button to go left.', optional: true },
  { action: 'right', label: 'Menu right', instruction: 'Hold a D-pad direction or button to go right.', optional: true },
];

export function showWheelSetup(dialog: HTMLDialogElement, apply: (profile: RacingWheelProfile | null) => void): void {
  if (dialog.open) return;
  const content = dialog.querySelector<HTMLElement>('#dialog-content')!;
  const axes: Partial<RacingWheelProfile['axes']> = {};
  const buttons: RacingWheelProfile['buttons'] = {};
  let step = 0;
  let baseline: WheelSnapshot[] | undefined;
  let note = '';
  const ready = () => !!(axes.steering && axes.throttle && axes.brake);

  function render(): void {
    const entry = STEPS[step];
    content.innerHTML = `<div class="wheel-setup"><h2>RACING WHEEL</h2>
      <p>Connect the wheel and pedals in PC mode. Press a button on each device so the browser can see it.</p>
      ${entry ? `<h3>${entry.label}</h3><p>${baseline ? entry.instruction : 'Center the wheel and release all pedals and buttons.'}</p>`
        : '<h3>Calibration ready</h3><p>Save the calibration to use your wheel and pedals in races.</p>'}
      <p role="status" data-wheel-note></p>
      <div class="wheel-setup-buttons">
        ${entry ? `<button type="button" data-wheel="capture">${baseline ? 'Record position' : 'Set rest position'}</button>` : ''}
        ${entry?.optional ? '<button type="button" data-wheel="skip">Skip button</button>' : ''}
        ${ready() ? '<button type="button" data-wheel="save">Save calibration</button>' : ''}
        ${step === 0 && loadRacingWheel() ? '<button type="button" data-wheel="clear">Remove calibration</button>' : ''}
      </div>
      <p class="note">Keyboard controls stay available. Gear paddles work in manual transmission.</p>
    </div>`;
    const status = content.querySelector<HTMLElement>('[data-wheel-note]')!;
    status.textContent = note;
    for (const button of content.querySelectorAll<HTMLButtonElement>('[data-wheel]')) button.onclick = () => {
      const action = button.dataset.wheel;
      note = '';
      if (action === 'clear' || action === 'save') {
        const profile = action === 'save' && ready()
          ? { axes: axes as RacingWheelProfile['axes'], buttons } : null;
        saveRacingWheel(profile);
        apply(profile);
        dialog.close();
        return;
      }
      if (action === 'skip') { baseline = undefined; step++; render(); return; }
      if (!baseline) {
        const devices = wheelSnapshot();
        if (devices.length) baseline = devices;
        else note = 'No device detected. Connect it and press a button before trying again.';
        render();
        return;
      }
      const captured = captureWheelControl(baseline, wheelSnapshot(), entry.action);
      if (!captured) {
        note = 'No movement detected. Keep the input held while recording.';
      } else if (entry.action === 'steering' || entry.action === 'throttle' || entry.action === 'brake') {
        const current = entry.action;
        const conflict = Object.entries(axes).some(([action, previous]) => sameWheelChannel(previous, captured) &&
          (action === 'steering' || current === 'steering' || Math.sign(previous.end - previous.rest) === Math.sign(captured.end - captured.rest)));
        if (conflict) note = 'That input is already assigned. Use a separate pedal or the opposite half of a combined pedal axis.';
        else axes[current] = captured;
      } else {
        const duplicate = Object.values(buttons).some(previous => previous.device === captured.device && previous.index === captured.index);
        if (duplicate) note = 'That button is already assigned. Pick another button or skip this step.';
        else buttons[entry.action] = captured;
      }
      if (!note) { step++; baseline = undefined; }
      render();
    };
  }

  dialog.dataset.wheelSetup = 'true';
  dialog.addEventListener('close', () => { delete dialog.dataset.wheelSetup; }, { once: true });
  render();
  dialog.showModal();
}
