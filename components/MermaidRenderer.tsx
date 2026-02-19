
import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.esm.min.mjs';

interface MermaidRendererProps {
  chart: string;
}

const MermaidRenderer: React.FC<MermaidRendererProps> = ({ chart }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');

  useEffect(() => {
    const renderChart = async () => {
      if (!chart.trim()) return;
      
      const isDark = document.documentElement.classList.contains('dark');
      const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
      
      mermaid.initialize({
        startOnLoad: false,
        theme: isDark ? 'dark' : 'neutral',
        securityLevel: 'loose',
        fontFamily: 'Plus Jakarta Sans',
      });

      try {
        const { svg: renderedSvg } = await mermaid.render(id, chart);
        setSvg(renderedSvg);
      } catch (err) {
        console.error('Mermaid rendering failed:', err);
        setSvg('<div class="text-rose-500 text-xs p-2">Visual diagram generation failed.</div>');
      }
    };

    renderChart();
    
    // Listen for theme changes
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === 'class') {
          renderChart();
        }
      });
    });

    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, [chart]);

  return (
    <div className="my-6 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-pink-100 dark:border-pink-900/20 shadow-sm overflow-x-auto flex justify-center">
      <div 
        className="mermaid-svg-container"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};

export default MermaidRenderer;
