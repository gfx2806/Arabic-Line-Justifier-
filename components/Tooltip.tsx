import React, { useState } from 'react';

interface TooltipProps {
  children: React.ReactNode;
  text: string;
}

export const Tooltip: React.FC<TooltipProps> = ({ children, text }) => {
  const [visible, setVisible] = useState(false);

  return (
    <div 
      className="relative flex items-center" 
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      aria-haspopup="true"
    >
      {children}
      {visible && (
        <div 
          className="absolute z-10 w-64 p-3 text-sm font-normal text-white bg-gray-900 rounded-lg shadow-lg transition-opacity duration-300 bottom-full left-1/2 -translate-x-1/2 mb-2"
          role="tooltip"
        >
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-8 border-x-transparent border-t-8 border-t-gray-900"></div>
        </div>
      )}
    </div>
  );
};