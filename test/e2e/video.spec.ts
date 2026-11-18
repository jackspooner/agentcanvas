import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { test, expect } from '@playwright/test';

for (const format of ['mp4', 'webm', 'gif'] as const) {
  test(`agents can place and viewers can scrub a real ${format.toUpperCase()}`, async ({ baseURL, request, page }) => {
    const client = new Client({ name: 'video-proof', version: '1' });
    await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', baseURL)));
    const created = await request.post('/api/v1/canvases', { data: { title: 'Video playback' } });
    const canvasId = (await created.json()).canvas.id;
    try {
      const placed = await client.callTool({
        name: 'canvas_mutate_extension_tool',
        arguments: {
          pluginId: 'agentcanvas.video',
          toolName: 'place',
          arguments: {
            canvasId,
            id: 'clip',
            x: 0,
            y: 0,
            source: { rootId: 'fixtures', path: `colors.${format}` },
            ...(format === 'gif' ? { autoplay: false } : {})
          }
        }
      });
      expect(placed.structuredContent).toMatchObject({ elementId: 'clip', inspectionSummary: { errorCount: 0 } });
    } finally {
      await client.close();
    }
    const persisted = (await (await request.get(`/api/v1/canvases/${canvasId}`)).json()).canvas;
    expect(persisted.elements[0].data).toMatchObject({ autoplay: format !== 'gif', muted: true });
    await page.goto(`/canvases/${canvasId}`);
    const frame = page.locator('[data-element-id="clip"] .frame');
    const slider = frame.getByRole('slider');
    await expect(slider).toBeEnabled();
    await page.mouse.move(0, 0);
    await expect(frame.locator('.controls')).toHaveCSS('opacity', '0');
    await frame.hover();
    if (format !== 'gif') {
      await expect
        .poll(() => frame.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0);
      await frame.getByRole('button', { name: 'Pause', exact: true }).click();
    } else {
      await expect(frame.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
      await frame.getByRole('button', { name: 'Play', exact: true }).click();
      await expect.poll(() => slider.inputValue().then(Number)).toBeGreaterThan(0);
      await frame.getByRole('button', { name: 'Pause', exact: true }).click();
    }
    await frame.getByRole('button', { name: 'Unmute', exact: true }).click();
    await frame.getByRole('button', { name: 'Mute', exact: true }).click();
    await frame.getByRole('button', { name: 'Enter fullscreen' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    const box = await slider.boundingBox();
    if (!box) throw new Error('Timeline missing');
    await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2);
    await page.mouse.down();
    const preview = frame.locator('.preview canvas');
    await expect(preview).toBeVisible();
    const pixel = () =>
      preview.evaluate((c: HTMLCanvasElement) => Array.from(c.getContext('2d')?.getImageData(80, 45, 1, 1).data ?? []));
    await expect.poll(async () => (await pixel())[0]).toBeGreaterThan(200);
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 5 });
    await expect.poll(async () => (await pixel())[2]).toBeGreaterThan(200);
    await page.mouse.up();
    await expect(preview).toBeHidden();
    expect(Number(await slider.inputValue())).toBeGreaterThan(2);
    await frame.getByRole('button', { name: 'Exit fullscreen' }).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await frame.hover();
    await expect(frame.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await frame.getByRole('button', { name: 'Play', exact: true }).click();
    const inline = await slider.boundingBox();
    if (!inline) throw new Error('Inline timeline missing');
    await page.mouse.click(inline.x + inline.width * 0.2, inline.y + inline.height / 2);
    await expect(frame.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  });
}
