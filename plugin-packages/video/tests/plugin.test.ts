import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ElementTypeDescriptor, ServerPluginHost } from '@agentcanvas/plugin-sdk';
import { validatePluginManifestStructure } from '@agentcanvas/plugin-testkit';
import { describe, expect, it, vi } from 'vitest';
import { importLegacyVideo } from '../src/legacy.js';
import plugin from '../src/server.mjs';
import { renderVideoSnapshot } from '../src/snapshot.js';

const ref = { type: 'asset', project: 'demo', assetId: '00000000-0000-4000-8000-000000000000' };

describe('video plugin', () => {
  it('ships a conforming manifest and exact registrations', async () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), 'agentcanvas.plugin.json'), 'utf8'));
    expect(validatePluginManifestStructure(manifest)).toEqual({ ok: true, issues: [] });
    const registrations = { elements: [] as string[], tools: [] as string[], migrations: [] as string[] };
    const files = { validateSource: vi.fn(), resource: vi.fn() };
    const registered: ElementTypeDescriptor[] = [];
    const host = {
      registerElementType: (item: ElementTypeDescriptor) => {
        registered.push(item);
        registrations.elements.push(item.name);
      },
      registerTool: (item: { name: string }) => registrations.tools.push(item.name),
      registerMigration: (item: { name: string }) => registrations.migrations.push(item.name),
      registerProcedure: vi.fn(),
      provideCapability: vi.fn(),
      consumeCapability: () => ({ get: () => files }),
      config: {},
      kv: {},
      diagnostics: { emit: vi.fn() }
    } as unknown as ServerPluginHost;
    await plugin.activate(host);
    expect(registrations).toEqual({ elements: ['video'], tools: ['place'], migrations: ['legacy-video-v1'] });
    const legacy = importLegacyVideo({ id: 'old', type: 'video', x: 0, y: 0, assetRef: ref }).element;
    const migration = registered[0].schemaMigrations?.[0];
    expect(migration).toMatchObject({ fromVersion: 1, toVersion: 2 });
    expect(migration?.migrate(legacy.data, { borderRadius: 3 })).toEqual({
      data: legacy.data,
      style: { borderRadius: 3 }
    });
  });

  it('imports playback defaults and audits runtime-only fields', () => {
    const result = importLegacyVideo({
      id: 'v1',
      type: 'video',
      x: 1,
      y: 2,
      assetRef: ref,
      resolvedUrl: '/old',
      posterResolvedUrl: '/poster'
    });
    expect(result.element).toMatchObject({
      type: 'agentcanvas.video/video',
      data: { assetRef: ref, controls: true, autoplay: false, loop: false, muted: false }
    });
    expect(result.strippedFields).toEqual(['resolvedUrl', 'posterResolvedUrl']);
  });

  it('renders a deterministic poster-backed snapshot', () => {
    const element = importLegacyVideo({
      id: 'v1',
      type: 'video',
      x: 0,
      y: 0,
      assetRef: ref,
      posterAssetRef: ref,
      caption: 'Demo'
    }).element;
    expect(
      renderVideoSnapshot(element, { poster: { handle: 'poster_handle', url: '/p', mimeType: 'image/png' } }).nodes
    ).toContainEqual(expect.objectContaining({ kind: 'imageHandle', handle: 'poster_handle' }));
  });
});
