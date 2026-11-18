const paths = {
  Play: 'M7 4l14 8-14 8z',
  Pause: 'M7 4v16M17 4v16',
  Mute: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  Unmute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6l-6 6',
  'Enter fullscreen': 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  'Exit fullscreen': 'M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3'
};
function button(label: keyof typeof paths) {
  const node = document.createElement('button');
  node.type = 'button';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.append(path);
  node.append(svg);
  const setLabel = (text: keyof typeof paths) => {
    if (node.title === text) return;
    node.title = text;
    node.setAttribute('aria-label', text);
    path.setAttribute('d', paths[text]);
  };
  setLabel(label);
  return { node, setLabel };
}

function timestamp(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export interface Playback {
  time(): number;
  duration(): number;
  paused(): boolean;
  play(): void;
  pause(): void;
  seek(time: number): void;
  toggleMute(): void;
  muted(): boolean;
  drawPreview(context: CanvasRenderingContext2D, width: number, height: number): void;
}

export function createControls(frame: HTMLElement, playback: Playback, signal: AbortSignal) {
  const bar = document.createElement('div');
  bar.className = 'controls';
  bar.dataset.agentcanvasInteractive = '';
  const play = button('Play');
  const mute = button('Unmute');
  const full = button('Enter fullscreen');
  const track = document.createElement('div');
  track.className = 'track';
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.step = 'any';
  range.setAttribute('aria-label', 'Video timeline');
  const preview = document.createElement('div');
  preview.className = 'preview';
  preview.hidden = true;
  const thumbnail = document.createElement('canvas');
  thumbnail.width = 160;
  thumbnail.height = 90;
  const time = document.createElement('span');
  preview.append(thumbnail, time);
  track.append(range, preview);
  bar.append(play.node, track, full.node, mute.node);
  frame.append(bar);

  let scrubbing = false;
  let resume = false;
  const refresh = () => {
    const duration = playback.duration();
    const seconds = playback.time();
    range.disabled = !(duration > 0 && Number.isFinite(duration));
    if (!range.disabled) {
      range.max = String(duration);
      if (!scrubbing) range.value = String(seconds);
      range.setAttribute('aria-valuetext', `${timestamp(range.valueAsNumber)} / ${timestamp(duration)}`);
    }
    play.setLabel(playback.paused() ? 'Play' : 'Pause');
    mute.setLabel(playback.muted() ? 'Unmute' : 'Mute');
  };
  const drawPreview = () => {
    if (!scrubbing) return;
    const context = thumbnail.getContext('2d');
    if (context) playback.drawPreview(context, thumbnail.width, thumbnail.height);
  };
  const showPreview = () => {
    const seconds = range.valueAsNumber;
    preview.style.left = `clamp(min(50%, 64px), ${(seconds / playback.duration()) * 100}%, max(50%, 100% - 64px))`;
    time.textContent = timestamp(seconds);
    preview.hidden = false;
    drawPreview();
  };
  range.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || range.disabled) return;
    resume = !playback.paused();
    scrubbing = true;
    playback.pause();
    range.setPointerCapture(event.pointerId);
    showPreview();
  };
  range.oninput = () => {
    playback.seek(range.valueAsNumber);
    if (scrubbing) showPreview();
    refresh();
  };
  const endScrub = () => {
    if (!scrubbing) return;
    scrubbing = false;
    preview.hidden = true;
    if (resume) playback.play();
    refresh();
  };
  range.onlostpointercapture = endScrub;
  range.onpointercancel = endScrub;
  range.onpointerup = endScrub;
  play.node.onclick = () => (playback.paused() ? playback.play() : playback.pause());
  mute.node.onclick = () => {
    playback.toggleMute();
    refresh();
  };
  const root = frame.getRootNode() as ShadowRoot;
  const fullChanged = () => full.setLabel(root.fullscreenElement === frame ? 'Exit fullscreen' : 'Enter fullscreen');
  document.addEventListener('fullscreenchange', fullChanged, { signal });
  full.node.onclick = async () => {
    try {
      if (root.fullscreenElement === frame) await document.exitFullscreen();
      else await frame.requestFullscreen();
    } catch {
      full.node.title = 'Fullscreen is unavailable in this view';
    }
  };
  full.node.hidden = !document.fullscreenEnabled;
  return {
    refresh,
    drawPreview,
    reset() {
      scrubbing = false;
      preview.hidden = true;
      refresh();
    },
    setTransport(visible: boolean) {
      play.node.hidden = !visible;
      track.hidden = !visible;
    }
  };
}
