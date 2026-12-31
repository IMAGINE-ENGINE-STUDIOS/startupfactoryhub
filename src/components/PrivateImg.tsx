import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { privateFile, signedFileUrl } from '@/lib/privateFiles';

/** An image whose file may be stored privately. */
export default function PrivateImg({ src, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [shown, setShown] = useState<string | null>(privateFile(src) ? null : src);
  useEffect(() => {
    let live = true;
    if (!privateFile(src)) { setShown(src); return; }
    signedFileUrl(src).then((url) => { if (live) setShown(url ?? src); });
    return () => { live = false; };
  }, [src]);
  return shown ? <img src={shown} {...rest} /> : null;
}
