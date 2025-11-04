export enum DistributionStyle {
  EVEN = 'متساوي',
  RIGHT_PRIORITY = 'أولوية لليمين',
  LEFT_PRIORITY = 'أولوية لليسار',
  BALANCED = 'ذكي متوازن',
}

export type KashidaPlacementOptions = boolean[];

export interface JustificationOptions {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  maxKashidasPerWord: number;
  distributionStyle: DistributionStyle;
  useWordSpacing: boolean;
  kashidaPlacement?: KashidaPlacementOptions;
  tabbedLineSegments?: string[];
  tabSizes?: number[];
}

export type HistoryEntry = {
  inputText: string;
  outputText: string[];
};
