const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*")|\b(void|int|float|bool|string|if|else|for|while|return|new|public|class|using|true|false|null|var)\b|(\b\d+(?:\.\d+)?f?\b)|(\b[A-Z]\w*)/g;
const COLORS = ["", "text-[#8f88b8]", "text-[#ffd479]", "text-[#c3a6ff]", "text-[#ff9f80]", "text-[#7fe3d4]"];

export function CodeLine({ text }: { text: string }) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const kind = m.slice(1).findIndex((g) => g !== undefined) + 1;
    parts.push(<span key={m.index} className={COLORS[kind]}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

export const codeBox = "overflow-x-auto rounded-2xl bg-code p-4 font-mono text-[15px] leading-7 text-[#eceaff]";

export function CodeBlock({ code }: { code: string }) {
  return (
    <pre className={codeBox}>
      {code.split("\n").map((line, i) => <div key={i} className="min-h-7"><CodeLine text={line} /></div>)}
    </pre>
  );
}
