import { KASHIDA, NON_CONNECTING_CHARS, DIACRITICS_REGEX } from '../constants';
import { DistributionStyle, JustificationOptions } from '../types';

type InsertionPoint = {
  lineIndex: number;
  wordIndex: number;
  charIndexInWord: number;
  absoluteCharIndex: number;
};

const isDigit = (char: string) => /[0-9\u0660-\u0669]/.test(char);

// Find valid spots for Kashida insertion in a single word
const getWordInsertionPoints = (word: string): number[] => {
  const points: number[] = [];
  const chars = word.split('');

  // Helper to find the next *base* Arabic letter, skipping diacritics
  const findNextLetterInfo = (startIndex: number): { char: string; index: number } | null => {
    for (let i = startIndex; i < chars.length; i++) {
      const char = chars[i];
      // A base letter is an Arabic character but not a diacritic
      if (char.match(/[\u0600-\u06FF]/) && !char.match(DIACRITICS_REGEX)) {
        return { char, index: i };
      }
    }
    return null;
  };

  for (let i = 0; i < chars.length; i++) {
    const currentChar = chars[i];

    // We only want to evaluate insertion points *after* a base letter
    if (!currentChar.match(/[\u0600-\u06FF]/) || currentChar.match(DIACRITICS_REGEX)) {
      continue;
    }

    const nextLetterInfo = findNextLetterInfo(i + 1);

    // If there's no next letter, we can't connect to anything
    if (!nextLetterInfo) {
      break;
    }
    
    const nextChar = nextLetterInfo.char;

    // Rule: Do not insert between Lam and Alif to preserve the "لا" ligature.
    if (currentChar === 'ل' && ['ا', 'أ', 'إ', 'آ'].includes(nextChar)) {
      continue;
    }

    // Rule: Do not insert kashida next to a digit.
    if (isDigit(currentChar) || isDigit(nextChar)) {
      continue;
    }
    
    // The main rule: The current character must be a connecting character.
    if (!NON_CONNECTING_CHARS.has(currentChar)) {
      // The insertion point is right after the current character's index in the original string.
      points.push(i + 1);
    }
  }
  return points;
};


// New helper function to get all valid insertion points and filter them based on placement options
const getFilteredInsertionPoints = (
  line: string, // This is the processed line with tabs replaced by spaces
  options: JustificationOptions
): { wordIndex: number; charIndex: number }[] => {
  const words = line.split(' ');
  const allPoints: { wordIndex: number; charIndex: number; absoluteIndex: number }[] = [];
  let characterOffset = 0;

  words.forEach((word, wordIndex) => {
    getWordInsertionPoints(word).forEach(charIndex => {
      allPoints.push({
        wordIndex,
        charIndex,
        absoluteIndex: characterOffset + charIndex,
      });
    });
    characterOffset += word.length + 1; // +1 for the space
  });

  const { kashidaPlacement, tabbedLineSegments, tabSizes } = options;
  // Only filter if this is a tabbed line with placement options
  if (!kashidaPlacement || !tabbedLineSegments || !tabSizes || tabbedLineSegments.length <= 1) {
    return allPoints.map(({ wordIndex, charIndex }) => ({ wordIndex, charIndex }));
  }

  // Calculate segment ranges based on the original segments and tab sizes
  const ranges: {start: number, end: number, placementIndex: number}[] = [];
  let currentIndex = 0;

  // Segment 1 (before 1st tab)
  if (tabbedLineSegments[0] !== undefined) {
      ranges.push({ start: 0, end: tabbedLineSegments[0].length, placementIndex: 0 });
      currentIndex += tabbedLineSegments[0].length + (tabSizes[0] ?? 0);
  }

  // Segment 2 (between 1st and 2nd tab)
  if (tabbedLineSegments[1] !== undefined) {
      ranges.push({ start: currentIndex, end: currentIndex + tabbedLineSegments[1].length, placementIndex: 1 });
      currentIndex += tabbedLineSegments[1].length + (tabSizes[1] ?? 0);
  }

  // Segment 3 (between 2nd and 3rd tab)
  if (tabbedLineSegments[2] !== undefined) {
      ranges.push({ start: currentIndex, end: currentIndex + tabbedLineSegments[2].length, placementIndex: 2 });
      currentIndex += tabbedLineSegments[2].length + (tabSizes[2] ?? 0);
  }
  
  // Segment 4 (after 3rd tab)
  if (tabbedLineSegments[3] !== undefined) {
      ranges.push({ start: currentIndex, end: line.length, placementIndex: 3 });
  }

  const filteredPoints = allPoints.filter(point => {
    const { absoluteIndex } = point;
    for (const range of ranges) {
        if (absoluteIndex >= range.start && absoluteIndex < range.end) {
            return kashidaPlacement[range.placementIndex];
        }
    }
    return false; // Point is not in any of the specified text segments
  });

  return filteredPoints.map(({ wordIndex, charIndex }) => ({ wordIndex, charIndex }));
};


// New function to apply a specific number of kashidas
export const applyKashidas = (
  line: string,
  kashidaCount: number, // Total desired count
  options: JustificationOptions
): string => {
  let currentLine = line;
  const existingKashidas = (currentLine.match(new RegExp(KASHIDA, 'g')) || []).length;
  let kashidasToProcess = kashidaCount - existingKashidas;

  if (kashidasToProcess === 0) {
    return currentLine;
  }

  // REMOVE kashidas if the target count is lower
  if (kashidasToProcess < 0) {
    let kashidasToRemove = Math.abs(kashidasToProcess);
    while (kashidasToRemove > 0) {
      const lastIndex = currentLine.lastIndexOf(KASHIDA);
      if (lastIndex === -1) {
        break; // No more kashidas to remove
      }
      currentLine = currentLine.substring(0, lastIndex) + currentLine.substring(lastIndex + 1);
      kashidasToRemove--;
    }
    return currentLine;
  }
  
  // ADD kashidas if the target count is higher
  const words = currentLine.split(' ');
  const insertionPoints = getFilteredInsertionPoints(currentLine, options);

  if (insertionPoints.length === 0) {
    return currentLine;
  }

  // Apply distribution style
  if (options.distributionStyle === DistributionStyle.RIGHT_PRIORITY) {
    insertionPoints.reverse();
  } else if (options.distributionStyle === DistributionStyle.BALANCED) {
    insertionPoints.sort((a, b) => Math.abs(a.wordIndex - words.length / 2) - Math.abs(b.wordIndex - words.length / 2));
  }
  
  let pointIndex = 0;
  // Account for existing kashidas to respect maxKashidasPerWord
  const kashidasInWord = words.map(word => (word.match(new RegExp(KASHIDA, 'g')) || []).length);
  
  for (let i = 0; i < kashidasToProcess; i++) {
    let attempts = 0;
    while (attempts < insertionPoints.length) {
      const { wordIndex, charIndex } = insertionPoints[pointIndex];
      
      if (kashidasInWord[wordIndex] < options.maxKashidasPerWord) {
        const wordToModify = words[wordIndex];
        words[wordIndex] = wordToModify.slice(0, charIndex) + KASHIDA + wordToModify.slice(charIndex);
        
        // Adjust subsequent insertion points in the same word
        for(let j = 0; j < insertionPoints.length; j++) {
            if (insertionPoints[j].wordIndex === wordIndex && insertionPoints[j].charIndex >= charIndex) {
                insertionPoints[j].charIndex++;
            }
        }
        
        kashidasInWord[wordIndex]++;
        pointIndex = (pointIndex + 1) % insertionPoints.length;
        break; // kashida added, exit inner while loop
      }
      
      // If we can't add to this point, try the next one
      pointIndex = (pointIndex + 1) % insertionPoints.length;
      attempts++;
    }
    // If we've looped through all points and couldn't add a kashida, we're full
    if (attempts >= insertionPoints.length) {
      break;
    }
  }

  return words.join(' ');
};

export const justifyText = (
  lines: string[],
  referenceLineIndex: number,
  measureText: (text: string) => number,
  options: JustificationOptions
): string[] => {
  if (lines.length <= 1 || referenceLineIndex >= lines.length) {
    return lines;
  }

  const referenceLine = lines[referenceLineIndex];
  if (!referenceLine.trim()) return lines;

  const targetWidth = measureText(referenceLine);

  return lines.map((line, index) => {
    if (index === referenceLineIndex || !line.trim()) {
      return line;
    }
    return justifyLine(line, targetWidth, measureText, options);
  });
};

export const justifyLine = (
  line: string,
  targetWidth: number,
  measureText: (text: string) => number,
  options: JustificationOptions
): string => {
  let currentLine = line;
  let currentWidth = measureText(currentLine);
  
  if (currentWidth >= targetWidth) {
    return line;
  }

  const words = currentLine.split(' ');
  const insertionPoints = getFilteredInsertionPoints(currentLine, options);

  if (insertionPoints.length === 0) {
    if (options.useWordSpacing) {
       return justifyWithSpacing(line, targetWidth, measureText);
    }
    return line;
  }

  // Apply distribution style
  if (options.distributionStyle === DistributionStyle.RIGHT_PRIORITY) {
    insertionPoints.reverse();
  } else if (options.distributionStyle === DistributionStyle.BALANCED) {
    insertionPoints.sort((a, b) => Math.abs(a.wordIndex - words.length / 2) - Math.abs(b.wordIndex - words.length / 2));
  }
  
  let pointIndex = 0;
  // Account for existing kashidas to respect maxKashidasPerWord
  const kashidasInWord = words.map(word => (word.match(new RegExp(KASHIDA, 'g')) || []).length);
  const MAX_ITERATIONS = 200 * line.length; // Safety break
  let iter = 0;

  while (currentWidth < targetWidth && iter < MAX_ITERATIONS) {
      const { wordIndex, charIndex } = insertionPoints[pointIndex];
      
      if (kashidasInWord[wordIndex] < options.maxKashidasPerWord) {
          const wordToModify = words[wordIndex];
          words[wordIndex] = wordToModify.slice(0, charIndex) + KASHIDA + wordToModify.slice(charIndex);
          
          // Adjust subsequent insertion points in the same word
          for(let i = 0; i < insertionPoints.length; i++) {
              if (insertionPoints[i].wordIndex === wordIndex && insertionPoints[i].charIndex >= charIndex) {
                  insertionPoints[i].charIndex++;
              }
          }
          
          kashidasInWord[wordIndex]++;
          currentLine = words.join(' ');
          currentWidth = measureText(currentLine);
      }

      pointIndex = (pointIndex + 1) % insertionPoints.length;
      iter++;
  }
  
  if (options.useWordSpacing && currentWidth < targetWidth) {
      return justifyWithSpacing(currentLine, targetWidth, measureText);
  }

  return currentLine;
};

// Fallback or secondary justification method
const justifyWithSpacing = (
  line: string,
  targetWidth: number,
  measureText: (text: string) => number
): string => {
    const spaceCount = (line.match(/ /g) || []).length;
    if (spaceCount === 0) return line;

    const widthWithoutSpaces = measureText(line.replace(/ /g, ''));
    const spaceWidth = measureText(' ');
    const requiredTotalSpaceWidth = targetWidth - widthWithoutSpaces;
    
    if (requiredTotalSpaceWidth <= 0) return line;

    const newWordSpacing = requiredTotalSpaceWidth / spaceCount - spaceWidth;
    
    // In a real DOM, we'd apply `word-spacing`. Here we return a style hint or simulate it.
    // Since we must return a string, we can't apply CSS.
    // This function is conceptually here to show the logic for a "Justify" button.
    // A full implementation would involve rendering spans with margin.
    // For now, it returns the line as is, as we can't inject CSS this way.
    return line; 
};
