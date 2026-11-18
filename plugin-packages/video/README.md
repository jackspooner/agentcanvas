# AgentCanvas video

The optional video extension plays local MP4, WebM and animated GIF files. Install the current `agentcanvas.filesystem-images` and `agentcanvas.video` distributions from the built catalog, configure the [filesystem roots and byte limit](../filesystem-images/README.md), and restart AgentCanvas. See [deployment](../../docs/deployment.md).

Agents discover `agentcanvas.video` → `place` with `canvas_get_extension_tool` and call the returned mutation dispatcher. Supply a root ID from the filesystem extension’s `list-roots` tool and a slash-separated relative path. For example:

```json
{"canvasId":"my-board","id":"walkthrough","source":{"rootId":"clips","path":"demos/walkthrough.mp4"},"x":32,"y":32,"width":480,"height":270,"autoplay":false}
```

Playback starts muted and autoplay defaults to true. Set `autoplay` to false to show the first frame paused. Set `loop` explicitly to override the default of repeating GIFs and playing videos once. Audible autoplay depends on browser permissions. GIFs have no audio track.

Hover the player to reveal play/pause, the seek bar, fullscreen and the lower-right speaker button. Drag the seek bar for a frame preview, then release to continue from that time. A paused clip stays paused. Tab focus reveals controls for keyboard users, and touch devices show them directly. Press Escape or use the fullscreen button again to return to the board. An embedding page must allow fullscreen.

Files must fit the configured filesystem and host resource limits. Video codec support follows the browser. GIF frames are composited in the browser, with a maximum logical screen of 16,777,216 pixels. Snapshots show a static video card. Schema version 2 preserves older asset references and playback settings during the [offline migration](../../docs/upgrading.md). Relink those clips to local files using the placement tool with the existing element ID and frame.
