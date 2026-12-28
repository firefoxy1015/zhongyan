import styles from "./chapter-one.module.css";

// A square of floor is foreshortened toward the back wall. Mark the unit, not the totals.
const ticks = [0,1,2,3,4];
const floor = [[94,146],[84,163],[72,182],[59,204],[44,230]];

export function RoomSketch() {
  return <figure className={styles.sketch} data-room-sketch>
    <svg viewBox="0 0 360 244" width="360" height="244" role="img"
      aria-label="齐夏沿着刻线画下的墙与地板。每格边长约一米。墙面横向有三道内缝，竖向有两道内缝。地板的长宽各有三道内缝。">
      <g stroke="currentColor" strokeWidth="1.25" fill="none">
        <path d="M94 17H266V146H94Z" fill="#3d210c0f"/>
        <path d="M94 146H266L316 230H44Z" fill="#45281121"/>
        {ticks.slice(1,-1).map(i=><path key={i} d={`M${94+43*i} 17v129L${44+68*i} 230`}/>)}
        <path d="M94 60h172 M94 103h172"/>
        {floor.slice(1,-1).map(([x,y])=><path key={y} d={`M${x} ${y}H${360-x}`}/>)}
        <path d="M86 17H74 M86 60H74 M79 17V60 M75 22l4-5 4 5 M75 55l4 5 4-5" stroke="#903816"/>
        <path d="M278 79h16 M301 186h16" strokeDasharray="3 2"/>
      </g>
      <g fontSize="16" fill="currentColor">
        <text x="13" y="44" fill="#8f3010">约一米</text>
        <text x="300" y="85">墙</text><text x="322" y="192">地</text>
      </g>
    </svg>
  </figure>;
}

export function SketchNote() {
  return <details className={styles.fold}>
    <summary>摊开刻线图</summary>
    <RoomSketch/>
  </details>;
}
