import React from 'react';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { DistributionStyle, KashidaPlacementOptions } from '../types';
import { ResetIcon } from './icons/ResetIcon';
import { Tooltip } from './Tooltip';
import { QuestionMarkIcon } from './icons/QuestionMarkIcon';
import { KASHIDA } from '../constants';
import { UndoIcon } from './icons/UndoIcon';
import { RedoIcon } from './icons/RedoIcon';

interface ControlsPanelProps {
  inputText: string;
  onTextChange: (newText: string) => void;
  outputText: string[][];
  fontFamily: string;
  setFontFamily: Dispatch<SetStateAction<string>>;
  fontSize: number;
  setFontSize: Dispatch<SetStateAction<number>>;
  fontWeight: number;
  setFontWeight: Dispatch<SetStateAction<number>>;
  lineHeight: number;
  setLineHeight: Dispatch<SetStateAction<number>>;
  textColor: string;
  setTextColor: Dispatch<SetStateAction<string>>;
  tabSizes: number[];
  setTabSizes: Dispatch<SetStateAction<number[]>>;
  segmentColors: string[];
  setSegmentColors: Dispatch<SetStateAction<string[]>>;
  maxKashidasPerWord: number;
  setMaxKashidasPerWord: Dispatch<SetStateAction<number>>;
  distributionStyle: DistributionStyle;
  setDistributionStyle: Dispatch<SetStateAction<DistributionStyle>>;
  kashidaPlacement: KashidaPlacementOptions;
  setKashidaPlacement: Dispatch<SetStateAction<KashidaPlacementOptions>>;
  justifyAllLines: () => void;
  resetAll: () => void;
  referenceLineIndices: number[];
  setReferenceLineIndices: Dispatch<SetStateAction<number[]>>;
  manualOverrides: Record<number, number>;
  setManualOverrides: Dispatch<SetStateAction<Record<number, number>>>;
  selectedLineForEdit: number;
  setSelectedLineForEdit: Dispatch<SetStateAction<number>>;
  handleFontUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  loadAndApplyGoogleFont: (fontName: string) => void;
  loadFontFromUrl: (url: string) => void;
  removeExtraTabs: boolean;
  setRemoveExtraTabs: Dispatch<SetStateAction<boolean>>;
  isEditingIsolatedLine: boolean;
  setIsEditingIsolatedLine: Dispatch<SetStateAction<boolean>>;
  handleUndo: () => void;
  handleRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

// FIX: Replaced inline prop types with a dedicated interface for the Label component.
// This improves readability and resolves a series of TypeScript errors where the 'children'
// prop was incorrectly reported as missing.
interface LabelProps {
  htmlFor?: string;
  // FIX: Made the `children` prop optional to resolve multiple TypeScript errors.
  // The errors indicate the component is sometimes used without children.
  children?: React.ReactNode;
  className?: string;
}
const Label = ({ htmlFor, children, className = '' }: LabelProps) => (
  <label htmlFor={htmlFor} className={`block mb-2 text-sm font-medium text-gray-700 ${className}`}>{children}</label>
);

const FONT_SOURCES = [
  { id: 'google', name: 'Google Fonts', url: '' },
  { id: 'alfont', name: 'Alfont.com', url: 'https://alfont.com/font/search/' },
  { id: 'arbfonts', name: 'ArbFonts.com', url: 'https://arbfonts.com/search/' },
  { id: 'arfonts_net', name: 'Arfonts.net', url: 'https://www.arfonts.net/search/' },
];

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  inputText,
  onTextChange,
  outputText,
  fontFamily,
  setFontFamily,
  fontSize,
  setFontSize,
  fontWeight,
  setFontWeight,
  lineHeight,
  setLineHeight,
  textColor,
  setTextColor,
  tabSizes,
  setTabSizes,
  segmentColors,
  setSegmentColors,
  maxKashidasPerWord,
  setMaxKashidasPerWord,
  distributionStyle,
  setDistributionStyle,
  kashidaPlacement,
  setKashidaPlacement,
  justifyAllLines,
  resetAll,
  referenceLineIndices,
  setReferenceLineIndices,
  manualOverrides,
  setManualOverrides,
  selectedLineForEdit,
  setSelectedLineForEdit,
  handleFontUpload,
  loadAndApplyGoogleFont,
  loadFontFromUrl,
  removeExtraTabs,
  setRemoveExtraTabs,
  isEditingIsolatedLine,
  setIsEditingIsolatedLine,
  handleUndo,
  handleRedo,
  canUndo,
  canRedo,
}) => {
  const isSegmentMode = React.useMemo(() => inputText.includes('\t'), [inputText]);
  const [isolatedLineContent, setIsolatedLineContent] = React.useState('');
  const [fontInput, setFontInput] = React.useState('');
  const [fontSource, setFontSource] = React.useState('google');

  React.useEffect(() => {
    if (isEditingIsolatedLine) {
      const lines = inputText.split('\n');
      setIsolatedLineContent(lines[selectedLineForEdit] ?? '');
    }
  }, [isEditingIsolatedLine, selectedLineForEdit, inputText]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (isEditingIsolatedLine) {
      const newContent = e.target.value;
      // Prevent new lines in isolated mode to keep it a single line
      if (newContent.includes('\n')) return;

      setIsolatedLineContent(newContent);
      
      const allLines = inputText.split('\n');
      allLines[selectedLineForEdit] = newContent;
      onTextChange(allLines.join('\n'));
    } else {
      onTextChange(e.target.value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const { selectionStart, selectionEnd, value } = target;

      const newValue = 
        value.substring(0, selectionStart) + 
        '\t' + 
        value.substring(selectionEnd);

      if (isEditingIsolatedLine) {
        setIsolatedLineContent(newValue);
        const allLines = inputText.split('\n');
        allLines[selectedLineForEdit] = newValue;
        onTextChange(allLines.join('\n'));
      } else {
        onTextChange(newValue);
      }
      
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = selectionStart + 1;
      }, 0);
    }
  };
  
  const handleReferenceLineChange = (index: number, value: string) => {
    const newIndices = [...referenceLineIndices];
    const newIndexValue = parseInt(value, 10);

    if (isSegmentMode) {
        newIndices[index] = newIndexValue;
    } else {
        newIndices[0] = newIndexValue;
    }
    setReferenceLineIndices(newIndices);
  };

  const lineOptions = inputText.split('\n').map((line, index) => (
    <option key={index} value={index}>
      {`السطر ${index + 1}: ${line.substring(0, 30)}${line.length > 30 ? '...' : ''}`}
    </option>
  ));

  const handleManualKashidaChange = (value: number) => {
    const clampedValue = Math.max(0, Math.min(100, value));
    setManualOverrides(prev => ({
      ...prev,
      [selectedLineForEdit]: clampedValue
    }));
  };
  
  const handleTabSizeChange = (index: number, value: number) => {
    const newSizes = [...tabSizes];
    if (newSizes.length > index) {
      newSizes[index] = Math.max(0, Math.min(1000, value));
      setTabSizes(newSizes);
    }
  };
  
  const handleSegmentColorChange = (index: number, color: string) => {
    const newColors = [...segmentColors];
    newColors[index] = color;
    setSegmentColors(newColors);
  };

  const handleKashidaPlacementChange = (index: number) => {
    setKashidaPlacement(prev => {
        const newPlacement = [...prev];
        newPlacement[index] = !newPlacement[index];
        return newPlacement;
    });
  };

  const isUrlInput = React.useMemo(() => {
    const trimmed = fontInput.trim();
    if (!trimmed.startsWith('http')) return false;
    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }, [fontInput]);

  const handleFontSearch = () => {
    const query = fontInput.trim();
    if (!query) return;

    if (fontSource === 'google') {
      loadAndApplyGoogleFont(query);
    } else {
      const source = FONT_SOURCES.find(s => s.id === fontSource);
      if (source && source.url) {
        const searchUrl = `${source.url}${encodeURIComponent(query)}`;
        window.open(searchUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };
  
  const handleLoadUrlClick = () => {
    loadFontFromUrl(fontInput.trim());
    setFontInput('');
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isUrlInput) {
        handleLoadUrlClick();
      } else {
        handleFontSearch();
      }
    }
  };

  const displayedKashidaValue = React.useMemo(() => {
    const overrideValue = manualOverrides[selectedLineForEdit];
    if (overrideValue !== undefined) {
      return overrideValue;
    }

    const currentLineSegments = outputText[selectedLineForEdit] || [];
    const currentLineText = currentLineSegments.join(''); // Count kashidas across all segments
    const count = (currentLineText.match(new RegExp(KASHIDA, 'g')) || []).length;
    return count;
  }, [manualOverrides, selectedLineForEdit, outputText]);

  const kashidaPlacementLabels = [
    'في العمود الأول (قبل التاب 1)',
    'في العمود الثاني (بين التاب 1 و 2)',
    'في العمود الثالث (بين التاب 2 و 3)',
    'في العمود الرابع (بعد التاب 3)',
  ];

  return (
    <div className="p-6 bg-gray-50 border-l border-gray-200 h-full overflow-y-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">لوحة التحكم</h2>
      
      <div className="space-y-6">
        <div>
          {isEditingIsolatedLine ? (
            <div className="flex justify-between items-center mb-2">
              <Label htmlFor="text-input" className="mb-0">تعديل السطر {selectedLineForEdit + 1}</Label>
              <button
                onClick={() => setIsEditingIsolatedLine(false)}
                className="px-3 py-1 text-sm bg-gray-600 text-white font-semibold rounded-md shadow-sm hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
              >
                العودة للنص الكامل
              </button>
            </div>
          ) : (
            <Label htmlFor="text-input">النص الأصلي</Label>
          )}
          <textarea
            id="text-input"
            rows={isEditingIsolatedLine ? 4 : 10}
            className={`w-full p-3 border border-gray-300 rounded-md shadow-sm font-noto-naskh ${
              isEditingIsolatedLine
                ? 'editing-isolated-line focus:border-indigo-500'
                : 'focus:ring-indigo-500 focus:border-indigo-500'
            }`}
            dir="rtl"
            value={isEditingIsolatedLine ? isolatedLineContent : inputText}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="أدخل النص العربي هنا..."
          />
        </div>

        <div className="flex space-x-2 rtl:space-x-reverse">
          <button
            onClick={justifyAllLines}
            className="flex-1 px-4 py-2 bg-indigo-600 text-white font-semibold rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
          >
            مساواة كل الأسطر
          </button>
          <button
            onClick={handleUndo}
            disabled={!canUndo}
            className="p-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="تراجع"
          >
            <UndoIcon />
          </button>
          <button
            onClick={handleRedo}
            disabled={!canRedo}
            className="p-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="إعادة"
          >
            <RedoIcon />
          </button>
          <button
            onClick={resetAll}
            className="p-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors"
            title="إعادة ضبط"
          >
            <ResetIcon />
          </button>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">الإعدادات</h3>
          
          <div>
            <Label>السطر المرجعي</Label>
            {isSegmentMode ? (
              <div className="space-y-3 p-3 bg-gray-100 rounded-md border">
                <div>
                  <Label htmlFor="ref-col-0" className="text-xs mb-1">مرجع العمود 1 (قبل التاب الأول)</Label>
                  <select 
                    id="ref-col-0"
                    value={referenceLineIndices[0] ?? 0}
                    onChange={(e) => handleReferenceLineChange(0, e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md shadow-sm text-sm"
                  >
                    {lineOptions}
                  </select>
                </div>
                <div>
                  <Label htmlFor="ref-col-1" className="text-xs mb-1">مرجع العمود 2 (بين التاب الأول والثاني)</Label>
                  <select 
                    id="ref-col-1"
                    value={referenceLineIndices[1] ?? 0}
                    onChange={(e) => handleReferenceLineChange(1, e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md shadow-sm text-sm"
                  >
                    {lineOptions}
                  </select>
                </div>
                <div>
                  <Label htmlFor="ref-col-2" className="text-xs mb-1">مرجع العمود 3 (بين التاب الثاني والثالث)</Label>
                  <select 
                    id="ref-col-2"
                    value={referenceLineIndices[2] ?? 0}
                    onChange={(e) => handleReferenceLineChange(2, e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md shadow-sm text-sm"
                  >
                    {lineOptions}
                  </select>
                </div>
                 <div>
                  <Label htmlFor="ref-col-3" className="text-xs mb-1">مرجع العمود 4 (بعد التاب الثالث)</Label>
                  <select 
                    id="ref-col-3"
                    value={referenceLineIndices[3] ?? 0}
                    onChange={(e) => handleReferenceLineChange(3, e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-md shadow-sm text-sm"
                  >
                    {lineOptions}
                  </select>
                </div>
              </div>
            ) : (
              <select 
                id="reference-line"
                value={referenceLineIndices[0] ?? 0}
                onChange={(e) => handleReferenceLineChange(0, e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
              >
                {lineOptions}
              </select>
            )}
          </div>
          
          <div className="mt-4 p-3 bg-gray-100 rounded-md border">
            <div className="flex justify-between items-center mb-3">
              <Label className="mb-0">الخط</Label>
              <span className="text-sm font-semibold text-indigo-700 bg-indigo-100 px-2 py-1 rounded">{fontFamily}</span>
            </div>
            
            <div>
                <Label htmlFor="font-input">ابحث عن خط أو حمّله</Label>
                <div className="flex gap-2">
                    <input
                        id="font-input"
                        type="text"
                        value={fontInput}
                        onChange={(e) => setFontInput(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder="ابحث بالاسم أو الصق رابط الخط..."
                        className="flex-grow w-full p-2 border border-gray-300 rounded-md shadow-sm"
                        dir="ltr"
                    />
                    <button
                        onClick={isUrlInput ? handleLoadUrlClick : handleFontSearch}
                        className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none"
                    >
                        {isUrlInput ? 'تحميل' : 'بحث'}
                    </button>
                </div>
            </div>

            {!isUrlInput && fontInput.trim() !== '' && (
                <div className="mt-3">
                    <Label htmlFor="font-source-select">مصدر البحث:</Label>
                    <select
                        id="font-source-select"
                        value={fontSource}
                        onChange={(e) => setFontSource(e.target.value)}
                        className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
                    >
                        {FONT_SOURCES.map(source => (
                            <option key={source.id} value={source.id}>{source.name}</option>
                        ))}
                    </select>
                    {fontSource !== 'google' && (
                        <p className="mt-2 text-xs text-gray-600 bg-yellow-100 p-2 rounded-md">
                           سيتم فتح نافذة جديدة للبحث. بعد تحميل الخط، استخدم زر الرفع أدناه.
                        </p>
                    )}
                </div>
            )}
            
            <div className="mt-4 pt-4 border-t border-gray-200">
                <input 
                    type="file" 
                    id="font-upload" 
                    className="hidden" 
                    accept=".ttf,.otf,.woff,.woff2"
                    onChange={handleFontUpload} 
                />
                <label 
                    htmlFor="font-upload" 
                    className="block w-full text-center px-4 py-2 bg-gray-600 text-white font-semibold rounded-md shadow-sm hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors cursor-pointer"
                >
                    أو رفع خط مخصص (أو اسحبه وأفلته)
                </label>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            <div>
              <Label htmlFor="font-size">حجم الخط (px)</Label>
              <input
                type="number"
                id="font-size"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
                min="8"
                max="150"
              />
            </div>
             <div>
              <Label htmlFor="line-height">المسافة بين السطور (px)</Label>
              <input
                type="number"
                id="line-height"
                value={lineHeight}
                onChange={(e) => setLineHeight(Number(e.target.value))}
                className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
                min="8"
                max="250"
              />
            </div>
            <div>
              <Label htmlFor="font-weight">سماكة الخط</Label>
              <select
                id="font-weight"
                value={fontWeight}
                onChange={(e) => setFontWeight(Number(e.target.value))}
                className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
              >
                <option value="100">رفيع (100)</option>
                <option value="200">رفيع جداً (200)</option>
                <option value="300">خفيف (300)</option>
                <option value="400">عادي (400)</option>
                <option value="500">متوسط (500)</option>
                <option value="600">شبه عريض (600)</option>
                <option value="700">عريض (700)</option>
                <option value="800">عريض جداً (800)</option>
                <option value="900">أسود (900)</option>
              </select>
            </div>
            <div>
              <Label htmlFor="text-color">لون الخط</Label>
              <input
                type="color"
                id="text-color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="w-full h-10 p-1 border border-gray-300 rounded-md shadow-sm cursor-pointer"
                title="اختر لون الخط الأساسي"
              />
            </div>
          </div>
          
          {isSegmentMode && (
             <div className="mt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">تلوين الأعمدة</h4>
                <div className="p-3 bg-gray-100 rounded-md border grid grid-cols-4 gap-3">
                  <div className="text-center">
                    <Label htmlFor="color-0" className="text-xs mb-1">العمود 1</Label>
                    <input type="color" id="color-0" value={segmentColors[0]} onChange={(e) => handleSegmentColorChange(0, e.target.value)} className="w-full h-8 border-none cursor-pointer rounded-md"/>
                  </div>
                  <div className="text-center">
                    <Label htmlFor="color-1" className="text-xs mb-1">العمود 2</Label>
                    <input type="color" id="color-1" value={segmentColors[1]} onChange={(e) => handleSegmentColorChange(1, e.target.value)} className="w-full h-8 border-none cursor-pointer rounded-md"/>
                  </div>
                  <div className="text-center">
                    <Label htmlFor="color-2" className="text-xs mb-1">العمود 3</Label>
                    <input type="color" id="color-2" value={segmentColors[2]} onChange={(e) => handleSegmentColorChange(2, e.target.value)} className="w-full h-8 border-none cursor-pointer rounded-md"/>
                  </div>
                  <div className="text-center">
                    <Label htmlFor="color-3" className="text-xs mb-1">العمود 4</Label>
                    <input type="color" id="color-3" value={segmentColors[3]} onChange={(e) => handleSegmentColorChange(3, e.target.value)} className="w-full h-8 border-none cursor-pointer rounded-md"/>
                  </div>
                </div>
              </div>
          )}
          
          <div className="mt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">التحكم في طول التاب (مسافة)</h4>
            <div className="space-y-4 p-3 bg-gray-100 rounded-md border">
              <div>
                <Label htmlFor="tab-stop-0" className="mb-1">التاب الأول</Label>
                <div className="flex items-center gap-4 rtl:flex-row-reverse">
                  <input
                    type="number"
                    id="tab-stop-0"
                    value={tabSizes[0] ?? 0}
                    onChange={(e) => handleTabSizeChange(0, Number(e.target.value))}
                    className="w-20 p-2 border border-gray-300 rounded-md shadow-sm text-center"
                    min="0"
                    max="1000"
                    aria-label="حجم التاب الأول"
                  />
                  <input
                    type="range"
                    id="tab-stop-0-slider"
                    min="0"
                    max="1000"
                    value={tabSizes[0] ?? 0}
                    onChange={(e) => handleTabSizeChange(0, Number(e.target.value))}
                    className="flex-grow w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                    aria-label="شريط تمرير حجم التاب الأول"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="tab-stop-1" className="mb-1">التاب الثاني</Label>
                <div className="flex items-center gap-4 rtl:flex-row-reverse">
                  <input
                    type="number"
                    id="tab-stop-1"
                    value={tabSizes[1] ?? 0}
                    onChange={(e) => handleTabSizeChange(1, Number(e.target.value))}
                    className="w-20 p-2 border border-gray-300 rounded-md shadow-sm text-center"
                    min="0"
                    max="1000"
                    aria-label="حجم التاب الثاني"
                  />
                  <input
                    type="range"
                    id="tab-stop-1-slider"
                    min="0"
                    max="1000"
                    value={tabSizes[1] ?? 0}
                    onChange={(e) => handleTabSizeChange(1, Number(e.target.value))}
                    className="flex-grow w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                    aria-label="شريط تمرير حجم التاب الثاني"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="tab-stop-2" className="mb-1">التاب الثالث</Label>
                <div className="flex items-center gap-4 rtl:flex-row-reverse">
                  <input
                    type="number"
                    id="tab-stop-2"
                    value={tabSizes[2] ?? 0}
                    onChange={(e) => handleTabSizeChange(2, Number(e.target.value))}
                    className="w-20 p-2 border border-gray-300 rounded-md shadow-sm text-center"
                    min="0"
                    max="1000"
                    aria-label="حجم التاب الثالث"
                  />
                  <input
                    type="range"
                    id="tab-stop-2-slider"
                    min="0"
                    max="1000"
                    value={tabSizes[2] ?? 0}
                    onChange={(e) => handleTabSizeChange(2, Number(e.target.value))}
                    className="flex-grow w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                    aria-label="شريط تمرير حجم التاب الثالث"
                  />
                </div>
              </div>
              <div className="flex items-center pt-2 border-t border-gray-200">
                <input
                  type="checkbox"
                  id="remove-extra-tabs"
                  checked={removeExtraTabs}
                  onChange={(e) => setRemoveExtraTabs(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
                <label htmlFor="remove-extra-tabs" className="mr-2 rtl:ml-2 text-sm text-gray-700">
                  حذف التابات الزائدة عن المحدد
                </label>
                <Tooltip text="عند تفعيله، سيتم حذف أي علامة تاب في السطر تتجاوز عدد حقول التحكم المتاحة.">
                    <span className="cursor-help mr-auto rtl:ml-auto">
                        <QuestionMarkIcon />
                    </span>
                </Tooltip>
              </div>
            </div>
          </div>
          
          <div className="mt-4 p-3 bg-gray-100 rounded-md border">
            <Label className="mb-3">مواضع تطبيق الكاشيدة (للأسطر المجدولة)</Label>
            <div className="space-y-2">
                {kashidaPlacement.map((isChecked, index) => (
                  <div className="flex items-center" key={index}>
                    <input
                      type="checkbox"
                      id={`kashida-placement-${index}`}
                      checked={isChecked}
                      onChange={() => handleKashidaPlacementChange(index)}
                      className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                    />
                    <label htmlFor={`kashida-placement-${index}`} className="mr-2 rtl:ml-2 text-sm text-gray-700">
                      {kashidaPlacementLabels[index]}
                    </label>
                  </div>
                ))}
            </div>
          </div>


          <div className="mt-4">
            <div className="flex items-center gap-2 mb-2">
                <label htmlFor="max-kashidas" className="text-sm font-medium text-gray-700">
                  أقصى عدد كاشيدات لكل كلمة
                </label>
                <Tooltip text="الكاشيدة (ـ) هي حرف تطويل يُستخدم في الخط العربي لضبط طول الكلمات والأسطر، مما يساعد على تحقيق محاذاة متساوية وجذابة بصريًا.">
                    <span className="cursor-help">
                        <QuestionMarkIcon />
                    </span>
                </Tooltip>
            </div>
            <input
              type="range"
              id="max-kashidas"
              min="1"
              max="300"
              value={maxKashidasPerWord}
              onChange={(e) => setMaxKashidasPerWord(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="text-center text-sm text-gray-500 mt-1">{maxKashidasPerWord}</div>
          </div>
          
          <div className="mt-4">
            <div className="flex items-center gap-2 mb-2">
              <label htmlFor="dist-style" className="text-sm font-medium text-gray-700">
                أسلوب توزيع الكاشيدة
              </label>
              <Tooltip text="يحدد كيفية توزيع الكاشيدات على طول السطر. 'متساوي' يوزعها بالتساوي، 'أولوية لليمين' يبدأ من نهاية السطر، 'أولوية لليسار' يبدأ من بداية السطر، و 'ذكي متوازن' يركز على وسط السطر لتحقيق توازن بصري أفضل.">
                <span className="cursor-help">
                  <QuestionMarkIcon />
                </span>
              </Tooltip>
            </div>
            <select
              id="dist-style"
              value={distributionStyle}
              onChange={(e) => setDistributionStyle(e.target.value as DistributionStyle)}
              className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
            >
              {Object.values(DistributionStyle).map(style => (
                <option key={style} value={style}>{style}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">تعديل يدوي للسطر</h3>

          <div>
            <Label htmlFor="manual-line-select">اختر السطر للتعديل</Label>
            <select 
              id="manual-line-select"
              value={selectedLineForEdit}
              onChange={(e) => setSelectedLineForEdit(parseInt(e.target.value, 10))}
              className="w-full p-2 border border-gray-300 rounded-md shadow-sm"
            >
              {lineOptions}
            </select>
          </div>

          <div className="mt-4">
            <Label htmlFor="manual-kashidas">عدد الكاشيدات اليدوي</Label>
            <div className="flex items-center gap-4 rtl:flex-row-reverse">
              <input
                type="number"
                id="manual-kashidas"
                min="0"
                max="100"
                value={displayedKashidaValue}
                onChange={(e) => handleManualKashidaChange(Number(e.target.value))}
                className="w-24 p-2 border border-gray-300 rounded-md shadow-sm text-center"
              />
              <input
                type="range"
                id="manual-kidas-slider"
                min="0"
                max="100"
                value={displayedKashidaValue}
                onChange={(e) => handleManualKashidaChange(Number(e.target.value))}
                className="flex-grow w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              onClick={() => {
                setManualOverrides(prev => {
                  const newOverrides = {...prev};
                  delete newOverrides[selectedLineForEdit];
                  return newOverrides;
                });
              }}
              className="w-full px-4 py-2 bg-gray-600 text-white font-semibold rounded-md shadow-sm hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
            >
              إلغاء التعديل اليدوي لهذا السطر
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
