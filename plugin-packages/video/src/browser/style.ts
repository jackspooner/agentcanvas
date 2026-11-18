export const playerStyle = `
:host,.frame{display:block;width:100%;height:100%}
.frame{position:relative;box-sizing:border-box;overflow:hidden;color:white;background:var(--video-background,#10141a);border:var(--video-border-width,1px) solid var(--video-border,#334155);border-radius:var(--video-radius,8px);font-family:var(--video-font,sans-serif)}
.frame:fullscreen{border:0;border-radius:0;background:#000}
.frame [hidden]{display:none}
.media{display:block;width:100%;height:100%;object-fit:contain}
.caption{position:absolute;top:0;left:0;right:0;padding:8px 12px;background:linear-gradient(#000b,transparent);font-size:13px;pointer-events:none}
.status{position:absolute;inset:15%;display:grid;place-content:center;text-align:center;font-size:13px;pointer-events:none}
.controls{position:absolute;inset:auto 0 0;display:flex;align-items:center;justify-content:flex-end;gap:4px;padding:16px 6px 6px;background:linear-gradient(transparent,#000c);opacity:0;pointer-events:none}
.frame:hover .controls,.frame:has(:focus-visible) .controls,.controls:has(.preview:not([hidden])){opacity:1;pointer-events:auto}
@media(hover:none){.controls{opacity:1;pointer-events:auto}}
button{flex:none;display:grid;place-items:center;width:32px;height:32px;padding:6px;border:0;border-radius:5px;background:transparent;color:inherit;cursor:pointer}
button:hover{background:#fff3} button:focus-visible,input:focus-visible{outline:2px solid white}
svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.track{position:relative;flex:1;min-width:12px;display:flex;align-items:center}
input{width:100%;margin:0;accent-color:white;cursor:pointer;touch-action:none}
.preview{position:absolute;bottom:calc(100% + 6px);width:120px;transform:translateX(-50%);text-align:center;color:white;background:#141414;border:1px solid #fff8;border-radius:4px;overflow:hidden;pointer-events:none;font:12px/1.5 monospace}
.preview canvas{display:block;width:100%;height:auto;background:black}
`;
