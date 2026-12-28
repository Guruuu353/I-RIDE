export default function StreamFrame({ html }: { html: string }) {
  return <iframe srcDoc={html} allow="camera; microphone; autoplay" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />;
}
