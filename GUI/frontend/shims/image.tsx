export default function Image({ fill, priority, quality, unoptimized, style, ...p }: any) {
  return <img {...p} style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style} />;
}
