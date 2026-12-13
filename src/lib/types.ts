export type LibraryBook = {
  id: number;
  title: string;
  teacherId: number | null;
  teacherName: string | null;
  subjectId: number | null;
  subjectName: string | null;
  gradeId: number | null;
  gradeName: string | null;
  stageId: number | null;
  stageName: string | null;
  academicYear: string;
  pageCount: number;
  partsCount: number;
  isSolved: boolean;
  isColored: boolean;
  isBooklet: boolean;
  isFavorite: boolean;
  priceOverride: number;
  printCount: number;
  printingNotes: string | null;
  coverColor: string;
  hasFile: boolean;
  status: string;
  createdAt: string;
};

export type Option = { id: number; name: string; stageId?: number | null };
