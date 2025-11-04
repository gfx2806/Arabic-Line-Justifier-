import React, { useState, useEffect, useCallback, useMemo, ChangeEvent, useRef } from 'react';
import { ControlsPanel } from './components/ControlsPanel';
import { PreviewPanel } from './components/PreviewPanel';
import { useTextMeasurement } from './hooks/useTextMeasurement';
import { justifyLine, applyKashidas } from './services/justificationService';
import { DistributionStyle, JustificationOptions, KashidaPlacementOptions } from './types';
import { DEBOUNCE_DELAY } from './constants';
import { DropZoneOverlay } from './components/DropZoneOverlay';

const initialText = "الاسم الأول\tالاسم الأخير\tالبلد\tالعمر\nأحمد\tعلي\tمصر\t٢٥\nفاطمة\tمحمد\tالسعودية\t٣٠\nهذا سطر عادي سيتم ضبطه بالكاشيدة.\nوهذا سطر آخر سيتم مساواته أيضاً.";

type CustomFont = {
  name: string;
  url: string;
  styleElement: HTMLStyleElement;
};

const INITIAL_FONT_SIZE = 24;

function App() {
  const [inputText, setInputText] = useState<string>(initialText);
  const [history, setHistory] = useState<string[]>([initialText]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [outputText, setOutputText] = useState<string[]>(initialText.split('\n'));
  const [justifiedSegments, setJustifiedSegments] = useState<string[][]>(initialText.split('\n').map(l => l.split('\t')));
  const [referenceLineIndices, setReferenceLineIndices] = useState<number[]>([0, 0, 0, 0]);
  const [fontFamily, setFontFamily] = useState<string>('Noto Naskh Arabic');
  const [fontSize, setFontSize] = useState<number>(INITIAL_FONT_SIZE);
  const [fontWeight, setFontWeight] = useState<number>(400);
  const [lineHeight, setLineHeight] = useState<number>(Math.round(INITIAL_FONT_SIZE * 1.2));
  const [textColor, setTextColor] = useState<string>('#000000');
  const [tabSizes, setTabSizes] = useState<number[]>([12, 8, 8]);
  const [segmentColors, setSegmentColors] = useState<string[]>(['#333333', '#0055A4', '#EF4135', '#2E8B57']);
  const [maxKashidasPerWord, setMaxKashidasPerWord] = useState<number>(300);
  const [distributionStyle, setDistributionStyle] = useState<DistributionStyle>(DistributionStyle.RIGHT_PRIORITY);
  const [kashidaPlacement, setKashidaPlacement] = useState<KashidaPlacementOptions>([true, true, true, true]);
  const [manualOverrides, setManualOverrides] = useState<Record<number, number>>({});
  const [selectedLineForEdit, setSelectedLineForEdit] = useState<number>(0);
  const [customFont, setCustomFont] = useState<CustomFont | null>(null);
  const [removeExtraTabs, setRemoveExtraTabs] = useState<boolean>(false);
  const [dynamicFontLink, setDynamicFontLink] = useState<HTMLLinkElement | null>(null);
  const [isEditingIsolatedLine, setIsEditingIsolatedLine] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragCounter = useRef(0);

  const measureText = useTextMeasurement(fontFamily, fontSize, fontWeight);
  
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const updateTextAndHistory = (newText: string) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newText);
    
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setInputText(newText);
  };
  
  const handleUndo = () => {
    if (canUndo) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setInputText(history[newIndex]);
    }
  };

  const handleRedo = () => {
    if (canRedo) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setInputText(history[newIndex]);
    }
  };

  const justificationOptions: Omit<JustificationOptions, 'tabbedLineSegments' | 'tabSizes'> = useMemo(() => ({
    fontFamily,
    fontSize,
    fontWeight,
    maxKashidasPerWord,
    distributionStyle,
    kashidaPlacement,
    useWordSpacing: false,
  }), [fontFamily, fontSize, fontWeight, maxKashidasPerWord, distributionStyle, kashidaPlacement]);

  const preProcessLine = useCallback((line: string): string => {
      if (!line.includes('\t')) return line;

      const segments = line.split('\t');
      let rebuiltLine = segments[0] || '';
      const maxTabsToProcess = removeExtraTabs ? tabSizes.length : segments.length - 1;

      for (let i = 1; i < segments.length; i++) {
          if (i <= maxTabsToProcess) {
              const tabSize = tabSizes[i - 1] ?? tabSizes[tabSizes.length - 1] ?? 0;
              rebuiltLine += ' '.repeat(Math.max(0, tabSize));
          }
          rebuiltLine += segments[i] || '';
      }
      return rebuiltLine;
  }, [tabSizes, removeExtraTabs]);


  const runJustification = useCallback(() => {
    const originalLines = inputText.split('\n');
    const isSegmentMode = originalLines.some(line => line.includes('\t'));
    let finalJustifiedSegments: string[][] = [];

    if (isSegmentMode) {
      const segmentedLines = originalLines.map(line => line.split('\t'));
      const numLines = segmentedLines.length;
      const maxCols = Math.max(0, ...segmentedLines.map(s => s.length));
      
      const justifiedSegmentedLines = segmentedLines.map(row => [...row]);

      for (let col = 0; col < maxCols; col++) {
        let refIndexForCol = -1;
        let refWidthForCol = -1;
        
        const userRefIndexForCol = referenceLineIndices[col] ?? referenceLineIndices[referenceLineIndices.length - 1] ?? 0;
        const userRefSegment = segmentedLines[userRefIndexForCol]?.[col];
        
        if (userRefSegment && userRefSegment.trim()) {
            refIndexForCol = userRefIndexForCol;
            refWidthForCol = measureText(userRefSegment);
        } else {
            segmentedLines.forEach((segments, rowIndex) => {
                const segment = segments[col];
                if (segment && segment.trim()) {
                    const width = measureText(segment);
                    if (width > refWidthForCol) {
                        refWidthForCol = width;
                        refIndexForCol = rowIndex;
                    }
                }
            });
        }
        
        if (refIndexForCol === -1) continue;

        for (let row = 0; row < numLines; row++) {
            const segment = segmentedLines[row][col];
            if (segment === undefined || row === refIndexForCol || !segment.trim()) {
                continue;
            }
            const segmentOptions: JustificationOptions = { ...justificationOptions };
            justifiedSegmentedLines[row][col] = justifyLine(segment, refWidthForCol, measureText, segmentOptions);
        }
      }
      finalJustifiedSegments = justifiedSegmentedLines;

    } else {
      const userSelectedRefIndex = Math.max(0, Math.min(referenceLineIndices[0], originalLines.length - 1));
      let effectiveRefIndex = userSelectedRefIndex;
      
      if (!(originalLines[userSelectedRefIndex] || '').trim()) {
          effectiveRefIndex = originalLines.reduce((longestIndex, currentLine, currentIndex, arr) => {
              const currentWidth = measureText(currentLine);
              const longestWidth = measureText(arr[longestIndex]);
              return currentWidth > longestWidth ? currentIndex : longestIndex;
          }, 0);
      }

      const targetWidth = measureText(originalLines[effectiveRefIndex] || '');
      
      finalJustifiedSegments = originalLines.map((line, index) => {
          if (index === effectiveRefIndex || !line.trim() || targetWidth === 0) {
              return [line];
          }
          return [justifyLine(line, targetWidth, measureText, justificationOptions)];
      });
    }

    setJustifiedSegments(finalJustifiedSegments);

    const finalLines = originalLines.map((originalLine, index) => {
      const overrideCount = manualOverrides[index];
      if (overrideCount !== undefined) {
          const lineWithSpaces = preProcessLine(originalLine);
          const currentOptions: JustificationOptions = { ...justificationOptions };
          if (originalLine.includes('\t')) {
              currentOptions.tabbedLineSegments = originalLine.split('\t');
              currentOptions.tabSizes = tabSizes;
          }
          return applyKashidas(lineWithSpaces, overrideCount, currentOptions);
      }
      
      const segments = finalJustifiedSegments[index];
      if (!segments) return originalLine;

      let rebuiltLine = segments[0] || '';
      const maxTabsToProcess = removeExtraTabs ? tabSizes.length : segments.length - 1;

      for (let i = 1; i < segments.length; i++) {
          if (i <= maxTabsToProcess) {
              const tabSize = tabSizes[i - 1] ?? tabSizes[tabSizes.length - 1] ?? 0;
              rebuiltLine += ' '.repeat(Math.max(0, tabSize));
          }
          rebuiltLine += (segments[i] || '');
      }
      return rebuiltLine;
    });
    setOutputText(finalLines);
    
  }, [
    inputText,
    referenceLineIndices,
    measureText,
    justificationOptions,
    manualOverrides,
    tabSizes,
    removeExtraTabs,
    preProcessLine,
  ]);


  useEffect(() => {
    const handler = setTimeout(() => {
      runJustification();
    }, DEBOUNCE_DELAY);

    return () => {
      clearTimeout(handler);
    };
  }, [runJustification]);

  const loadAndApplyGoogleFont = async (fontNameToLoad: string) => {
    const fontName = fontNameToLoad.trim();
    if (!fontName) return;

    if (['Amiri', 'Noto Naskh Arabic'].includes(fontName) || (customFont && customFont.name === fontName)) {
      setFontFamily(fontName);
      return;
    }

    if (fontName === fontFamily && dynamicFontLink) {
        return;
    }

    if (dynamicFontLink) {
      document.head.removeChild(dynamicFontLink);
      setDynamicFontLink(null);
    }

    const formattedFontName = fontName.replace(/ /g, '+');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${formattedFontName}:wght@100;200;300;400;500;600;700;800;900&display=swap`;
    
    const previousFont = fontFamily;

    const fontPromise = new Promise((resolve, reject) => {
        link.onload = resolve;
        link.onerror = reject;
    });

    document.head.appendChild(link);

    try {
        await fontPromise;
        setDynamicFontLink(link);
        setFontFamily(fontName);
    } catch (error) {
        console.error(`Failed to load font "${fontName}".`);
        document.head.removeChild(link);
        setFontFamily(previousFont);
        alert(`لم يتم العثور على الخط "${fontName}" في Google Fonts. جرب البحث عنه في مصادر أخرى مثل Alfont أو ArbFonts.`);
    }
  };

  const processFontFile = (file: File) => {
    if (!file) return;

    const acceptedMimeTypes = [ 'font/ttf', 'font/otf', 'font/woff', 'font/woff2', 'application/x-font-truetype', 'application/x-font-opentype', 'application/font-woff', 'application/font-woff2' ];
    const acceptedExtensions = ['.ttf', '.otf', '.woff', '.woff2'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!acceptedMimeTypes.includes(file.type) && !acceptedExtensions.includes(fileExtension)) {
        alert('ملف غير صالح. الرجاء إفلات ملف خط من نوع TTF, OTF, WOFF, أو WOFF2.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const fontUrl = e.target?.result as string;
      if (!fontUrl) return;

      if (customFont) {
        document.head.removeChild(customFont.styleElement);
      }
      if (dynamicFontLink) {
        document.head.removeChild(dynamicFontLink);
        setDynamicFontLink(null);
      }

      const fontName = file.name.split('.').slice(0, -1).join('.');
      const style = document.createElement('style');
      style.textContent = `
        @font-face {
          font-family: "${fontName}";
          src: url(${fontUrl});
        }
      `;
      document.head.appendChild(style);

      setCustomFont({ name: fontName, url: fontUrl, styleElement: style });
      setFontFamily(fontName);
    };
    reader.readAsDataURL(file);
  };

  const loadFontFromUrl = async (url: string) => {
      const trimmedUrl = url.trim();
      if (!trimmedUrl) {
          alert('الرجاء إدخال رابط الخط.');
          return;
      }

      let urlObject;
      try {
          urlObject = new URL(trimmedUrl);
      } catch (error) {
          alert('الرابط الذي تم إدخاله غير صالح.');
          return;
      }
      
      const validExtensions = ['.ttf', '.otf', '.woff', '.woff2'];
      const pathname = urlObject.pathname;
      const hasValidExtension = validExtensions.some(ext => pathname.toLowerCase().endsWith(ext));

      if (!hasValidExtension) {
          alert(
              'الرابط غير صالح. يجب أن يكون رابطًا مباشرًا لملف الخط (ينتهي بـ .ttf, .otf, .woff, or .woff2).\n\n' +
              'الروابط من صفحات عرض الخطوط (مثل alfont.com) لا تعمل مباشرة. يجب تحميل الخط من تلك المواقع ثم رفعه باستخدام زر "رفع خط مخصص".'
          );
          return;
      }

      try {
          // Use a HEAD request to check if the URL is accessible without downloading the whole file
          const response = await fetch(trimmedUrl, { method: 'HEAD' });
          if (!response.ok) {
              alert(`فشل تحميل الخط من الرابط. الحالة: ${response.status} ${response.statusText}`);
              return;
          }
      } catch (error) {
          console.error('Error fetching font URL:', error);
          alert('حدث خطأ عند محاولة الوصول إلى رابط الخط. قد تكون هناك مشكلة في الشبكة أو CORS.');
          return;
      }

      if (customFont) {
          document.head.removeChild(customFont.styleElement);
      }
      if (dynamicFontLink) {
          document.head.removeChild(dynamicFontLink);
          setDynamicFontLink(null);
      }

      const fontName = pathname.split('/').pop()?.split('.').slice(0, -1).join('.') || `custom-font-${Date.now()}`;
      const style = document.createElement('style');
      style.textContent = `
        @font-face {
          font-family: "${fontName}";
          src: url("${trimmedUrl}");
        }
      `;
      document.head.appendChild(style);

      setCustomFont({ name: fontName, url: trimmedUrl, styleElement: style });
      setFontFamily(fontName);
  };

  const handleFontUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFontFile(file);
    }
    event.target.value = '';
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounter.current++;
      if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
          setIsDragging(true);
      }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounter.current--;
      if (dragCounter.current === 0) {
          setIsDragging(false);
      }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      dragCounter.current = 0;
      
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          processFontFile(e.dataTransfer.files[0]);
          e.dataTransfer.clearData();
      }
  };

  const resetAll = () => {
    setInputText(initialText);
    setHistory([initialText]);
    setHistoryIndex(0);
    const initialLines = initialText.split('\n');
    setOutputText(initialLines);
    setJustifiedSegments(initialLines.map(l => l.split('\t')));
    setReferenceLineIndices([0, 0, 0, 0]);
    setFontFamily('Noto Naskh Arabic');
    setFontSize(INITIAL_FONT_SIZE);
    setFontWeight(400);
    setLineHeight(Math.round(INITIAL_FONT_SIZE * 1.2));
    setTextColor('#000000');
    setTabSizes([12, 8, 8]);
    setSegmentColors(['#333333', '#0055A4', '#EF4135', '#2E8B57']);
    setMaxKashidasPerWord(300);
    setDistributionStyle(DistributionStyle.RIGHT_PRIORITY);
    setKashidaPlacement([true, true, true, true]);
    setManualOverrides({});
    setSelectedLineForEdit(0);
    setRemoveExtraTabs(false);
    setIsEditingIsolatedLine(false);
    if (customFont) {
      document.head.removeChild(customFont.styleElement);
      setCustomFont(null);
    }
    if (dynamicFontLink) {
      document.head.removeChild(dynamicFontLink);
      setDynamicFontLink(null);
    }
  };
  
  return (
    <div 
      className="h-screen w-screen bg-gray-100 flex flex-col relative" 
      dir="rtl"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {isDragging && <DropZoneOverlay />}
      <header className="w-full bg-white shadow-md p-4 border-b shrink-0">
        <h1 className="text-3xl font-bold text-gray-900 text-center">الحٌس لتساوي الأسطر — Arabic Line Justifier</h1>
      </header>
      <main className="flex-grow flex flex-col md:flex-row overflow-hidden">
        <div className="w-full md:w-1/2 lg:w-1/3 xl:w-1/4 h-1/2 md:h-full">
            <ControlsPanel
                inputText={inputText}
                onTextChange={updateTextAndHistory}
                outputText={justifiedSegments}
                fontFamily={fontFamily}
                setFontFamily={setFontFamily}
                fontSize={fontSize}
                setFontSize={setFontSize}
                fontWeight={fontWeight}
                setFontWeight={setFontWeight}
                lineHeight={lineHeight}
                setLineHeight={setLineHeight}
                textColor={textColor}
                setTextColor={setTextColor}
                tabSizes={tabSizes}
                setTabSizes={setTabSizes}
                segmentColors={segmentColors}
                setSegmentColors={setSegmentColors}
                maxKashidasPerWord={maxKashidasPerWord}
                setMaxKashidasPerWord={setMaxKashidasPerWord}
                distributionStyle={distributionStyle}
                setDistributionStyle={setDistributionStyle}
                kashidaPlacement={kashidaPlacement}
                setKashidaPlacement={setKashidaPlacement}
                justifyAllLines={runJustification}
                resetAll={resetAll}
                referenceLineIndices={referenceLineIndices}
                setReferenceLineIndices={setReferenceLineIndices}
                manualOverrides={manualOverrides}
                setManualOverrides={setManualOverrides}
                selectedLineForEdit={selectedLineForEdit}
                setSelectedLineForEdit={setSelectedLineForEdit}
                handleFontUpload={handleFontUpload}
                loadAndApplyGoogleFont={loadAndApplyGoogleFont}
                loadFontFromUrl={loadFontFromUrl}
                removeExtraTabs={removeExtraTabs}
                setRemoveExtraTabs={setRemoveExtraTabs}
                isEditingIsolatedLine={isEditingIsolatedLine}
                setIsEditingIsolatedLine={setIsEditingIsolatedLine}
                handleUndo={handleUndo}
                handleRedo={handleRedo}
                canUndo={canUndo}
                canRedo={canRedo}
            />
        </div>
        <div className="w-full md:w-1/2 lg:w-2/3 xl:w-3/4 bg-gray-200 h-1/2 md:h-full">
            <PreviewPanel
                lines={outputText}
                justifiedSegments={justifiedSegments}
                fontFamily={fontFamily}
                fontSize={fontSize}
                fontWeight={fontWeight}
                lineHeight={lineHeight}
                textColor={textColor}
                selectedLineForEdit={selectedLineForEdit}
                setSelectedLineForEdit={setSelectedLineForEdit}
                customFont={customFont}
                segmentColors={segmentColors}
                tabSizes={tabSizes}
                manualOverrides={manualOverrides}
                setIsEditingIsolatedLine={setIsEditingIsolatedLine}
            />
        </div>
      </main>
    </div>
  );
}

export default App;
