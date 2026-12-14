import { MetroMapData } from '../types/metro';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportMapJson(map: MetroMapData) {
  const json = JSON.stringify(map, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const slug = (map.title || 'metro-map').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-');
  triggerDownload(blob, `${slug}.json`);
}

export function exportMapSvg(svgElement: SVGSVGElement | null, filename = 'metro-map.svg') {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;

  // Remove interactive-only overlays marked with data-export-ignore
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  const serializer = new XMLSerializer();
  const source = '<?xml version="1.0" encoding="UTF-8"?>\n' + serializer.serializeToString(clone);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, filename);
}

export function exportMapPng(
  svgElement: SVGSVGElement | null,
  width: number,
  height: number,
  background: string,
  filename = 'metro-map.png',
  scale = 2
) {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    canvas.toBlob((blob) => {
      if (blob) triggerDownload(blob, filename);
      URL.revokeObjectURL(url);
    }, 'image/png');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
