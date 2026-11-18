import type {
  AgentCanvasServerPlugin,
  FilesystemVideoCapabilityV1,
  CanvasElement,
  JsonObject,
  ServerPluginHost
} from '@agentcanvas/plugin-sdk';
import { FILESYSTEM_VIDEO_CAPABILITY } from '@agentcanvas/plugin-sdk';
import { videoData } from './data.js';
import { importLegacyVideo } from './legacy.js';
import { resourceProjection } from './resources.js';
import { mutationOutputSchema, placeVideoInputSchema, videoDataSchema, videoStyleSchema } from './schemas.js';
import { renderVideoSnapshot } from './snapshot.js';

function optionalNumber(input: JsonObject, key: string): number | null | undefined {
  const value = input[key];
  return typeof value === 'number' || value === null ? value : undefined;
}

const plugin: AgentCanvasServerPlugin = {
  activate(host: ServerPluginHost) {
    const files = host.consumeCapability<FilesystemVideoCapabilityV1>(FILESYSTEM_VIDEO_CAPABILITY, '^1.0.0').get();
    host.registerElementType({
      name: 'video',
      schemaVersion: 2,
      schemaMigrations: [
        {
          fromVersion: 1,
          toVersion: 2,
          migrate: (data, style) => ({
            data: structuredClone(data),
            ...(style === null ? {} : { style: structuredClone(style) })
          })
        }
      ],
      dataSchema: videoDataSchema,
      styleSchema: videoStyleSchema,
      defaultFrame: { width: 480, height: 270 },
      browser: true,
      snapshot: 'supported',
      validate(element) {
        const data = videoData(element);
        if (!data.source) return [];
        try {
          files.validateSource(data.source);
          return [];
        } catch {
          return [
            {
              path: '/data/source',
              code: 'video_source_invalid',
              message: 'Choose an MP4, WebM or GIF within a configured filesystem root.'
            }
          ];
        }
      },
      summarize(element) {
        const data = videoData(element);
        return {
          title: data.caption ?? data.alt ?? 'Video',
          detail: `${data.controls ? 'controls' : 'no controls'} · ${data.autoplay ? 'autoplay' : 'manual'}`
        };
      },
      async resolve(element, context) {
        const data = videoData(element);
        if (!data.source)
          return {
            runtime: {} as JsonObject,
            diagnostics: [
              {
                code: 'video_source_legacy',
                severity: 'warning',
                message: 'Relink this video to a file in a configured filesystem root.',
                retryable: false,
                pluginId: 'agentcanvas.video',
                elementId: element.id
              }
            ]
          };
        try {
          const source = await files.resource(data.source, context.signal);
          return { runtime: { source: resourceProjection(source) } as JsonObject };
        } catch {
          return {
            runtime: {},
            diagnostics: [
              {
                code: 'video_resolution_failed',
                severity: 'error',
                message: 'The video resource could not be resolved.',
                retryable: true,
                pluginId: 'agentcanvas.video',
                elementId: element.id
              }
            ]
          };
        }
      },
      renderSnapshot: (element, context) => renderVideoSnapshot(element, context.runtime, context.theme)
    });
    host.registerTool({
      name: 'place',
      title: 'Place video',
      description:
        'Place an MP4, WebM or animated GIF from a configured filesystem root. Starts playing muted by default. Use autoplay=false to start paused.',
      inputSchema: placeVideoInputSchema,
      outputSchema: mutationOutputSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      async invoke(input, context) {
        const canvasId = input.canvasId as string;
        const source = files.validateSource(input.source);
        const data: JsonObject = {
          source,
          controls: typeof input.controls === 'boolean' ? input.controls : true,
          autoplay: input.autoplay !== false,
          loop: typeof input.loop === 'boolean' ? input.loop : source.path.toLowerCase().endsWith('.gif'),
          muted: input.muted !== false
        };
        for (const key of ['caption', 'alt'] as const) if (input[key] !== undefined) data[key] = input[key];
        const element: CanvasElement = {
          id: typeof input.id === 'string' ? input.id : crypto.randomUUID(),
          type: 'agentcanvas.video/video',
          schemaVersion: 2,
          x: input.x as number,
          y: input.y as number,
          width: optionalNumber(input, 'width') ?? 480,
          height: optionalNumber(input, 'height') ?? 270,
          data
        };
        for (const key of ['zIndex', 'rotation', 'opacity'] as const) {
          const value = optionalNumber(input, key);
          if (value !== undefined) element[key] = value;
        }
        if (typeof input.locked === 'boolean' || input.locked === null) element.locked = input.locked;
        if (input.style && typeof input.style === 'object' && !Array.isArray(input.style)) element.style = input.style;
        if (input.metadata && typeof input.metadata === 'object' && !Array.isArray(input.metadata))
          element.metadata = input.metadata;
        const result = await context.canvas.upsertElementReceipt(
          canvasId,
          element,
          input.expectedRevision as number | undefined
        );
        return { ...result, elementId: element.id };
      }
    });
    host.registerMigration({
      name: 'legacy-video-v1',
      legacyTypes: ['video'],
      importLegacy: (element) => importLegacyVideo(element)
    });
  }
};

export default plugin;
