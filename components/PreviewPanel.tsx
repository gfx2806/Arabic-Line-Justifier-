import React, { useState, useRef } from 'react';
import { KASHIDA } from '../constants';
import { DownloadIcon } from './icons/DownloadIcon';
import { CopyIcon } from './icons/CopyIcon';
import { PhotoshopIcon } from './icons/PhotoshopIcon';

interface PreviewPanelProps {
  lines: string[];
  justifiedSegments: string[][];
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  textColor: string;
  selectedLineForEdit: number;
  setSelectedLineForEdit: React.Dispatch<React.SetStateAction<number>>;
  setIsEditingIsolatedLine: React.Dispatch<React.SetStateAction<boolean>>;
  customFont: { name: string; url: string } | null;
  segmentColors: string[];
  tabSizes: number[];
  manualOverrides: Record<number, number>;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({ 
  lines,
  justifiedSegments,
  fontFamily, 
  fontSize, 
  fontWeight, 
  lineHeight,
  textColor,
  selectedLineForEdit, 
  setSelectedLineForEdit,
  setIsEditingIsolatedLine,
  customFont,
  segmentColors,
  tabSizes,
  manualOverrides
}) => {
  const [highlightKashida, setHighlightKashida] = useState(true);
  const [showTabs, setShowTabs] = useState(true);
  const previewRef = useRef<HTMLDivElement>(null);

  const renderHighlights = (text: string) => {
    let elements: (string | React.ReactElement)[] = [text];
    
    // Highlight kashidas first
    if (highlightKashida) {
      const kashidaRegex = new RegExp(`(${KASHIDA})`, 'g');
      const newElements: (string | React.ReactElement)[] = [];
      elements.forEach((el, elIdx) => {
        if (typeof el === 'string') {
          const parts = el.split(kashidaRegex);
          parts.forEach((part, pIdx) => {
            if (pIdx % 2 === 1) {
              newElements.push(<span key={`kashida-${elIdx}-${pIdx}`} className="text-red-500 bg-red-100">{part}</span>);
            } else if (part) {
              newElements.push(part);
            }
          });
        } else {
          newElements.push(el);
        }
      });
      elements = newElements;
    }
    
    return elements;
  };
  
  const handleCopy = async () => {
    const constructLineWithSpaces = (segments: string[]): string => {
        if (!segments || segments.length <= 1) {
            return segments ? segments.join('') : '';
        }
        return segments.reduce((acc, segment, index) => {
            if (index === 0) return segment;
            const spaceCount = tabSizes[index - 1] ?? 0;
            return acc + ' '.repeat(spaceCount) + segment;
        }, '');
    };

    // 1. Generate Plain Text with spaces, to match the preview exactly.
    const plainText = justifiedSegments.map(constructLineWithSpaces).join('\n');

    if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') {
        try {
            await navigator.clipboard.writeText(plainText);
            alert('تم نسخ النص (بدون تنسيق) لأن متصفحك لا يدعم النسخ المنسق.');
        } catch (err) {
            console.error('Failed to copy plain text: ', err);
            alert('فشل نسخ النص.');
        }
        return;
    }

    // 2. Generate Rich HTML with spaces.
    const escapeHtml = (unsafe: string): string => {
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    };

    const htmlLines = justifiedSegments.map((segments) => {
        if (!segments || segments.length === 0) return '';
        
        const lineContent = segments.reduce((acc, segment, segIndex) => {
            const color = segmentColors[segIndex] || textColor;
            const escapedSegment = escapeHtml(segment || '');
            let styledSegment = escapedSegment;

            if (segments.length > 1 && color.toLowerCase() !== textColor.toLowerCase()) {
                styledSegment = `<span style="color: ${color};">${escapedSegment}</span>`;
            }

            if (segIndex === 0) {
                return styledSegment;
            }

            const spaceCount = tabSizes[segIndex - 1] ?? 0;
            const spaces = ' '.repeat(spaceCount);
            
            return acc + spaces + styledSegment;
        }, '');
        
        // Use `white-space: pre-wrap` to preserve our spaces and allow wrapping.
        return `<div style="white-space: pre-wrap;">${lineContent}</div>`;
    }).join('');
    
    const finalHtml = `
      <div style="font-family: '${fontFamily}', serif; font-size: ${fontSize}px; font-weight: ${fontWeight}; line-height: ${lineHeight}px; direction: rtl; text-align: right; background-color: white; color: ${textColor};">
        ${htmlLines}
      </div>
    `;

    try {
        const htmlBlob = new Blob([finalHtml], { type: 'text/html' });
        const textBlob = new Blob([plainText], { type: 'text/plain' });
        const clipboardItem = new ClipboardItem({
            'text/html': htmlBlob,
            'text/plain': textBlob,
        });
        await navigator.clipboard.write([clipboardItem]);
        alert('تم نسخ النص المنسق! يمكنك الآن لصقه في برامج التصميم.');
    } catch (err) {
        console.error('Failed to copy rich text: ', err);
        try {
            await navigator.clipboard.writeText(plainText);
            alert('فشل نسخ النص المنسق، تم نسخ النص العادي بدلاً من ذلك.');
        } catch (plainErr) {
             console.error('Failed to copy plain text fallback: ', plainErr);
             alert('فشل نسخ النص.');
        }
    }
  };


  const triggerDownload = (href: string, filename: string) => {
      const a = document.createElement('a');
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
  };

  const createSvgData = (): string => {
    if (!previewRef.current) return '';
    const { width, height } = previewRef.current.getBoundingClientRect();
    const lineSpacing = lineHeight; // Use absolute line height directly

    let fontStyle = '';
    if (customFont && customFont.name === fontFamily) {
      fontStyle = `
        <style>
          @font-face {
            font-family: "${customFont.name}";
            src: url("${customFont.url}");
          }
        </style>
      `;
    }
    
    const textElements = lines.map((line, index) => {
        const yPos = (index * lineSpacing) + fontSize;
        const override = manualOverrides[index];
        const segments = justifiedSegments[index];
        const hasMultipleSegments = segments && segments.length > 1;

        if (override === undefined && hasMultipleSegments) {
            // Render with colored segments using tspans
            const tspans = segments.map((segment, segIndex) => {
                const color = segmentColors[segIndex] || textColor;
                const tabSpace = segIndex < segments.length - 1 ? ' '.repeat(tabSizes[segIndex] ?? 0) : '';
                return `<tspan fill="${color}">${segment}</tspan><tspan>${tabSpace}</tspan>`;
            }).join('');
            return `<text x="99%" y="${yPos}" font-size="${fontSize}" font-weight="${fontWeight}" font-family="${fontFamily}" text-anchor="end" xml:space="preserve">${tspans}</text>`;
        } else {
            // Render as a single block of text with the base textColor
            return `<text x="99%" y="${yPos}" font-size="${fontSize}" font-weight="${fontWeight}" font-family="${fontFamily}" fill="${textColor}" text-anchor="end" xml:space="preserve">${line}</text>`;
        }
    }).join('');

    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewbox="0 0 ${width} ${height}" dir="rtl" style="background-color:white;">
      ${fontStyle}
      ${textElements}
    </svg>`;
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgContent)))}`;
  };
  
  const handleDownloadSVG = () => {
    const svgDataUrl = createSvgData();
    triggerDownload(svgDataUrl, 'justified-text.svg');
  };

  const handleDownloadPNG = () => {
    const svgDataUrl = createSvgData();
    const img = new Image();
    
    img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = 2; // for higher resolution
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.scale(scale, scale);
            ctx.drawImage(img, 0, 0);
            const pngUrl = canvas.toDataURL('image/png');
            triggerDownload(pngUrl, 'justified-text.png');
        }
    };

    img.onerror = () => {
        alert('فشل تحميل الصورة للتحويل.');
    };

    img.src = svgDataUrl;
  };

  const handleDownloadPhotoshopScript = () => {
    if (!previewRef.current) {
        alert("لا يمكن إنشاء النص، لم يتم عرض لوحة المعاينة.");
        return;
    }

    const hexToRgb = (hex: string) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16),
        } : { r: 0, g: 0, b: 0 };
    };

    const { width, height } = previewRef.current.getBoundingClientRect();
    const textContent = lines.join('\r'); // Photoshop prefers carriage returns
    const rgbColor = hexToRgb(textColor);

    // Using JSON.stringify safely escapes the text content for inclusion in the script.
    const script = `
// Generated by الحٌس لتساوي الأسطر
try {
  if (app.documents.length === 0) {
    app.documents.add(${Math.round(width * 1.1)}, ${Math.round(height * 1.2)}, 72, "Justified Text", NewDocumentMode.RGBCOLOR, DocumentFill.TRANSPARENT);
  }
  var doc = app.activeDocument;
  var textLayer = doc.artLayers.add();
  textLayer.kind = LayerKind.TEXT;
  var textItem = textLayer.textItem;

  textItem.contents = ${JSON.stringify(textContent)};

  // NOTE: The font name must match the PostScript name installed on your system.
  // You may need to adjust this manually if the font is not found.
  try {
    textItem.font = "${fontFamily}";
  } catch(e) {
    alert("Font '${fontFamily}' not found. Please select the correct font manually in Photoshop.");
  }
  
  textItem.size = new UnitValue(${fontSize}, "px");
  textItem.leading = new UnitValue(${lineHeight}, "px");
  
  var textColor = new SolidColor();
  textColor.rgb.red = ${rgbColor.r};
  textColor.rgb.green = ${rgbColor.g};
  textColor.rgb.blue = ${rgbColor.b};
  textItem.color = textColor;

  textItem.kind = TextType.PARAGRAPHTEXT;
  textItem.width = new UnitValue(${width}, "px");
  textItem.height = new UnitValue(${height}, "px");
  textItem.position = [new UnitValue(20, "px"), new UnitValue(20, "px")];
  
  textItem.justification = Justification.RIGHTJUSTIFIED;
  textItem.direction = Direction.RIGHTTOLEFT;

  // Use the Middle Eastern composer for correct Arabic script rendering
  try {
    textItem.textComposer = TextComposer.MIDDLEEASTERNCOMPOSER;
  } catch(e) {
    // This might fail on very old versions, but it's crucial for functionality.
  }
  
  app.refresh();
  alert("تم إنشاء طبقة النص بنجاح!");

} catch (e) {
  alert("حدث خطأ: " + e.toString());
}
`;

    const blob = new Blob([script], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, 'justified-text.jsx');
    URL.revokeObjectURL(url);
};

  return (
    <div className="h-full w-full flex flex-col bg-white">
      <div className="p-3 border-b border-gray-200 bg-gray-50 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4">
            <div className="flex items-center">
                <input
                    type="checkbox"
                    id="highlight-kashida"
                    checked={highlightKashida}
                    onChange={(e) => setHighlightKashida(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="highlight-kashida" className="mr-2 rtl:ml-2 text-sm text-gray-700">
                    إظهار الكاشيدات
                </label>
            </div>
            <div className="flex items-center">
                <input
                    type="checkbox"
                    id="show-tabs"
                    checked={showTabs}
                    onChange={(e) => setShowTabs(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="show-tabs" className="mr-2 rtl:ml-2 text-sm text-gray-700">
                    إظهار المسافات
                </label>
            </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCopy} className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white font-semibold rounded-md shadow-sm hover:bg-gray-700 text-sm">
            <CopyIcon />
            <span>نسخ المخرجات</span>
          </button>
          <button onClick={handleDownloadSVG} className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white font-semibold rounded-md shadow-sm hover:bg-blue-700 text-sm">
            <DownloadIcon />
            <span>SVG</span>
          </button>
          <button onClick={handleDownloadPNG} className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white font-semibold rounded-md shadow-sm hover:bg-green-700 text-sm">
            <DownloadIcon />
            <span>PNG</span>
          </button>
          <button onClick={handleDownloadPhotoshopScript} className="flex items-center gap-2 px-3 py-2 bg-[#31C5F4] text-white font-semibold rounded-md shadow-sm hover:bg-[#2aa2c7] text-sm" title="تنزيل كسكريبت فوتوشوب (.jsx)">
            <PhotoshopIcon />
            <span>Photoshop</span>
          </button>
        </div>
      </div>
      <div 
        ref={previewRef}
        className="flex-grow p-8 overflow-auto bg-gray-200" 
        dir="rtl"
        style={{
            fontFamily: `'${fontFamily}', serif`,
            fontSize: `${fontSize}px`,
            fontWeight: fontWeight,
            lineHeight: `${lineHeight}px`,
            color: textColor,
            textAlign: 'right'
        }}
      >
        {lines.map((line, index) => {
            const hasOverride = manualOverrides[index] !== undefined;
            const segments = justifiedSegments[index] || [];
            const hasMultipleSegments = segments.length > 1;

            return (
                <div 
                    key={index}
                    onClick={() => setSelectedLineForEdit(index)}
                    onDoubleClick={() => setIsEditingIsolatedLine(true)}
                    className={`cursor-pointer transition-colors duration-200 ${selectedLineForEdit === index ? 'bg-blue-100 rounded-md' : 'bg-transparent'}`}
                    style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                >
                    {!hasOverride && hasMultipleSegments ? (
                        <>
                            {segments.map((segment, segIndex) => (
                                <React.Fragment key={segIndex}>
                                    <span style={{ color: segmentColors[segIndex] || textColor }}>
                                        {renderHighlights(segment)}
                                    </span>
                                    {showTabs && segIndex < segments.length - 1 && (
                                      <span 
                                        className="inline-block bg-purple-200 text-purple-700 text-xs align-middle mx-1 px-1 rounded opacity-75"
                                      >
                                        &lrm; &rarr; &lrm;
                                      </span>
                                    )}
                                    {segIndex < segments.length - 1 && ' '.repeat(tabSizes[segIndex] ?? 0)}
                                </React.Fragment>
                            ))}
                        </>
                    ) : (
                        renderHighlights(line)
                    )}
                </div>
            );
        })}
      </div>
    </div>
  );
};