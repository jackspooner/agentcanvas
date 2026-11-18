import type {
  AgentCanvasBrowserPlugin,
  BrowserElementRenderer,
  BrowserPluginHost,
  JsonObject,
  RendererContext
} from '@agentcanvas/plugin-sdk';

import { createControls } from './controls.js';
import { GifTimeline } from './gif.js';
import { playerStyle } from './style.js';

interface BrowserResource {
  url: string;
  mimeType: string;
}

function resource(runtime: Readonly<JsonObject> | null, key: string): BrowserResource | null {
  const value = runtime?.[key];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return typeof value.url === 'string' && typeof value.mimeType === 'string'
    ? { url: value.url, mimeType: value.mimeType }
    : null;
}

async function readResource(source: BrowserResource, signal: AbortSignal): Promise<Blob> {
  const url = new URL(source.url, window.location.href);
  if (url.origin !== window.location.origin) throw new Error('Resource URL must be same-origin');
  const response = await fetch(url, { signal, credentials: 'same-origin' });
  if (!response.ok) throw new Error('Resource request failed');
  const blob = await response.blob();
  if (blob.type.split(';')[0].toLowerCase() !== source.mimeType.toLowerCase())
    throw new Error('Unexpected resource MIME type');
  return blob;
}

export function createVideoRenderer(): BrowserElementRenderer {
  return {
    type: 'agentcanvas.video/video',
    schemaVersions: [1, 2],
    placement: 'node',
    mount(root, initial) {
      const style = document.createElement('style');
      style.textContent = playerStyle;
      const frame = document.createElement('div');
      frame.className = 'frame';
      const video = document.createElement('video');
      video.playsInline = true;
      const canvas = document.createElement('canvas');
      for (const media of [video, canvas]) {
        media.className = 'media';
        media.dataset.agentcanvasInteractive = '';
      }
      canvas.hidden = true;
      const caption = document.createElement('div');
      caption.className = 'caption';
      const status = document.createElement('div');
      status.className = 'status';
      status.setAttribute('role', 'status');
      frame.append(video, canvas, caption, status);
      root.replaceChildren(style, frame);

      let latest = initial;
      let gif: GifTimeline | null = null;
      let gifTime = 0;
      let stopFrames: (() => void) | null = null;
      let sourceKey: string | undefined;
      let controller: AbortController | null = null;
      let sourceUrl: string | null = null;
      let posterUrl: string | null = null;
      let configuredMute: boolean | undefined;
      const lifetime = new AbortController();

      const pause = () => {
        stopFrames?.();
        stopFrames = null;
        video.pause();
        controls.refresh();
      };
      const play = () => {
        if (!gif) {
          if (video.hasAttribute('src')) void video.play().catch(() => controls.refresh());
          return;
        }
        if (stopFrames) return;
        if (gifTime >= gif.duration) gifTime = 0;
        stopFrames = latest.frames.subscribe(({ deltaMs }) => {
          if (!gif) return;
          gifTime += deltaMs / 1000;
          if (gifTime >= gif.duration) {
            if (video.loop) gifTime %= gif.duration;
            else {
              gifTime = gif.duration;
              pause();
            }
          }
          gif.draw(gifTime);
          controls.refresh();
        });
        controls.refresh();
      };
      const controls = createControls(
        frame,
        {
          time: () => (gif ? gifTime : video.currentTime),
          duration: () => gif?.duration ?? video.duration,
          paused: () => (gif ? !stopFrames : video.paused),
          play,
          pause,
          seek(seconds) {
            if (gif) {
              gifTime = seconds;
              gif.draw(seconds);
            } else if (Number.isFinite(video.duration)) video.currentTime = seconds;
          },
          muted: () => video.muted,
          toggleMute: () => {
            video.muted = !video.muted;
          },
          drawPreview(ctx, width, height) {
            if (!gif && video.readyState < 2) return;
            const w = gif ? canvas.width : video.videoWidth;
            const h = gif ? canvas.height : video.videoHeight;
            if (!w || !h) return;
            const scale = Math.min(width / w, height / h);
            ctx.clearRect(0, 0, width, height);
            ctx.drawImage(
              gif ? canvas : video,
              (width - w * scale) / 2,
              (height - h * scale) / 2,
              w * scale,
              h * scale
            );
          }
        },
        lifetime.signal
      );
      video.onseeked = () => {
        controls.drawPreview();
        controls.refresh();
      };
      for (const event of ['timeupdate', 'durationchange', 'play', 'pause', 'volumechange', 'loadeddata'])
        video.addEventListener(event, controls.refresh, { signal: lifetime.signal });

      const fail = (message: string, code: string) => {
        status.textContent = message;
        latest.reportDiagnostic({
          code,
          severity: 'error',
          message,
          retryable: true,
          pluginId: 'agentcanvas.video',
          elementId: latest.element.id
        });
      };
      video.onerror = () => {
        if (sourceUrl && video.error)
          fail('This video could not be decoded. Check the file and browser codec support.', 'video_decode_failed');
      };

      const release = () => {
        controller?.abort();
        pause();
        gif = null;
        gifTime = 0;
        canvas.width = canvas.height = 0;
        video.removeAttribute('src');
        video.removeAttribute('poster');
        video.load();
        if (sourceUrl) URL.revokeObjectURL(sourceUrl);
        if (posterUrl) URL.revokeObjectURL(posterUrl);
        sourceUrl = posterUrl = null;
        controls.reset();
      };
      const update = async (context: RendererContext): Promise<void> => {
        latest = context;
        const data = context.element.data;
        const settings = context.element.style ?? {};
        const theme = context.theme;
        frame.style.setProperty('--video-background', String(settings.background ?? theme.colors.surfaceMuted));
        frame.style.setProperty('--video-border', String(settings.borderColor ?? theme.colors.border));
        frame.style.setProperty('--video-border-width', `${settings.borderWidth ?? theme.shape.borderWidth}px`);
        frame.style.setProperty('--video-radius', `${settings.borderRadius ?? theme.shape.radius}px`);
        frame.style.setProperty('--video-font', theme.typography.bodyFont);
        caption.textContent = typeof data.caption === 'string' ? data.caption : '';
        caption.hidden = !caption.textContent;
        caption.style.color = typeof settings.color === 'string' ? settings.color : '';
        for (const media of [canvas, video])
          media.setAttribute('aria-label', String(data.alt ?? data.caption ?? 'Video'));
        const source = resource(context.runtime, 'source');
        const poster = resource(context.runtime, 'poster');
        const key = JSON.stringify([source, poster]);
        const changed = sourceKey !== key;
        if (changed) release();
        if (changed || configuredMute !== (data.muted !== false)) {
          configuredMute = data.muted !== false;
          video.muted = configuredMute;
        }
        video.autoplay = data.autoplay !== false;
        video.loop = data.loop === true;
        controls.setTransport(data.controls !== false);
        controls.refresh();
        if (!changed) return;
        sourceKey = key;
        status.textContent = '';
        canvas.hidden = source?.mimeType !== 'image/gif';
        video.hidden = !canvas.hidden;
        if (!source) {
          fail('Video unavailable. Check its file and configured root.', 'video_resource_missing');
          return;
        }
        controller = new AbortController();
        const { signal } = controller;
        if (poster)
          void readResource(poster, signal)
            .then((blob) => {
              if (!signal.aborted) {
                posterUrl = URL.createObjectURL(blob);
                video.poster = posterUrl;
              }
            })
            .catch(() => {
              if (!signal.aborted)
                context.reportDiagnostic({
                  code: 'video_poster_failed',
                  severity: 'warning',
                  message: 'The video poster could not be loaded.',
                  retryable: true,
                  pluginId: 'agentcanvas.video',
                  elementId: context.element.id
                });
            });
        try {
          const blob = await readResource(source, signal);
          if (signal.aborted) return;
          if (source.mimeType === 'image/gif') {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            if (signal.aborted) return;
            gif = new GifTimeline(bytes, canvas);
            if (video.autoplay) play();
          } else {
            sourceUrl = URL.createObjectURL(blob);
            video.src = sourceUrl;
            video.load();
          }
          controls.refresh();
        } catch {
          if (!signal.aborted)
            fail('Video unavailable. Check its format, size and filesystem root.', 'video_resource_failed');
        }
      };
      void update(initial);
      return {
        update,
        dispose() {
          lifetime.abort();
          release();
          root.replaceChildren();
        }
      };
    }
  };
}

const plugin: AgentCanvasBrowserPlugin = {
  activate(host: BrowserPluginHost) {
    host.registerRenderer(createVideoRenderer());
  }
};

export default plugin;
