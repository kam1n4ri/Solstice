import React from 'react';
import { DeskSheet } from './WhiteboardDeskData';
import { WhiteboardDeskCard } from './WhiteboardDeskCard';

interface WhiteboardDeskGridProps {
  sheets: DeskSheet[];
  hasQuery?: boolean;
  onOpenSheet: (sheet: DeskSheet) => void;
  onDeleteSheet: (sheet: DeskSheet) => void;
  onCreateBlank?: () => void;
}

export const WhiteboardDeskGrid: React.FC<WhiteboardDeskGridProps> = ({
  sheets,
  hasQuery = false,
  onOpenSheet,
  onDeleteSheet,
  onCreateBlank,
}) => {
  if (sheets.length === 0) {
    return (
      <div className="bg-surface-container-low/55 border border-outline-variant/25 rounded-2xl p-10 text-center">
        <p className="text-sm font-medium text-on-surface">
          {hasQuery ? 'No matching boards found.' : 'Your desk is clear.'}
        </p>
        <p className="text-xs text-outline mt-1">
          {hasQuery
            ? 'Try a different board name or clear your search filter.'
            : 'Click New Board above or drop a whiteboard file to begin sketching.'}
        </p>
        {!hasQuery && onCreateBlank && (
          <button
            type="button"
            onClick={onCreateBlank}
            className="mt-4 inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-medium bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 text-amber-800/90 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/50 transition-colors cursor-pointer"
          >
            Create New Board
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {sheets.map((sheet) => (
        <WhiteboardDeskCard
          key={sheet.id}
          sheet={sheet}
          onOpen={onOpenSheet}
          onDelete={onDeleteSheet}
        />
      ))}
    </div>
  );
};
