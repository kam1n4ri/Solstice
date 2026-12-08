import * as React from 'react';

export type FolderMenuItem = {
  label: string;
  onSelect?: () => void;
  danger?: boolean;
};

interface GlassFolderActionProps {
  uid: string;
  label: string;
  action: 'add' | 'more' | 'none';
  bump: number;
  menuOpen: boolean;
  keyRef: React.RefObject<HTMLButtonElement>;
  menuRef: React.RefObject<HTMLDivElement>;
  menuItems: FolderMenuItem[];
  onAdd: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onMenuKey: (e: React.KeyboardEvent<HTMLDivElement>) => void;
}

export const GlassFolderAction: React.FC<GlassFolderActionProps> = ({
  uid,
  label,
  action,
  bump,
  menuOpen,
  keyRef,
  menuRef,
  menuItems,
  onAdd,
  onToggleMenu,
  onCloseMenu,
  onMenuKey,
}) => {
  if (action === 'none') return null;

  return (
    <>
      <button
        ref={keyRef}
        type="button"
        className={`gf-key gf-key--${action}`}
        aria-label={action === 'add' ? `Add a file to ${label}` : `More options for ${label}`}
        aria-haspopup={action === 'more' ? 'menu' : undefined}
        aria-expanded={action === 'more' ? menuOpen : undefined}
        aria-controls={action === 'more' ? `gf-menu-${uid}` : undefined}
        onClick={() => (action === 'add' ? onAdd() : onToggleMenu())}
      >
        {action === 'add' ? (
          <svg key={bump} className="gf-glyph gf-glyph--plus" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        ) : (
          <svg className="gf-glyph gf-glyph--dots" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="6" cy="12" r="1.75" />
            <circle cx="12" cy="12" r="1.75" />
            <circle cx="18" cy="12" r="1.75" />
          </svg>
        )}
      </button>

      {action === 'more' && (
        <div
          ref={menuRef}
          id={`gf-menu-${uid}`}
          role="menu"
          aria-label={`${label} options`}
          className="gf-menu"
          data-open={menuOpen || undefined}
          onKeyDown={onMenuKey}
        >
          {menuItems.map((item, i) => (
            <button
              key={`${item.label}-${i}`}
              type="button"
              role="menuitem"
              tabIndex={menuOpen ? -1 : undefined}
              disabled={!menuOpen}
              className={`gf-menu-item${item.danger ? ' gf-menu-item--danger' : ''}`}
              onClick={() => {
                onCloseMenu();
                keyRef.current?.focus();
                item.onSelect?.();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
};
