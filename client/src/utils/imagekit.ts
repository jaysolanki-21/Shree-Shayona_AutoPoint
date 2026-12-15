interface TransformOptions {
  width?: number;
  height?: number;
  quality?: number;
}

export function getOptimizedImageUrl(
  url: string | undefined | null,
  { width, height, quality = 82 }: TransformOptions = {}
): string {
  if (!url) return '';
  if (!url.includes('ik.imagekit.io')) {
    return url;
  }

  const transforms: string[] = [];
  if (width) transforms.push(`w-${width}`);
  if (height) transforms.push(`h-${height}`);
  transforms.push(`q-${quality}`, 'f-auto');

  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}tr=${transforms.join(',')}`;
}
