import Image from "next/image";
import type { CSSProperties } from "react";
import { texture } from "../game/art";
import { Icon } from "../game/Icon";
import { STORY_PORTRAITS, STORY_PORTRAIT_NAMES } from "../lib/story-chapters/canon";
import type { StoryAnimationId } from "../lib/story-chapters/animation";
import { SplitBoard } from "./table/Pieces";
import css from "./reenactment.module.css";

function Cast({ids}:{ids:string[]}) {
  return <div className={css.cast}>
    {ids.map((key,i)=><Image key={key} width={360} height={540} unoptimized priority
      src={texture(STORY_PORTRAITS[key],true)} alt={STORY_PORTRAIT_NAMES[key]} style={{animationDelay:i*160+"ms"}}/>)}
  </div>;
}

function Tokens({count}:{count:number}) {
  return <div className={css.tokens} style={{"--columns":count===19 ? 5 : 4} as CSSProperties}>
    {Array.from({length:count},(_,i)=><span key={i} style={{animationDelay:i*49+"ms"}}/>)}
  </div>;
}

function Timeline({steps}:{steps:string[]}) {
  return <div className={css.timeline}>
    {steps.map((label,i)=><span key={label} style={{animationDelay:i*420+"ms"}}>{label}</span>)}
  </div>;
}

function Slips() {
  return <div className={css.slips}>
    {Array.from({length:9},(_,i)=><span key={i} style={{animationDelay:i*120+"ms",rotate:((i*7)%9-4)+"deg"}}>人羊</span>)}
  </div>;
}

export function Reenactment({id,split}:{id:StoryAnimationId;split?:string}) {
  switch(id) {
    case "c3-hook-trade":
      return <div className={css.trade}>
        <svg viewBox="0 0 360 180" fill="none" stroke="#e8dcc6" aria-hidden="true">
          <path strokeDasharray="4 4" d="M-4 73 Q110 155 181 69"/>
          <path strokeWidth="3.5" d="M183 71v37c0 27 32 26 32 2v-10l-5 9"/>
          <circle cx="183" cy="67" r="4" strokeWidth="2"/>
        </svg>
        <span>道</span>
      </div>;
    case "c4-zhuque-arrival":
      return <><Cast ids={["human-rat","zhuque"]}/><i/><i/><i/></>;
    case "c5-dao-settlement":
      return <div className={css.payout}><Tokens count={19}/><p>每份十九颗　×　四份<br/>加上余下的一颗</p></div>;
    case "c5-brain-fist":
      return <div className={css.fight}><Cast ids={["qiao","ground-ox","zhang-shan"]}/></div>;
    case "c6-dao-burn":
      return <div className={css.fire}>
        {[0,1,2,3].map(i=><span key={i} style={{animationDelay:1.18+i*.29+"s"}}>廿四</span>)}
      </div>;
    case "c6-gokudo-strike":
      return <div className={css.lost}><Cast ids={["qiao","tiantian"]}/></div>;
    case "c6-rule-gap":
      return <Timeline steps={["布袋离身","炉火燃起","钉板落下"]}/>;
    case "c7-stone-split": {
      const [black,white]=split==="49,50" ? [49,50] : [1,0];
      return <div className={css.shuffle}><SplitBoard black={black} white={white}/></div>;
    }
    case "c7-double-black":case "c7-one-each":
      return <div className={css.stones}><span/><span data-white={id==="c7-one-each"}/></div>;
    case "c7-truth-loop":
      return <Timeline steps={["林檎","“白色”","黑子"]}/>;
    case "c9-double-lock":
      return <div className={css.route}>
        <span>林檎</span>
        <div className={css.tracks}>
          <div className={css.case}>
            <span><Icon name="lock"/></span><span><Icon name="lock"/></span>
          </div>
        </div>
        <span>齐夏</span>
      </div>;
    case "c9-dog-settlement":
      return <div className={css.payout}><Tokens count={20}/><p>二十颗「道」<br/>章晨泽保管</p></div>;
    case "c10-police-timeline":
      return <Timeline steps={["小刘睡着","回复短信","买烟"]}/>;
    case "c10-li-oath":
      return <div className={css.oath}><Cast ids={["li"]}/><p>哪怕说谎。</p></div>;
    case "c11-lottery-ledger":
      return <div className={css.check}>
        <b>兑奖凭据</b>
        <div>票面奖金 <span>190 万元</span></div>
        <div>代扣税额 <span>− 38 万元</span></div>
        <div>实付 <strong>152 万元</strong></div>
      </div>;
    case "c11-table-repeats":
      return <div className={css.loop}><span>12:00</span><p>早安，九位。</p></div>;
    case "c11-secret-card":
      return <div className={css.remember}>
        <div>不要告诉任何人<br/>你还记得</div>
        <div>说谎者</div>
      </div>;
    case "c11-liar-verdict":
      return <Slips/>;
    case "c11-contract-cone":
      return <div className={css.contract}>
        <span>生肖飞升对赌合同</span>
        <Image src="/art/chapter-02/bamboo-cone-v1.svg" alt="九块桌板合成锥形" width={800} height={800} unoptimized priority/>
      </div>;
    case "c11-medicine-balance":
      return <div className={css.scales}>
        {Array.from({length:10},(_,i)=><span key={i} style={{animationDelay:i*65+"ms"}}/>)}
      </div>;
    case "c11-heaven-mouth":
      return <div className={css.days}><span>肉身 <b>十一</b> 天</span><span>精神 <b>四</b> 天</span></div>;
    default: return <><i/><i/><i/></>;
  }
}
