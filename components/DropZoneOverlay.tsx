import React from 'react';
import { UploadIcon } from './icons/UploadIcon';

export const DropZoneOverlay = () => {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-indigo-600 bg-opacity-70 backdrop-blur-sm transition-opacity">
      <div className="flex flex-col items-center justify-center p-12 text-white border-4 border-dashed border-white rounded-xl">
        <UploadIcon />
        <h2 className="mt-4 text-3xl font-bold">أفلت ملف الخط هنا</h2>
        <p className="mt-2 text-lg">سيتم تطبيقه على النص مباشرة</p>
      </div>
    </div>
  );
};