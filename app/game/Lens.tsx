"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { texture } from "./art";
import { Modal } from "./Shell";
import { Icon } from "./Icon";
import styles from "./lens.module.css";

type Point = {x:number;y:number};
type Camera = Point & {scale:number};
type Bounds = {width:number;height:number;imageWidth:number;imageHeight:number};
const home:Camera={scale:1,x:0,y:0};

function clamp(n:number,max:number) {
  return Math.min(max,Math.max(-max,n));
}

function bound(view:Camera, area:Bounds):Camera {
  const dx=Math.max(0,(area.imageWidth*view.scale-area.width)/2);
  const dy=Math.max(0,(area.imageHeight*view.scale-area.height)/2);
  return {...view,x:clamp(view.x,dx),y:clamp(view.y,dy)};
}

function center(points:Map<number,Point>) {
  const [a,b] = points.values();
  return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(b.x-a.x,b.y-a.y)}
    : {...a,span:0};
}

// The two fingers' midpoint should stay on the same object as their distance changes.
function magnify(view:Camera, scale:number, from:Point, to:Point) {
  scale=Math.min(5,Math.max(1,scale));
  const ratio=scale/view.scale;
  return {scale,x:to.x-(from.x-view.x)*ratio,y:to.y-(from.y-view.y)*ratio};
}

export function Lens({src,title,close}:{src:string;title:string;close:()=>void}) {
  const frame=useRef<HTMLDivElement>(null);
  const pointers=useRef(new Map<number,Point>());
  const [view,show]=useState<Camera>(home);
  const [failed,fail]=useState(false);
  const [area,resize]=useState<Bounds>({width:0,height:0,imageWidth:0,imageHeight:0});
  const visible=bound(view,area);

  useEffect(()=>{
    const container=frame.current!;
    const image=new Image();
    function measure() {
      if (!image.naturalWidth || !container.clientWidth || !container.clientHeight) return;
      const width=container.clientWidth, height=container.clientHeight;
      const fit=Math.min(width/image.naturalWidth,height/image.naturalHeight);
      resize({width,height,imageWidth:image.naturalWidth*fit,imageHeight:image.naturalHeight*fit});
    }
    const listener=new ResizeObserver(measure);
    listener.observe(container);
    image.onload=measure;
    image.onerror=()=>fail(true);
    image.src=texture(src);
    container.focus({preventScroll:true});
    return ()=>{listener.disconnect(); image.onload=null; image.onerror=null;};
  },[src]);

  function point(clientX:number,clientY:number) {
    const b=frame.current!.getBoundingClientRect();
    return {x:clientX-b.left-b.width/2,y:clientY-b.top-b.height/2};
  }
  function zoom(factor:number,at:Point=home) {
    show(v=>bound(magnify(bound(v,area),v.scale*factor,at,at),area));
  }
  function start(e:PointerEvent<HTMLDivElement>) {
    if (e.button!==0 || pointers.current.size>=2) return;
    pointers.current.set(e.pointerId,point(e.clientX,e.clientY));
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function drag(e:PointerEvent<HTMLDivElement>) {
    const held=pointers.current;
    if (!held.has(e.pointerId)) return;
    const from=center(held);
    held.set(e.pointerId,point(e.clientX,e.clientY));
    const to=center(held);
    show(v=>bound(magnify(bound(v,area),from.span>1 ? v.scale*to.span/from.span : v.scale,from,to),area));
  }
  function release(e:PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
  }

  return <Modal title={title} kicker="现场细看 · 不消耗时间" size="full" close={close} extraClass={styles.lens}>
    <div className={styles.viewport} ref={frame} tabIndex={0} role="group" aria-label="放大后可拖动画面或使用方向键"
      onPointerDown={start} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onDoubleClick={e=>visible.scale>1 ? show(home) : zoom(2.5,point(e.clientX,e.clientY))}
      onWheel={e=>{if(!e.ctrlKey) zoom(Math.exp(-clamp(e.deltaY,160)*.003),point(e.clientX,e.clientY));}}
      onKeyDown={e=>{
        const [dx,dy]=({ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]} as Record<string,number[]>)[e.key] ?? [];
        if (dx!==undefined) show(bound({...visible,x:visible.x+dx*72,y:visible.y+dy*72},area));
        else if (e.key==="+" || e.key==="=") zoom(1.5);
        else if (e.key==="-") zoom(1/1.5);
        else if (e.key==="0") show(home);
        else return;
        e.preventDefault();
      }}>
      {!area.imageWidth && <p role="status">{failed ? "现场图加载失败，请关闭后重试。" : "正在展开画面…"}</p>}
      <div data-lens-image role="img" aria-label={title} style={{width:area.imageWidth,height:area.imageHeight,
        backgroundImage:"url("+texture(src)+")",
        transform:"translate("+visible.x+"px,"+visible.y+"px) scale("+visible.scale+")"}}/>
    </div>
    <div className={styles.reader}>
      <small>双击放大　·　拖动查看　·　双指或滚轮缩放</small>
      <button type="button" aria-label="缩小" disabled={visible.scale<=1} onClick={()=>zoom(1/1.5)}>−</button>
      <output aria-label="放大倍率">{Math.round(visible.scale*100)}%</output>
      <button type="button" aria-label="放大" disabled={visible.scale>=5} onClick={()=>zoom(1.5)}>＋</button>
      <button type="button" aria-label="还原全景" onClick={()=>show(home)}><Icon name="reset" size={17}/>还原</button>
    </div>
  </Modal>;
}
