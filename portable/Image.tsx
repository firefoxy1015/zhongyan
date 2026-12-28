import { createElement, type ImgHTMLAttributes } from "react";
import { assetPath } from "../app/lib/delivery";

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  src: string; alt: string; fill?: boolean; unoptimized?: boolean; priority?: boolean;
};

export default function Image({src, fill, style, priority, ...attrs}: Props) {
  delete attrs.unoptimized;
  return createElement("img", {
    ...attrs, src:assetPath(src), decoding:"async",
    fetchPriority:priority ? "high" : undefined,
    style:fill ? {position:"absolute",inset:0,width:"100%",height:"100%",...style} : style,
  });
}
