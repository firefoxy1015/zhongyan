// The box starts at the receiver after Jiang's first trip. The plan is replayed
// from its moves, never from editable owner, lock or timer flags in a save.
export const relayTools = ["lock","key","send","wait","open"] as const;
export type RelayTool = typeof relayTools[number];

type Transit = {
  room:"lin"|"qixia";
  gold:boolean;
  silver:boolean;
  trips:number;
  result:"awaiting"|"timeout"|"exposed"|"read"|"delayed";
};
export function inspectRelay(raw:string):Transit | undefined {
  let room:Transit["room"]="qixia";
  let gold=true;
  let silver=false;
  let result:Transit["result"]="awaiting";
  let trips=0;
  if (raw) for (const tool of raw.split(".")) {
    if (result!=="awaiting") return;
    const atLin:boolean=room==="lin";
    const locked=atLin ? gold : silver;
    switch(tool) {
      case "key":
      case "lock":
        if (locked!==(tool==="key")) return;
        if (atLin) gold=!gold;
        else silver=!silver;
        break;
      case "send":
        trips++;
        if (!gold&&!silver) result="exposed";
        else if (trips>=4) result="delayed";
        else room=atLin ? "qixia" : "lin";
        break;
      case "open":
        if (gold || silver || atLin) return;
        result="read";
        break;
      case "wait":
        result="timeout";
        break;
      default:return;
    }
  }
  return {room,gold,silver,trips,result};
}

export function relayAnswers(raw:string) {
  const journey=inspectRelay(raw);
  if(!journey) return;
  if(journey.result==="awaiting") return {};
  const actions:Record<string,string>={
    "receiver-action":"add-silver-return",
    "sender-action":"remove-gold-return",
    "final-action":"open-silver",
  };
  if (journey.result==="timeout") actions["sender-action"]="keep-box";
  if (journey.result==="exposed") actions["receiver-action"]="@table";
  if (journey.result==="delayed") actions["final-action"]="@table";
  return actions;
}
