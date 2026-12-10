import React, { useEffect, useRef } from 'react';

export const AdsterraNativeBanner: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    if (container.querySelector('script')) return;

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.src = 'https://bauval.org/21/16aebb61c54307ff01ec3ae677d8922e';
    container.appendChild(script);
  }, []);

  return (
    <div className="w-full my-4 flex flex-col items-center justify-center">
      <div id="container-16aebb61c54307ff01ec3ae677d8922e" ref={containerRef} className="w-full max-w-xl min-h-[50px] flex items-center justify-center" />
    </div>
  );
};

export const AdsterraBanner300x250: React.FC = () => {
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bannerRef.current) return;
    const banner = bannerRef.current;
    if (banner.querySelector('script[src*="cd042d3a807effbec217f43d1d568ced"]')) return;

    (window as any).atOptions = {
      'key' : 'cd042d3a807effbec217f43d1d568ced',
      'format' : 'iframe',
      'height' : 250,
      'width' : 300,
      'params' : {}
    };

    const script = document.createElement('script');
    script.setAttribute('data-cfasync', 'false');
    script.src = 'https://bauval.org/22/cd042d3a807effbec217f43d1d568ced';
    banner.appendChild(script);
  }, []);

  return (
    <div className="w-full my-6 flex flex-col items-center justify-center">
      <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm flex flex-col items-center justify-center">
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#475569] mb-2">Sponsored Advertisement</p>
        <div ref={bannerRef} className="w-[300px] h-[250px] flex items-center justify-center overflow-hidden bg-[#F4F8FF] rounded-xl border border-dashed border-[#BFDBFE]" />
      </div>
    </div>
  );
};
