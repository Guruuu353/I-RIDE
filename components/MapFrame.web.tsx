export default function MapFrame({ html }: { html: string }) {
  return <iframe srcDoc={html} style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />;
}
